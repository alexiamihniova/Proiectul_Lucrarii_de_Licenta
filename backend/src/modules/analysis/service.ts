/**
 * Public surface of the analysis module (Segment 3). Other modules import ONLY from this file.
 *
 * Segment 3 implements here:
 *  - concept extraction for a document being processed (RF7): calls the llm module, merges
 *    concepts with identical normalised names, keeps at most 100 per document;
 *  - SOURCE VERIFICATION (RF9, SRS 3.2.4.4, RB1) — the one implementation used everywhere:
 *    passage exists in the document + quote found in the passage after normalisation;
 *  - concept management (RF8) with the C-22 rule for merging.
 *
 * Expected exports for other modules: `analyseDocument(documentId)` (called by the documents
 * worker task), `verifySource({ documentId, passageId, quote })` (content), `getOwnedConcept`,
 * `listConceptsForDocument` (content, mastery).
 */
import type { FastifyBaseLogger } from 'fastify';
import type { WorkerTask } from '../../core/worker.js';
import { AppError } from '../../core/errors.js';
import type { Database } from '../../db/client.js';
import type { AnalyseDocument, DocumentsService } from '../documents/service.js';
import { EXTRACT_CONCEPTS_PROMPT_VERSION } from '../llm/service.js';
import type { ExtractConceptsOutput, LlmService } from '../llm/service.js';
import { createAnalysisRepository } from './repository.js';
import { classicExtractConcepts } from './classic.js';
import { selectConcepts } from './concepts.js';
import { verifySource } from './verify.js';

export * from './concepts.js';
export * from './classic.js';
export * from './rules.js';
export * from './verify.js';
export { normalizeForMatch } from './normalize.js';

/** Version of the prompts of extraction; written in every `llm_calls` row (docs/design/llm.md §4, §10). */
export const PROMPT_VERSION = EXTRACT_CONCEPTS_PROMPT_VERSION;

export interface AnalysisServiceDeps {
  db: Database;
  log: FastifyBaseLogger;
  llm: LlmService;
  /** Only what the analysis reads from `documents` (a module talks to another only through its service). */
  documents: Pick<DocumentsService, 'getStructureForAnalysis' | 'getDocumentForAnalysis'>;
  /** At most this many characters of passages in one request (docs/design/llm.md §4). */
  batchMaxChars: number;
  /** Defaults to `PROMPT_VERSION`; tests change it to see the cache of an extraction let go. */
  promptVersion?: string;
}

export interface AnalysisService {
  /**
   * The function the documents worker calls (the port of 2C). Extracts the concepts of a document
   * whose text is stored, verifies their passages, saves them. Resolves → the document becomes
   * "Gata", which means at least one concept (Q52, decision C). Throws `AppError`: `LLM_UNAVAILABLE`
   * (M07, nothing saved), `LLM_QUOTA_EXHAUSTED` (nothing saved), `NO_CONCEPTS_EXTRACTED`. Honours `signal` and the `WorkClock`.
   */
  analyseDocument: AnalyseDocument;
  /**
   * The classic fallback for extraction (docs/design/llm.md §8): no model, no quota. Saves the
   * concepts found by `classicExtractConcepts`, each linked to the passages of its sentences, with
   * `origin = 'classic'` (a third value of `concepts.origin`, added by a 3B migration; docs/design/llm.md §8).
   * Same C4 rule as the model path. Returns the number of concepts created.
   */
  analyseDocumentClassic(input: { documentId: number }): Promise<{ created: number }>;
  /** Q57: makes inactive the concepts that have no passage left. Returns how many. */
  deactivateConceptsWithoutPassages(): Promise<number>;
}

/** Background tasks of the module, registered in `src/worker.ts`. */
export function analysisWorkerTasks(service: AnalysisService): WorkerTask[] {
  return [
    {
      name: 'analysis:deactivate-orphan-concepts',
      intervalMs: 10 * 60_000,
      run: async () => void (await service.deactivateConceptsWithoutPassages()),
    },
  ];
}

export function createAnalysisService(deps: AnalysisServiceDeps): AnalysisService {
  const repository = createAnalysisRepository(deps.db);
  const promptVersion = deps.promptVersion ?? PROMPT_VERSION;

  /** Whole passages in reading order, in batches of at most `maxChars` characters of text. */
  function toBatches<T extends { text: string }>(passages: T[], maxChars: number): T[][] {
    const batches: T[][] = [];
    let current: T[] = [];
    let size = 0;
    for (const passage of passages) {
      if (current.length > 0 && size + passage.text.length > maxChars) {
        batches.push(current);
        current = [];
        size = 0;
      }
      current.push(passage);
      size += passage.text.length; // a passage longer than the limit travels alone
    }
    if (current.length > 0) batches.push(current);
    return batches;
  }

  /**
   * Q52 (decision C): "Gata" means at least one concept. Nothing new and nothing already there
   * (a reprocessing of a document that has concepts is fine): the document is an error.
   * Saves what the selection decided, in one transaction.
   */
  async function persist(
    selection: ReturnType<typeof selectConcepts>,
    realIds: ReadonlySet<number>,
    origin: 'model' | 'classic',
    subjectId: number,
  ): Promise<number> {
    if (
      selection.create.length === 0 &&
      selection.link.length === 0 &&
      (await repository.countLinkedPassages([...realIds])) === 0
    ) {
      throw new AppError('NO_CONCEPTS_EXTRACTED');
    }
    await repository.saveExtraction({
      subjectId,
      create: selection.create.map((concept) => ({ ...concept, origin })),
      link: selection.link,
    });
    return selection.create.length;
  }

  /**
   * The classic method (llm.md §8): no model, no quota, no journal row. Every concept cites an exact
   * sentence of the document, and still goes through `verifySource`, like any other source (RB1).
   */
  async function runClassic(
    documentId: number,
    signal?: AbortSignal,
  ): Promise<{ created: number }> {
    if (signal?.aborted) throw signal.reason;
    const owner = await deps.documents.getDocumentForAnalysis(documentId);
    if (!owner) throw new AppError('NOT_FOUND');
    const structure = await deps.documents.getStructureForAnalysis(documentId);
    if (!structure) throw new AppError('DOCUMENT_NOT_READY');
    const realIds = new Set(structure.passages.map((p) => p.id));
    const sentences = structure.sentences.map((s) => ({
      id: s.position + 1,
      passageId: s.passageId,
      text: s.text,
    }));
    const passages = structure.passages.map((p) => ({ id: p.id, text: p.text }));
    const verified = classicExtractConcepts(sentences).filter((concept) => {
      const check = verifySource({
        passages,
        passageId: concept.passageIds[0]!,
        quote: concept.quote,
      });
      return check.c2 && check.c3;
    });
    const selection = selectConcepts({
      replies: [
        {
          concepts: verified.map((c) => ({
            name: c.name,
            definition: c.definition,
            passage_ids: c.passageIds,
          })),
        },
      ],
      documentPassageIds: realIds,
      existingConcepts: await repository.conceptsOfSubject(owner.subjectId),
    });
    return { created: await persist(selection, realIds, 'classic', owner.subjectId) };
  }

  const analyseDocument: AnalyseDocument = async (input, signal, clock) => {
    if (signal.aborted) throw signal.reason;
    const owner = await deps.documents.getDocumentForAnalysis(input.documentId);
    if (!owner) throw new AppError('NOT_FOUND');
    // the method chosen at the reprocessing (Q59) stays recorded on the document
    if (owner.method === 'classic') {
      await runClassic(input.documentId, signal);
      return;
    }
    const structure = await deps.documents.getStructureForAnalysis(input.documentId);
    if (!structure) throw new AppError('DOCUMENT_NOT_READY');
    const documentPassages = structure.passages;
    const realIds = new Set(documentPassages.map((p) => p.id));

    // The cache of the extraction: the same prompt already worked on this document and left
    // concepts; the model is not called again (a document with no concepts is tried again).
    const alreadyDone =
      (await deps.llm.hasExtracted(input.documentId, promptVersion)) &&
      (await repository.countLinkedPassages([...realIds])) > 0;
    if (alreadyDone) return;

    // One request per batch. The model sees LOCAL ids (1…n in each batch) and never a real one;
    // the reply is translated back here, and an id it invented has no translation.
    const replies: ExtractConceptsOutput[] = [];
    for (const batch of toBatches(documentPassages, deps.batchMaxChars)) {
      const realOf = new Map(batch.map((passage, index) => [index + 1, passage.id]));
      const context = {
        userId: owner.userId,
        documentId: input.documentId,
        signal,
        work: clock,
        interrupt: clock?.interrupted,
      };
      const reply = await deps.llm.extractConcepts(context, {
        passages: batch.map((passage, index) => ({
          id: index + 1,
          page: passage.page,
          text: passage.text,
        })),
      });
      // RF23: what the model gave and what survives the check of its passages (RB1)
      const counted = selectConcepts({
        replies: [reply],
        documentPassageIds: new Set(realOf.keys()),
        existingConcepts: [],
      });
      await deps.llm.recordItems(
        { documentId: input.documentId },
        { received: counted.received, accepted: counted.accepted },
      );
      replies.push({
        concepts: reply.concepts.map((concept) => ({
          ...concept,
          passage_ids: concept.passage_ids.flatMap((id) => {
            const real = realOf.get(id);
            return real === undefined ? [] : [real];
          }),
        })),
      } as ExtractConceptsOutput);
    }

    const selection = selectConcepts({
      replies: replies.map((reply) => ({
        concepts: reply.concepts.filter((concept) => concept.passage_ids.length > 0),
      })),
      documentPassageIds: realIds,
      existingConcepts: await repository.conceptsOfSubject(owner.subjectId),
    });
    if (signal.aborted) throw signal.reason;
    const created = await persist(selection, realIds, 'model', owner.subjectId);
    deps.log.info(
      {
        document_id: input.documentId,
        created,
        linked: selection.link.length,
      },
      'concepts extracted',
    );
  };

  return {
    analyseDocument,
    analyseDocumentClassic: (input) => runClassic(input.documentId),
    deactivateConceptsWithoutPassages: () => repository.deactivateWithoutPassages(),
  };
}
