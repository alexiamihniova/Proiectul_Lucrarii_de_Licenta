# Lista de verificare: nucleul LLM

Pentru sfârșitul Segmentului 3B și recenzia finală (Segmentul 10). „Testat” = există un test care pică dacă punctul
este încălcat (vezi [`llm-tests.md`](llm-tests.md)). Nimic nu este bifat încă: lista se completează în 3B.

Referințe: [`llm.md`](llm.md), ADR-0009, ADR-0012, Q44, Q47, Q51–Q58.

## A. RB1 și verificarea surselor

- [ ] Există **o singură** implementare a verificării (`analysis/verify.ts`); `content` o apelează, nimeni nu o copiază
      (căutare în cod după `includes(` pe citate și pe `normalizeForMatch`).
- [ ] `normalizeForMatch` face exact cele șase transformări din Q55; diacriticele nu se elimină. *(testat)*
- [ ] Pasajul trebuie să fie **al documentului**: un id valid dintr-un alt document dă C2 = nu. *(testat)*
- [ ] Citatul se caută **în pasajul indicat**, nu oriunde în document. *(testat)*
- [ ] Niciun material și niciun concept neverificat nu ajunge în baza de date sau la student (C-15). *(testat: A1 numai la R5)*
- [ ] Interfața spune „sursă verificată în document”, nu „afirmație adevărată” (limitele din `llm.md` §5).

## B. Regula de acceptare

- [ ] `decideMaterial` = Tabelul 4.2, 16/16, în ordinea C1, C4, C2, C3. *(testat)*
- [ ] `decideConcept` = K1–K4 din `llm.md` §7. *(testat)*
- [ ] Reîncercări: cel mult 2 pentru răspuns invalid/timeout/eroare, apoi M07; datele existente nu se modifică. *(testat)*
- [ ] `llm_calls.attempt` rămâne în 1–3, iar o retrimitere după 429 își păstrează numărul. *(constrângere în bază)*

## C. Cote și limitator

- [ ] Limitele Gemini (RPM, RPD) **nu** sunt în cod și nu au valoare implicită; lipsa lor oprește pornirea cu un furnizor real.
- [ ] Limitatorul respectă RPM-ul (capacitate 1) și are plafon de așteptare; depășirea → `LLM_QUOTA_EXHAUSTED` (scope `rate`). *(testat)*
- [ ] Cota per utilizator (60) și bugetul per proiect (80 % din RPD) sunt atomice: verificare și rezervare sub blocare
      consultativă; cereri simultane la limită → exact N trec. *(testat)*
- [ ] Zilele se măsoară în fusul orar potrivit (utilizator: Europa/Chișinău, proiect: al furnizorului). *(testat)*
- [ ] Un worker căzut lasă un rând `PENDING` care numără în cotă. *(testat)*
- [ ] 429 pe minut: backoff exponențial cu jitter, `Retry-After`, număr limitat; 429 pe zi nu se reîncearcă. *(testat)*
- [ ] **Ceasul de 60 s numără doar lucrul efectiv**; `failStuckDocuments` folosește `60 s + plafonul de așteptare + 15 s`. *(testat în `analysis-port`; pragul de verificat manual)*
- [ ] Valoarea de 60 s este validată pe un document real de 100 de pagini cu apeluri reale (Q53).

## D. Confidențialitate și securitate

- [ ] Către model pleacă doar textul pasajelor (id-uri locale); fără e-mail, nume, id de utilizator, document, materie, fișier. *(testat)*
- [ ] Documentul și răspunsul studentului sunt între delimitatori cu jeton per cerere, iar jetonul este eliminat din text. *(testat)*
- [ ] Fără instrumente (căutare, execuție de cod) în cererea către model. *(testat)*
- [ ] Ieșirea modelului se validează cu schema și cu C2/C3; câmpurile în plus se ignoră. *(testat)*
- [ ] Cheia API: doar în mediu, nu în jurnal, nu în erori, nu în corpul cererii sau în URL. *(testat parțial; căutare `LLM_API_KEY` în cod)*
- [ ] Jurnalul `llm_calls` nu conține textul documentului, promptul sau răspunsul întreg; nu există flag de depanare. *(testat)*
- [ ] Utilizatorul este informat la încărcare că documentul este procesat de un serviciu extern (ADR-0012, constrângerea 3): interfața (Segmentul 6).

## E. Economie de apeluri

- [ ] Extragerea se face în 1–3 apeluri pe document (loturi de cel mult `LLM_BATCH_MAX_CHARS`); un pasaj nu se desparte. *(testat)*
- [ ] O analiză reluată pe un document deja analizat cu același prompt nu apelează modelul; cu alt prompt apelează fără dubluri. *(testat)*
- [ ] Nimic în afară de extragerea conceptelor nu se generează la încărcare (RF10, ADR-0012).
- [ ] Ținta de 5–6 apeluri pe document pentru tot ciclul este măsurată pe un document real (3B / Segmentul 4).

## F. Rezerva clasică

- [ ] Nu apelează modelul, nu consumă cotă, nu scrie în jurnalul modelului. *(testat)*
- [ ] Fiecare rezultat citează o propoziție exactă a documentului și trece prin `verifySource`. *(testat)*
- [ ] Se oferă la `LLM_QUOTA_EXHAUSTED`, `LLM_UNAVAILABLE` și la cerere explicită; nu pornește singură.
- [ ] Interfața distinge „generat clasic” de „generat cu LLM” (`concepts.origin`, `materials.origin`; Segmentele 4 și 6).

## G. Date și contracte

- [ ] Migrări cu inversă scrisă de mână: `llm_calls.prompt_version`, `concepts.origin` cu `classic`, `concepts.active` (Q57),
      `materials.prompt_version`, `materials.origin` (Segmentul 4). `docs/DATA_MODEL.md` actualizat.
- [ ] `LLM_QUOTA_EXHAUSTED` este în catalogul de erori și în `openapi.json` (făcut în 3A).
- [ ] Variabilele noi sunt în `core/config.ts` și `.env.example` **împreună** (regula 13); lista din `llm.md` §13.
- [ ] Nicio dependență nouă fără motiv: `GeminiClient` folosește `fetch`, nu un SDK (`llm.md` §2).
- [ ] `docs/SRS` 3.1.3 / Tabelul 3.3 și Dosar C3 actualizate în teză (`llm.md` §12).
