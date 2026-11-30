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
import { AppError } from '../../core/errors.js';
import type { Database } from '../../db/client.js';
import type { AnalyseDocument, DocumentsService } from '../documents/service.js';
import type { LlmService } from '../llm/service.js';

export * from './concepts.js';
export * from './classic.js';
export * from './rules.js';
export * from './verify.js';
export { normalizeForMatch } from './normalize.js';

/** Version of the prompts of extraction; written in every `llm_calls` row (docs/design/llm.md §4, §10). */
export const PROMPT_VERSION = 'extract-v1';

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
   * "Gata" (possibly with zero concepts, Q52). Throws `AppError`: `LLM_UNAVAILABLE` (M07,
   * nothing saved), `LLM_QUOTA_EXHAUSTED` (nothing saved). Honours `signal` and the `WorkClock`.
   */
  analyseDocument: AnalyseDocument;
  /**
   * The classic fallback for extraction (docs/design/llm.md §8): no model, no quota. Saves the
   * concepts found by `classicExtractConcepts`, each linked to the passages of its sentences, with
   * `origin = 'classic'` (a third value of `concepts.origin`, added by a 3B migration; docs/design/llm.md §8).
   * Same C4 rule as the model path. Returns the number of concepts created.
   */
  analyseDocumentClassic(input: { documentId: number }): Promise<{ created: number }>;
}

export function createAnalysisService(_deps: AnalysisServiceDeps): AnalysisService {
  // STUB (Segment 3A): implemented by 3B.
  throw new AppError('NOT_IMPLEMENTED');
}
