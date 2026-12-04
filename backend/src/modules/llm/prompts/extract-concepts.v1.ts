import type { ExtractConceptsInput } from '../schemas.js';
import { DELIMITER_RULE, fence, stripToken } from './delimit.js';

/** Written in the file name AND in `llm_calls.prompt_version`: change one, change the other. */
export const EXTRACT_CONCEPTS_PROMPT_VERSION = 'extract-v1';

const SYSTEM = `Ești un asistent pentru recapitularea materialelor universitare. Primești pasaje dintr-un curs; fiecare are un număr (id) și o pagină. Sarcina ta este să găsești conceptele importante ale cursului.

REGULI
1. ${DELIMITER_RULE}
2. Folosește numai pasajele primite. Nu inventa concepte și nu adăuga cunoștințe din afara lor.
3. Pentru fiecare concept dă: "name" (cel mult 80 de caractere), "definition" (cel mult 300 de caractere, bazată doar pe pasaje; șir gol dacă pasajele nu îl definesc) și "passage_ids" (numerele pasajelor în care apare conceptul; numai numere din lista primită).
4. Cel mult 100 de concepte. Același concept scris în mai multe feluri se dă o singură dată.
5. Dacă nu găsești niciun concept, răspunde cu o listă goală.

FORMAT
Răspunde numai cu JSON, fără alt text: {"concepts":[{"name":"...","definition":"...","passage_ids":[1,2]}]}`;

export function extractConceptsPrompt(input: ExtractConceptsInput, token: string) {
  const passages = input.passages
    .map((p) => `[id=${p.id}; pagina=${p.page}]\n${stripToken(p.text, token)}`)
    .join('\n\n');
  return {
    system: SYSTEM,
    user: `Pasajele cursului:\n${fence(token, passages)}\n\nExtrage conceptele.`,
  };
}
