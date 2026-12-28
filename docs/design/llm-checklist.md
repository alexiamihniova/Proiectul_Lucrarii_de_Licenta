# Lista de verificare: nucleul LLM

Pentru sfârșitul Segmentului 3B și recenzia finală. „Testat” = există un test care pică dacă punctul este încălcat
(vezi [`llm-tests.md`](llm-tests.md)). **[x]** = verificat în 3B, cu fișierul și testul; **[ ]** = deschis, cu motivul.
Fișierele de test sunt în `backend/tests/llm/` dacă nu se spune altfel; codul este în `backend/src/modules/`.

Referințe: [`llm.md`](llm.md), ADR-0009, ADR-0012, Q44, Q47, Q51–Q62. Pentru recenzia Opus: [`llm-review.md`](llm-review.md).

## A. RB1 și verificarea surselor

- [x] Există **o singură** implementare a verificării: `analysis/verify.ts` (singurul loc cu `includes(` pe un citat
      normalizat; căutare în cod la 3B). `content` o va apela în Segmentul 4; rezerva clasică o apelează deja
      (`classic-fallback.test.ts`: „every classic material passes the SAME source verification”).
- [x] `normalizeForMatch` face exact cele șase transformări din Q55; diacriticele nu se elimină. *(testat: `source-verification.test.ts`)*
- [x] Pasajul trebuie să fie **al documentului**: un id valid dintr-un alt document dă C2 = nu. *(testat: `source-verification.test.ts`, `llm-eval/traps.test.ts`)*
- [x] Citatul se caută **în pasajul indicat**, nu oriunde în document. *(testat: `source-verification.test.ts`, `llm-eval/traps.test.ts`)*
- [x] Niciun material și niciun concept neverificat nu ajunge în baza de date. *(testat: `decision-rules.test.ts`, A1 numai la R5;
      `analysis-service.test.ts`, concept cu id inventat respins; salvarea materialelor este a Segmentului 4)*
- [ ] Interfața spune „sursă verificată în document”, nu „afirmație adevărată” (limitele exacte: `llm.md` §5). *Segmentul 6.*

## B. Regula de acceptare

- [x] `decideMaterial` = Tabelul 4.2, 16/16, în ordinea C1, C4, C2, C3. *(testat: `decision-rules.test.ts`)*
- [x] `decideConcept` = K1–K4 din `llm.md` §7. *(testat: `decision-rules.test.ts`, `concept-selection.test.ts`)*
- [x] Reîncercări: cel mult 2 pentru răspuns invalid/timeout/eroare, apoi M07; datele existente nu se modifică. *(testat: `llm-service.test.ts`,
      `analysis-service.test.ts` „failures leave the data as it was”)*
- [x] `llm_calls.attempt` rămâne în 1–3, iar o retrimitere după 429 își păstrează numărul. *(constrângere în `0000_init`; testat: `llm-service.test.ts`)*

## C. Cote și limitator

- [x] Limitele Gemini (RPM, RPD) **nu** sunt în cod și nu au valoare implicită; lipsa lor oprește pornirea serverului și a worker-ului
      cu un furnizor real. *(testat: `config-llm.test.ts`, `startup-limits.test.ts` pornește procesele reale)*
- [x] Limitatorul respectă RPM-ul (capacitate 1) și are plafon de așteptare; depășirea → `LLM_QUOTA_EXHAUSTED` (scope `rate`). *(testat: `rate-limiter.test.ts`)*
- [x] Un utilizator peste cotă este refuzat înaintea limitatorului și nu ocupă locuri. *(testat: `llm-service-limiter.test.ts`)*
- [x] Cota per utilizator și bugetul per proiect sunt atomice (blocări consultative de tranzacție, proiect apoi utilizator); cereri
      simultane la limită → exact N trec. *(testat: `llm-service.test.ts`, `quota-guard.test.ts`)*
- [x] Zilele se măsoară în fusul orar potrivit, inclusiv la schimbarea orei (25 h, 23 h). *(testat: `llm-service.test.ts`, `quota-guard.test.ts`)*
- [x] Un worker căzut lasă un rând `PENDING` care numără în cotă. *(testat: `llm-service.test.ts`)*
- [x] 429 pe minut: backoff exponențial cu jitter, `Retry-After` (cu plafon), număr limitat; 429 pe zi nu se reîncearcă. *(testat: `llm-service.test.ts`, `llm-service-limiter.test.ts`)*
- [x] **Ceasul de 60 s numără doar lucrul efectiv**; pragul pentru „blocat” este calculat într-un singur loc (`documents/stuck.ts`). *(testat: `analysis-port.test.ts`,
      `stuck-threshold.test.ts`; cu furnizorul fals pragul rămâne 60 s, abatere aprobată)*
- [x] Oprirea worker-ului în timpul așteptării: documentul revine „În coadă” (evenimentul IR), nu „Eroare”. *(testat: `interruption.test.ts`, inclusiv un proces real cu SIGTERM)*
- [ ] Valoarea de 60 s este validată pe un document real de 100 de pagini cu apeluri reale (Q53). *Rămâne: rulare manuală cu cheia autoarei.*

## D. Confidențialitate și securitate

- [x] Către model pleacă doar textul pasajelor (id-uri locale); fără e-mail, nume, id de utilizator, document, materie, fișier. *(testat: `privacy.test.ts`, `gemini-client.test.ts`)*
- [x] Documentul și răspunsul studentului sunt între delimitatori cu jeton per cerere, iar jetonul este eliminat din text. *(testat: `gemini-client.test.ts`)*
- [x] Fără instrumente (căutare, execuție de cod) în cererea către model. *(testat: `gemini-client.test.ts`)*
- [x] Ieșirea modelului se validează cu schema și cu C2/C3; câmpurile în plus se ignoră. *(testat: `gemini-client.test.ts`, `llm-eval/traps.test.ts`)*
- [x] Cheia API: doar în mediu, nu în jurnal, nu în erori, nu în corpul cererii sau în URL; `llm:probe` nu o tipărește. *(testat: `gemini-secrets.test.ts`,
      `gemini-client.test.ts`, `llm-probe.test.ts`, `startup-limits.test.ts`; căutare în cod: cheia apare doar în `config.ts`, `gemini.ts`, `llm-probe*.ts`)*
- [x] Jurnalul `llm_calls` conține doar metadate: nicio coloană care să poată ține text. *(testat: `journal-columns.test.ts`, `llm-service.test.ts`)*
- [x] O 429 cu formă nerecunoscută scrie în jurnal doar numele câmpurilor. *(testat: `gemini-secrets.test.ts`)*
- [ ] Utilizatorul este informat la încărcare că documentul este procesat de un serviciu extern (ADR-0012, constrângerea 3). *Segmentul 6.*

## E. Economie de apeluri

- [x] Extragerea se face în loturi de cel mult `LLM_BATCH_MAX_CHARS`; un pasaj nu se desparte. *(testat: `analysis-service.test.ts`)*
- [x] O analiză reluată cu același prompt nu apelează modelul; cu alt prompt apelează fără dubluri. *(testat: `analysis-service.test.ts`)*
- [x] La încărcare se face doar extragerea conceptelor (nimic generat în afară de ea). *(analiza apelează numai `extractConcepts`; `analysis-service.test.ts`
      „a small document goes in ONE call”)*
- [ ] Ținta de 5–6 apeluri pe document pentru tot ciclul este măsurată pe un document real. *Rămâne: cheia autoarei; generarea materialelor este a Segmentului 4.*

## F. Rezerva clasică

- [x] Nu apelează modelul, nu consumă cotă, nu scrie în jurnalul modelului. *(testat: `classic-fallback.test.ts`, `classic-pipeline.test.ts`)*
- [x] Fiecare rezultat citează o propoziție exactă a documentului și trece prin `verifySource`; materialele au exact un pasaj sursă. *(testat: `classic-fallback.test.ts`, `classic-pipeline.test.ts`)*
- [x] Zero concepte clasice → `NO_CONCEPTS_EXTRACTED`, ca la metoda cu model. *(testat: `classic-pipeline.test.ts`)*
- [x] Cuvintele funcționale nu sunt concepte („fel” din „la fel”). *(testat: `classic-words.test.ts`)*
- [x] Se oferă la `LLM_QUOTA_EXHAUSTED` și `LLM_UNAVAILABLE` (documentul rămâne „Eroare” cu acel cod) și la cerere, prin `POST /documents/{id}/reprocess` cu
      `method`; nu pornește singură. *(testat: `analysis-port.test.ts`, `classic-pipeline.test.ts`; butonul din interfață: Segmentul 6)*
- [ ] Interfața distinge „generat clasic” de „generat cu LLM”. *`concepts.origin` există; `materials.origin` și interfața sunt ale Segmentelor 4 și 6.*

## G. Date și contracte

- [x] Migrări cu inversă scrisă de mână: `0003_llm_core_columns` (`llm_calls.prompt_version`, `concepts.origin` cu `classic`, `concepts.active`, `documents.analysis_method`),
      `0004_allow_processing_requeue` (evenimentul IR). `docs/DATA_MODEL.md` actualizat. *(testat: `migrations.test.ts`, `document-state-machine.test.ts`)*
- [ ] `materials.prompt_version` și `materials.origin`. *Segmentul 4.*
- [x] `LLM_QUOTA_EXHAUSTED` și `NO_CONCEPTS_EXTRACTED` sunt în catalogul de erori și în `openapi.json`. *(testat: `api-contract.test.ts`)*
- [x] Variabilele noi sunt în `core/config.ts` și `.env.example` împreună (regula 13); lista din `llm.md` §13. *(testat: `config-llm.test.ts`)*
- [x] Nicio dependență nouă: `GeminiClient` folosește `fetch`, nu un SDK. *(`git diff` pe `package.json` de la 3A: nicio dependență adăugată)*
- [x] Concept rămas fără pasaje → inactiv, nu șters; nu se numără; redevine activ la o nouă legare (Q57). *(testat: `orphan-concepts.test.ts`: revenire prin document nou și prin reprocesare, progres păstrat, analiză în curs, cursă cu analiza, instanțe multiple)*
- [ ] SRS 3.1.3 / Tabelul 3.3 și Dosar C3 actualizate în teză (`llm.md` §12), plus mesajul nou al lui `NO_CONCEPTS_EXTRACTED`. *Segmentul D (documentele tezei).*

## H. Verificarea cu contul real (la cererea autoarei)

- [ ] `make llm-probe YES=1`: antetul cheii, `systemInstruction`, `responseMimeType`, `usageMetadata`, `finishReason`, forma corpului 429 și `Retry-After`
      (rezultatul se trece în `llm.md` §3 ca „confirmat” / „neconfirmat”).
- [ ] `make eval-llm YES=1` (5 apeluri): setul de capcane pe modelul real; rezultatul și numărul de apeluri se raportează.
- [ ] Q53 pe un document de 100 de pagini.
