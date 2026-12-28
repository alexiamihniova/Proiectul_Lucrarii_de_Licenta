# Teste: nucleul LLM (Segmentul 3)

Contractul pentru Segmentul 3B. Testele sunt în `backend/tests/llm/` și `backend/tests/llm-eval/`; rulează cu
`FakeLLMClient`, un ceas controlat și PostgreSQL real. **Nicio rulare a lor nu apelează furnizorul real.**
Design: [`llm.md`](llm.md). La predarea 3A testele erau excluse din `make test` (`make test-llm`, jobul CI `llm-spec`, neblocant); excluderea a fost ștearsă în 3B și testele rulează în `make test` și în jobul `backend`. La predarea 3A pică **numai** cu `NOT_IMPLEMENTED` (stub-uri), cu excepția a
trei categorii care nu depind de stub-uri: testele existente ale `FakeLLMClient` (`tests/llm-fake.test.ts`),
cele două verificări ale formei tabelului 4.2 și testul care arată că schema ieșirii refuză JSON invalid.

**Cum au fost verificate.** Înainte de predare, testele au fost rulate pe implementări de referință aruncate
(funcțiile pure, limitatorul, `LlmService`, serviciul de analiză, rezerva clasică în versiune simplă și
`GeminiClient` cu `fetch` fals), ținute în afara depozitului. Toate au trecut; greșelile din teste găsite astfel au
fost corectate (`git log`, commit-ul „Fix the 3A tests…”). Referințele **nu** sunt calea de urmat pentru 3B: sunt
simple și cu defecte de performanță cunoscute; contractul este documentul de design.

## Trasabilitate

| Fișier | Ce verifică | Cerințe |
| ------ | ----------- | ------- |
| `llm/decision-rules.test.ts` | Tabelul 4.2: toate cele **16** combinații C1, C4, C2, C3 → A1–A4 și R1–R5, transcrise rând cu rând; acoperirea 8+4+2+1+1 din Tabelul 4.3; A1 numai când toate condițiile sunt adevărate. Regula adaptată pentru concepte K1–K4, separat | RF9, RF10, RB1; C-13, C-14, C-15; UC-06, UC-17; Dosar 4.1 |
| `llm/source-verification.test.ts` | `normalizeForMatch` (cele șase transformări din Q55, fără eliminarea diacriticelor, idempotență); `verifySource`: pasaj inexistent, **pasaj din alt document**, citat în alt pasaj, citat modificat, parafrazat, fără diacritice, gol, ligaturi, pură | RF9, RB1, C2, C3; UC-17; Q55 |
| `llm/concept-selection.test.ts` | `selectConcepts`: id-uri de pasaj inventate sau din alt document, concept fără pasaj valid, duplicate în același răspuns și între loturi, concept existent în materie (legare, nu creare), limita de 100, duplicatele nu consumă limita, răspuns gol | RF7, RF8, RB1; Q47, Q52; UC-05 |
| `llm/rate-limiter.test.ts` | Token bucket: primul apel imediat, spațiere `60 000 / rpm`, nu depășește RPM-ul la cereri simultane, ordine, plafon de așteptare → `LLM_QUOTA_EXHAUSTED` (scope `rate`), cererea refuzată nu ia loc, `pause`/`resume` doar când se așteaptă | ADR-0012; Q56 |
| `llm/llm-service.test.ts` | Un apel = un rând în jurnal (utilizator, document, jetoni, ceasul injectat), fără text în jurnal; reîncercări C-14 (≤ 2, apoi M07); timeout și eroare furnizor reîncercate; 429: backoff exponențial cu jitter, plafon, `Retry-After`, număr limitat, `maxAttemptsTotal`; cota zilnică a furnizorului nereîncercată; cota per utilizator și bugetul per proiect (80 %), zile în fusul orar potrivit, rânduri `PENDING` numărate, reîncercările numără; **cereri simultane la limită** (exact N trec); așteptarea în limitator | RF23, RNF (cost, jurnal); C-06, C-14; Q44, Q56; ADR-0012 |
| `llm/analysis-service.test.ts` | `analyseDocument`: concepte salvate legate de pasaje **reale**, modelul vede id-uri locale, id inventat respins și numărat (`items_received`/`items_accepted`), document fără concepte rămase = `NO_CONCEPTS_EXTRACTED` (Q52, C), limita de 100 pe mai multe loturi, loturi (un pasaj nu se desparte), eșec la lotul al doilea nu salvează nimic, `LLM_UNAVAILABLE`, `LLM_QUOTA_EXHAUSTED`, document inexistent, semnal oprit; **reprocesarea și cache-ul extragerii** (a doua rulare nu apelează modelul; versiune nouă de prompt apelează fără dubluri); legare K2; C4 per materie; ceasul de lucru; cota proprietarului | RF7, RF9, RB1; C-14; Q47, Q52, Q53, Q56; UC-04, UC-05 |
| `llm/classic-fallback.test.ts` | Rezerva clasică: extragere (citat = **propoziție exactă**, conține numele, ≤ 100, deterministă, document gol), flashcard-uri „X este…”, teste „completează” cu 4 variante și distractori din alte concepte, rezumat în ordinea documentului, **orice rezultat trece prin `verifySource`**; activare: cota epuizată → eșec → `analyseDocumentClassic` fără model, fără cotă și fără rând în jurnal; legare doar de pasajele documentului; fără dubluri | ADR-0012; RB1; `llm.md` §8 |
| `llm/privacy.test.ts` | Către model pleacă doar `passages` (id local, pagină, text); nicio urmă de e-mail, nume de materie, nume de fișier, id de utilizator/document/materie; opțiunile apelului; jurnalul nu conține e-mailul sau textul | ADR-0012 (constrângerea 3); RNF; `llm.md` §9 |
| `llm/gemini-client.test.ts` | `GeminiClient` cu `fetch` fals: cheia în antet, nu în corp sau URL; JSON structurat; jetoni; doar pasajele; **fără instrumente**; delimitatori cu jeton per cerere și eliminarea lui din text (și pentru răspunsul unui student); JSON invalid / formă greșită / gol / blocat → `invalid_response`; câmpuri în plus nu trec; 429 pe minut față de pe zi, 5xx, 401, 400, rețea, `Retry-After`, timeout cu anulare; eroarea nu poartă cheia sau textul | ADR-0012, ADR-0009; RNF7; `llm.md` §2, §3, §9 |
| `llm/analysis-port.test.ts` | Portul din 2C cu analiza reală și **workerul real**: „În coadă” → „Gata” cu concepte legate de pasajele lui; ce vede modelul; trei JSON invalide → „Eroare” `LLM_UNAVAILABLE`; cotă epuizată → „Eroare” `LLM_QUOTA_EXHAUSTED`; fără concepte rămase → „Eroare” `NO_CONCEPTS_EXTRACTED` (Q52, C), apoi reprocesare; **așteptarea în limitator nu intră în limita de timp**; plafonul de așteptare; document șters nu se analizează | RF7; C-08, C-10; Q52, Q53, Q56; UC-04 |
| `llm-eval/traps.test.ts` (cu `cases.ts`) | Setul de capcane pe 5 documente mici: pasaj inexistent, citat modificat, parafrazat, fără diacritice, pasaj dintr-un alt document, citat din alt pasaj, șapte forme de JSON invalid, duplicat, text din PDF cu ligaturi; concepte cu id inventat și duplicate; **injecție de prompt** în document și în răspunsul unui student cu un „model” care ascultă | RB1, RF9; R1–R5; Q55; ADR-0012 |
| `llm-eval/run-real.ts` | NU este test. Rulează aceleași documente pe modelul real, numai la cerere: `make eval-llm` afișează numărul de apeluri (5), `make eval-llm YES=1` le face | ADR-0012 |

## Ce NU acoperă testele (și cine le acoperă)

- **Calitatea conceptelor și a rezumatelor** (un concept util, o definiție corectă): doar evaluarea pe modelul real
  (`eval-llm`) și verificarea manuală a autoarei. RB1 garantează sursa, nu corectitudinea afirmației (`llm.md` §5).
- **Cache-ul materialelor** (concept, tip, versiune de prompt) și generarea grupată: Segmentul 4 (`content`). Aici
  este testat doar cache-ul extragerii.
- **`generateMaterials` grupat** (schemă nouă): Segmentul 4.
- **Prompturile finale**: 3B le scrie; testele lor verifică doar structura (delimitatori, fără instrumente, fără date de cont).
- **Mai mulți workeri**: limitatorul de rată este per proces (`llm.md` §3); cota zilnică este corectă între procese
  (blocare consultativă), dar nu este testată cu două procese reale.
- **Rata reală a Google** și diferența dintre contorul nostru și al lor: de măsurat în 3B pe contul real.
- **Q53 (60 s pe 100 de pagini cu apeluri reale)**: măsurătoare manuală în 3B.
- **Migrările** (`llm_calls.prompt_version`, `concepts.origin = 'classic'`, `concepts.active`, `materials.prompt_version/origin`):
  3B le scrie cu inversă; testele lor se adaugă atunci.
- **Rută pentru „Analizează fără model”**: Segmentul 6 (interfața) și contractul API; în 3A există doar `analyseDocumentClassic`.
