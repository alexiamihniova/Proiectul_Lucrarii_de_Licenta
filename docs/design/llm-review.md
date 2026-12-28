# Lista pentru recenzia nucleului LLM (Segmentul 3B)

Pentru recenzia cu Opus, într-o sesiune separată. Nu cere nimic din afara depozitului. **Decizia de îmbinare în `main` este a autoarei, după recenzie**; ramura
`segment-3b-llm-impl` nu a fost îmbinată. Verificările cu contul real (secțiunea 6) nu sunt încă făcute.

Documente: [`llm.md`](llm.md) (proiectarea, autoritară), [`llm-tests.md`](llm-tests.md) (trasabilitatea testelor),
[`llm-checklist.md`](llm-checklist.md) (bifată, cu fișier și test), [`OPEN_QUESTIONS.md`](../OPEN_QUESTIONS.md) (Q44, Q47, Q51–Q62).

## 1. Ce se revizuiește

**Prompturile** (`backend/src/modules/llm/prompts/`), versiunea fiind în numele fișierului și în `llm_calls.prompt_version`:

| Fișier | Versiune | Stare pentru recenzie |
| ------ | -------- | --------------------- |
| `extract-concepts.v1.ts` | `extract-v1` | **final în 3B: se revizuiește** (formularea regulilor, delimitatorii, formatul JSON, tratamentul instrucțiunilor din document) |
| `generate-materials.v0-provizoriu.ts` | `materials-v0-provizoriu` | provizoriu, scris pe schema de azi; **îl înlocuiește Segmentul 4**, nu se revizuiește acum |
| `evaluate-answer.v0-provizoriu.ts` | `evaluate-v0-provizoriu` | provizoriu, îl înlocuiește Segmentul 4 |
| `delimit.ts` | — | regula delimitatorilor și eliminarea jetonului (se revizuiește: este apărarea împotriva injecției) |

**Cod cu risc, în ordinea în care merită citit:** `analysis/verify.ts` și `normalize.ts` (RB1), `analysis/concepts.ts` (`selectConcepts`),
`llm/call-service.ts` (reîncercări, 429, jurnal, oprirea în așteptare), `llm/repository.ts` (rezervarea atomică a cotei),
`llm/gemini.ts` (client, erori fără text), `analysis/service.ts` (loturi, cache, tranzacția de salvare),
`documents/service.ts` (cronometrul pauzabil, evenimentul IR, pragul „blocat”), `analysis/classic.ts`.

## 2. Ce s-a decis (și unde)

| Decizie | Unde |
| ------- | ---- |
| **Q52 = C**: zero concepte verificate după analiză → „Eroare” cu `NO_CONCEPTS_EXTRACTED` și reprocesare; „Gata” înseamnă cel puțin un concept. Două teste 3A schimbate cu acordul autoarei | Q52, `llm.md` §1 |
| Q55: normalizare strictă (șase transformări, diacriticele rămân) | Q55, `llm.md` §5 |
| Q56: plafon de așteptare în limitator, ceasul de 60 s nu numără așteptarea | Q53, Q56, `llm.md` §1 |
| Q57: concept rămas fără pasaje → inactiv, nu șters (sarcină de fundal la 10 minute; nu se numără; redevine activ la o nouă legare) | Q57, `orphan-concepts.test.ts` |
| Q58: rezumatul la cerere, cache pe `prompt_version`; cheia cache-ului materialelor este (concept, tip, versiune) | Q58, ADR-0012 |
| Q59: rezerva clasică prin `POST /documents/{id}/reprocess` cu `method`, nu rută nouă; metoda rămâne înregistrată pe document | Q59, `llm.md` §8 |
| Evenimentul IR (`processing → queued`) la oprirea worker-ului în așteptare; 35 de celule în tabelul de stări | `documents.md` 4.3.1 |
| Rutele `/concepts` rămân pentru 3C | Q62 |

**Întrebări deschise:** **Q61** (reîncercările eșuate scad din cota utilizatorului? întrebare pentru client; comportamentul actual: da);
**Q60 în monitorizare** (teste cu timeout real instabile rar sub încărcare; nereprodusă în peste 15 rulări; cauză neconfirmată).
Q53 (60 s pe 100 de pagini) și forma exactă a API-ului Gemini rămân de verificat cu cheia autoarei.

## 3. Abateri aprobate sau raportate

1. **Pragul „document blocat”** (`documents/stuck.ts`): lărgit cu așteptarea maximă și 15 s **numai cu un furnizor real**; cu furnizorul fals
   rămâne 60 s, fiindcă testele 2C îl cer. *Aprobată.*
2. **Q52 = C** a schimbat două teste 3A (`analysis-service`, `analysis-port`): cele care cereau „Gata” la zero concepte. *Aprobată.*
3. **Portul `AnalyseDocument`** primește al treilea parametru `WorkClock` (cu `interrupted` opțional); `getDocumentForAnalysis` în `documents`. *Aprobată în 3A.*
4. **Verificarea RPM/RPD** este în `llmLimitsFromConfig` (apelată de server și de worker la pornire), nu în `loadConfig`: varianta din `loadConfig` strica un test din
   `tests/auth/`, care nu se modifică. *Raportată, acceptată.*
5. **`llm:probe`** verifică forma API-ului cu cel mult 2 cereri; nu mai compară 2–3 modele, cum cerea promptul 3B (comparația nu există). *Raportată.*
6. **`temperature` nu se mai trimite** (documentația: ignorat la modelele noi, pentru unele va da 400). *Raportată.*
7. **Teste de infrastructură adăugate:** golirea bazei după fiecare fișier (cu refuz dacă numele nu se termină în `_test`) și verificarea de workeri vechi. *Cerute de autoare.*
8. **`LlmService`** are două metode în plus față de 3A: `recordItems` (contoarele RF23) și `hasExtracted` (cache-ul extragerii). *Raportată.*
9. **Tabelul de stări** are 35 de celule (30 din Dosar + coloana IR), nu 36. Coloana IR trebuie adăugată în STD din teză.

## 4. Teste cu ceas real sau cu procese reale (rămase)

Cele cu ceas controlat nu apar aici. Rămân cu timp real:
- `analysis-port.test.ts` (3A): așteptarea în limitator durează câteva secunde reale, cu limita de 4 s;
- `interruption.test.ts`: un proces de worker real primește SIGTERM (așteaptă fiecare condiție prin polling cu termen-limită);
- `startup-limits.test.ts` și `test-database-guard.test.ts`: pornesc procese reale (`tsx`, `vitest`), cu termen de 30–60 s;
- `stale-workers.test.ts`: un proces de probă, 300 ms de așteptare;
- `gemini-client.test.ts`: un test de timeout cu 30 ms reale;
- din 2B/2C, cele din Q60: `pdf-page-counter` (10 s), `pdf-page-limit`, `worker-integration` (timeout și worker mort), `processing`.

### Sarcina pentru conceptele fără pasaje (Q57): revenire, analiză în curs, instanțe multiple

Test: `backend/tests/llm/orphan-concepts.test.ts`.

- **Revenirea.** Un concept inactiv redevine activ, cu același `id`, când o analiză îi leagă din nou un pasaj. Sunt testate
  ambele căi: un document NOU al materiei care îl menționează și o REPROCESARE care dă documentului pasaje noi (trece de
  cache-ul extragerii, pentru că pasajele noi nu au concepte legate). Progresul (`concept_progress`) rămâne neschimbat în
  ambele cazuri și cât timp conceptul e inactiv: sarcina nu șterge, doar schimbă `active`.
- **Analiză în curs.** `saveExtraction` creează conceptul și legăturile într-o singură tranzacție, deci sarcina nu vede
  conceptul înainte de comitere și nu îl poate inactiva (test cu tranzacție deschisă).
- **O cursă găsită și reparată (3B).** Un concept existent, activ și fără pasaje, căruia o analiză îi leagă un pasaj chiar în
  clipa rulării sarcinii: sarcina nu vede legătura necomisă, iar PostgreSQL, după așteptarea lacătului, reverifică doar
  condiția rândului, nu și `NOT EXISTS`. Rezultatul era un concept inactiv cu pasaj. Acum candidații se aleg cu
  `FOR UPDATE SKIP LOCKED`: un rând ținut de altă tranzacție se sare, nu se așteaptă. Testul eșua înainte de reparație.
- **Idempotență și instanțe multiple.** O singură instrucțiune `UPDATE`; o a doua rulare dă 0. Mai multe instanțe în același
  timp își sar rândurile una alteia: într-o rundă pot rămâne concepte pentru runda următoare (la 10 minute), dar niciunul nu
  e inactivat de două ori și niciunul nu se pierde (testat cu 5 instanțe simultane). Nu e nevoie de lacăt consultativ.

## 5. Ce garantează și ce nu garantează verificarea surselor

Se garantează că pasajul indicat există și aparține documentului și că citatul, după normalizare, se găsește în el. **Nu** se garantează că afirmația este
adevărată sau că materialul este corect. Formularea exactă și celelalte limite sunt în `llm.md` §5 și §15.

## 6. Ce nu este verificat încă

- Forma API-ului real: antetul cheii, `systemInstruction`, corpul 429 și `Retry-After` (`make llm-probe YES=1`); `llm.md` §3 se completează cu „confirmat” / „neconfirmat”.
- Evaluarea pe modelul real (`make eval-llm YES=1`, 5 cereri) și Q53 pe 100 de pagini.
- Calitatea conceptelor și a rezervei clasice pe documente reale (lista de cuvinte funcționale se completează după rezultate).
- Interfața (informarea utilizatorului, „sursă verificată în document”, butonul „Analizează fără model”): Segmentul 6.
