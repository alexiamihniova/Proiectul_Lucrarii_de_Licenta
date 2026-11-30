import { loadConfig, loadEnvFile } from '../../src/core/config.js';
import { selectConcepts, verifySource } from '../../src/modules/analysis/service.js';
import { createLlmClient } from '../../src/modules/llm/service.js';
import { ALL_DOCUMENTS } from './cases.js';

/**
 * Runs the evaluation documents against the REAL model, only on request:
 *
 *   npm --prefix backend run eval:llm            → prints how many calls it would make, then stops
 *   npm --prefix backend run eval:llm -- --yes   → makes them
 *
 * One `extractConcepts` call per document (5 in all), each counted against the daily quota of the
 * project (ADR-0012). The report says, per document, how many concepts the model proposed, how
 * many survived the check of passage ids (RB1), and whether every concept's definition appears
 * in one of its passages. It sends only the text of the documents of `cases.ts`.
 */
const say = (line: string) => void process.stdout.write(`${line}\n`);
const fail = (line: string) => void process.stderr.write(`${line}\n`);
const calls = ALL_DOCUMENTS.length;
say(`This run makes ${calls} calls to the model (1 extractConcepts per document).`);
say('Each one counts against the daily quota of the project. Run again with --yes to go on.');
if (!process.argv.includes('--yes')) process.exit(0);

loadEnvFile();
const config = loadConfig();
if (config.llm.provider === 'fake') {
  fail('LLM_PROVIDER is "fake": set a real provider in .env to evaluate a real model.');
  process.exit(1);
}
const client = createLlmClient(config);
say(`Model: ${client.model}\n`);

for (const document of ALL_DOCUMENTS) {
  const local = document.passages.map((passage, index) => ({
    id: index + 1,
    page: 1,
    text: passage.text,
  }));
  const { output, usage } = await client.extractConcepts({ passages: local });
  const selection = selectConcepts({
    replies: [output],
    documentPassageIds: new Set(local.map((p) => p.id)),
    existingConcepts: [],
  });
  const defined = selection.create.filter((concept) =>
    concept.passageIds.some(
      (id) =>
        verifySource({
          passages: local,
          passageId: id,
          quote: concept.definition,
        }).c3,
    ),
  ).length;
  say(
    `${document.name}: proposed ${selection.received}, kept ${selection.accepted}, ` +
      `definition found verbatim in a passage: ${defined}, tokens ${usage.input_tokens}+${usage.output_tokens}`,
  );
}
