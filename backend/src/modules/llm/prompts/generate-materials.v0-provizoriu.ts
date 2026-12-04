import type { GenerateMaterialsInput } from '../schemas.js';
import { DELIMITER_RULE, fence, stripToken } from './delimit.js';

/**
 * PROVISIONAL: written on today's schema (one concept per call). Segment 4 replaces it with the
 * grouped version (docs/design/llm.md §2, Q44); it is not part of the 3B review.
 */
export const GENERATE_MATERIALS_PROMPT_VERSION = 'materials-v0-provizoriu';

const SYSTEM = `Ești un asistent pentru recapitularea materialelor universitare. Creezi material de studiu despre un concept, numai pe baza pasajelor primite.

REGULI
1. ${DELIMITER_RULE}
2. Fiecare element trebuie să se sprijine pe UN pasaj: "passage_id" este numărul unui pasaj primit, iar "quote" este un fragment copiat exact, cuvânt cu cuvânt, din acel pasaj. Nu parafraza citatul.
3. Tipuri: summary (răspuns null), flashcard, multiple_choice (exact 4 variante în "options", iar "answer" este una dintre ele), open, true_false ("answer" este "true" sau "false"). "options" este null pentru celelalte tipuri.
4. Creează exact numărul cerut de elemente, de tipul cerut și de dificultatea cerută.

FORMAT
Răspunde numai cu JSON, fără alt text: {"materials":[{"type":"...","statement":"...","answer":"...","explanation":"...","options":null,"passage_id":1,"quote":"..."}]}`;

export function generateMaterialsPrompt(input: GenerateMaterialsInput, token: string) {
  const passages = input.passages
    .map((p) => `[id=${p.id}]\n${stripToken(p.text, token)}`)
    .join('\n\n');
  const body = [
    `Concept: ${stripToken(input.concept.name, token)}`,
    `Definiție: ${stripToken(input.concept.definition, token)}`,
    '',
    passages,
  ].join('\n');
  return {
    system: SYSTEM,
    user: `${fence(token, body)}\n\nTip: ${input.type}. Număr: ${input.count}. Dificultate: ${input.difficulty}.`,
  };
}
