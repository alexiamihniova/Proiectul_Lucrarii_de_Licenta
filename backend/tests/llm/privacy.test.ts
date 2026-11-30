import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDocumentsService } from '../../src/modules/documents/service.js';
import { createAnalysisService } from '../../src/modules/analysis/service.js';
import { DATABASE_COURSE, llmTestEnv, seedDocument } from './helpers.js';
import type { LlmTestEnv } from './helpers.js';

/**
 * ADR-0012, constraint 3: to the model goes ONLY the text of the passages. Never an e-mail, a
 * name, a user id, a document or subject id, a file name (docs/design/llm.md §9; RNF).
 * The free plan lets the provider read prompts, so this is tested, not assumed.
 */
const EMAIL = 'ana.popescu.privat@example.com';
const SUBJECT = 'Materia Confidențială Strict Personală';

describe('what the analysis sends to the model', () => {
  let env: LlmTestEnv;
  beforeAll(async () => {
    env = await llmTestEnv();
  });
  afterAll(async () => env.close());
  beforeEach(async () => {
    await env.pool.query('TRUNCATE llm_calls, concepts, documents, subjects, users CASCADE');
    env.fake.reset();
  });

  async function analyseSeeded() {
    // enough rows before it that every real id is a number with several digits
    await seedDocument(
      env.pool,
      Array.from({ length: 30 }, (_, i) => [`Umplutură ${i}.`]),
    );
    const doc = await seedDocument(env.pool, DATABASE_COURSE, {
      email: EMAIL,
      subjectName: SUBJECT,
    });
    const documents = createDocumentsService({ config: env.config, db: env.db, log: env.log });
    const analysis = createAnalysisService({
      db: env.db,
      log: env.log,
      llm: env.service(),
      documents: {
        getStructureForAnalysis: documents.getStructureForAnalysis,
        getDocumentForAnalysis: async () => ({ userId: doc.userId, subjectId: doc.subjectId }),
      },
      batchMaxChars: 40_000,
    });
    await analysis.analyseDocument({ documentId: doc.documentId }, new AbortController().signal);
    return doc;
  }

  it('the request contains only passages with local ids, page and text', async () => {
    await analyseSeeded();
    expect(env.fake.calls.length).toBeGreaterThan(0);
    for (const call of env.fake.calls) {
      expect(Object.keys(call.input as object)).toEqual(['passages']);
      for (const passage of (call.input as { passages: object[] }).passages) {
        expect(Object.keys(passage).sort()).toEqual(['id', 'page', 'text']);
      }
    }
  });

  it('nothing that identifies the user, the document or the subject is in the request', async () => {
    const doc = await analyseSeeded();
    const sent = JSON.stringify(env.fake.calls.map((c) => c.input));
    expect(sent).not.toContain(EMAIL);
    expect(sent).not.toContain('ana.popescu');
    expect(sent).not.toContain('example.com');
    expect(sent).not.toContain(SUBJECT);
    expect(sent).not.toContain('curs.pdf'); // the file name
    expect(sent).not.toMatch(new RegExp(`"(user|document|subject)_?id"`, 'i'));
    // the real ids of the passages do not travel either
    for (const passage of doc.passages) expect(sent).not.toContain(`"id":${passage.id},`);
  });

  it('the options of the call carry no data of the account either', async () => {
    await analyseSeeded();
    const options = JSON.stringify(env.fake.calls.map((c) => c.options ?? null));
    expect(options).not.toContain(EMAIL);
    expect(options).not.toContain(SUBJECT);
  });

  it('the journal and the logs of a call do not hold the e-mail or the text of the document', async () => {
    await analyseSeeded();
    const journal = JSON.stringify(await env.journal());
    expect(journal).not.toContain(EMAIL);
    expect(journal).not.toContain('identifică în mod unic');
  });
});
