# Întrebări deschise

Contradicții, lipsuri și ambiguități găsite în `SRS_Specificarea_Cerintelor_Software.docx` și în
`Dosar_Modele_Vizuale_Cerinte.pdf` în timpul Segmentului 0. Nicio întrebare nu a fost rezolvată
în tăcere: fiecare are o propunere și spune ce face fundația **acum**, ca segmentul care o
întâlnește să știe de unde pornește.

Stări: **Deschisă** (așteaptă decizia autoarei) · **Confirmată** (decisă, păstrată ca istoric).

Cum se închide o întrebare: autoarea decide, se actualizează rândul (stare, decizie, dată), iar
dacă decizia schimbă schema sau contractul, segmentul respectiv face migrarea și `make openapi`.

## Rezumat

| Nr. | Subiect                                                        | Segment | Stare      |
| --- | -------------------------------------------------------------- | ------- | ---------- |
| Q1  | Păstrarea jurnalului APEL_LLM: 12 luni sau 90 de zile          | 7       | Deschisă   |
| Q2  | Starea „Blocat temporar” a contului                            | 1       | Confirmată |
| Q3  | Materialele neverificate: nu se salvează, dar se numără        | 3, 4, 7 | Deschisă   |
| Q4  | CONCEPT ține de materie (SRS) sau de document (Dosar)          | 3       | Confirmată |
| Q5  | Valorile implicite ale preferințelor                           | 1       | Confirmată |
| Q6  | Limita lunară de cost: valoare implicită și monedă             | 7       | Deschisă   |
| Q7  | Dificultatea nu este păstrată pe material                      | 4       | Deschisă   |
| Q8  | Unde se țin întrebările unui test înainte de răspunsuri        | 4       | Deschisă   |
| Q9  | Unicitatea materialelor (C-13) în baza de date                 | 4       | Deschisă   |
| Q10 | Administratorul tratează rapoarte fără să vadă materialul      | 7       | Deschisă   |
| Q11 | Forma exportului CSV                                           | 1       | Confirmată |
| Q12 | Documentele șterse logic: cât se păstrează; ocolirea limitei zilnice | 2 | Confirmată |
| Q13 | Actualizarea stării documentului în 5 s: interogare periodică | 2, 6 | Confirmată |
| Q14 | Generarea materialelor: sincronă sau în fundal                 | 4       | Deschisă   |
| Q15 | Feedback după fiecare răspuns și scor doar la final            | 4       | Deschisă   |
| Q16 | Numărul de pagini pentru DOCX și TXT | 2 | Confirmată |
| Q17 | Unicitatea numelui materiei: cu sau fără majuscule | 2 | Confirmată |
| Q18 | „Marchează ca incorect” (RF10) și „Raportează” (RF12)          | 4       | Deschisă   |
| Q19 | Auditul în jurnalul structurat, fără tabel                     | 1, 7    | Confirmată |
| Q20 | Memento-ul „în aplicație” fără entitate proprie                | 8       | Deschisă   |
| Q21 | Crearea contului inițial de administrator                      | 1       | Confirmată |
| Q22 | Deconectarea nu revocă jetonul JWT                             | 1       | Confirmată |
| Q23 | Reîncercarea e-mailurilor: 3 încercări (SRS) sau una (C-01)    | 8       | Deschisă   |
| Q24 | RĂSPUNS nu are legătură directă cu utilizatorul                | 4, 5    | Deschisă   |
| Q25 | Docker Compose nu a fost rulat local                           | 0       | Confirmată |
| Q26 | Versiunea documentelor din `docs/`                             | 0       | Deschisă   |
| Q27 | Cele 15 entități din enunț și cele 16 tabele                   | 0       | Confirmată |
| Q28 | Tipurile de material: patru (RF10) sau cinci (Tabelul 3.21)    | 4       | Confirmată |
| Q29 | `tests.subject_id`                                             | 4       | Confirmată |
| Q30 | Stack: Node.js, nu Python                                      | 0       | Confirmată |
| Q31 | PPTX                                                           | 2       | Confirmată |
| Q32 | Precondiția UC-06 „limita zilnică nu este depășită”            | 4       | Deschisă   |
| Q33 | Limitarea ratei per IP: valori                                 | 1       | Confirmată |
| Q34 | Parola și limita de 72 de octeți a bcrypt                      | 1       | Confirmată |
| Q35 | Blocarea după 5 încercări dezvăluie că e-mailul există         | 1       | Confirmată |
| Q36 | Contul blocat de administrator: ce poate face și ce i se spune | 1, 7    | Confirmată |
| Q37 | Administratorul își blochează sau își șterge propriul cont     | 1, 7    | Confirmată |
| Q38 | Resetarea parolei ridică blocarea temporară                    | 1       | Confirmată |
| Q39 | Mai multe jetoane de resetare valabile simultan                | 1       | Confirmată |
| Q40 | Schimbarea parolei și a e-mailului din cont nu există în SRS   | 1       | Confirmată |
| Q41 | Sesiunea nu se prelungește la activitate                       | 1       | Confirmată |
| Q42 | Acordul GDPR: fără versiune și fără retragere                  | 1       | Confirmată |
| Q43 | Ștergerea fișierelor la ștergerea contului, înainte de Segmentul 2 | 1, 2 | Amânată (2) |
| Q44 | Cota zilnică de apeluri către model per utilizator             | 3, 4    | Confirmată |
| Q45 | Exportul citește direct tabelele altor module                  | 1, 2–5  | Confirmată |
| Q46 | Textul structurat: tabel nou `sentences` (al 17-lea) | 2 | Confirmată |
| Q47 | Reprocesarea nu reextrage textul | 2, 3 | Confirmată |
| Q48 | Limita de pagini: PDF la încărcare, DOCX și TXT la analiză | 2 | Confirmată |
| Q49 | Citirea configurărilor înainte de Segmentul 7 | 2, 7 | Confirmată |
| Q50 | Interogări de citire peste tabelele altor module: un singur loc (`shared-queries`) | 1, 2, 5 | Confirmată |
| Q51 | Conceptele rămase fără pasaje după ștergerea unui document | 2, 3 | Închisă prin Q57 (29.11.2026) |
| Q52 | Analiza înainte de Segmentul 3: documentul devine „Gata” fără concepte | 2, 3 | Închisă prin C (08.12.2026) |
| Q53 | Limita de 60 s pentru analiză: valoare provizorie | 2, 3 | Confirmată (provizorie) |
| Q54 | Rularea cozii în procesul worker (Segmentul 2C) | 2 | Confirmată |

---

## Întrebări deschise

### Q1. Păstrarea jurnalului APEL_LLM: 12 luni sau 90 de zile

- **Contradicție.** SRS 3.4: „Jurnalul APEL_LLM se păstrează 12 luni”. Dosar, C-20: „se păstrează
  90 de zile, apoi se șterge”.
- **Propunere.** 90 de zile: C-20 este formulată ulterior, tocmai ca să clarifice entitatea, și
  respectă mai bine minimizarea datelor (GDPR). Valoarea să fie o setare, nu o constantă.
- **Acum.** Schema nu impune nimic. Sarcina de curățare este a Segmentului 7 și nu există încă.

### Q2. Starea „Blocat temporar” a contului

- **Decizie (16.11.2026).** Propunerea de mai jos (câmpul de decizie a rămas necompletat la Segmentul 1A).

- **Ambiguitate.** SRS: `stare (activ, blocat)` + `blocat până la`. C-17: contul „va avea starea
  «Blocat temporar» timp de 15 minute, apoi va reveni automat la «Activ»; starea este păstrată pe
  cont”.
- **Propunere.** Fără a treia valoare în `status`. „Blocat temporar” înseamnă
  `locked_until > now()`. Este păstrat pe cont, rezistă la repornire și revine automat, fără un
  proces care să rescrie starea. `status = 'blocked'` rămâne doar pentru blocarea de către
  administrator (RF21).
- **Acum.** Așa este schema: `users.status ∈ {active, blocked}`, `failed_login_attempts`,
  `locked_until`. API-ul răspunde `429 ACCOUNT_TEMPORARILY_LOCKED` cu
  `details.retry_after_seconds` (C-12).

### Q3. Materialele neverificate: nu se salvează, dar se numără

- **Contradicție, rezolvată parțial de Dosar.** RF9: elementele neverificate „vor fi marcate
  «Sursă neverificată»” (deci păstrate). C-15 corectează: nu se salvează, se afișează M09 și se
  numără pentru RF23. SRS păstrează totuși câmpul MATERIAL.`sursă verificată (da/nu)`.
- **Problemă rămasă.** Dacă materialele respinse nu se salvează, rata din RF23
  (acceptate / primite) nu are din ce se calcula.
- **Propunere.** Două contoare pe `llm_calls`: `items_received` și `items_accepted`, completate
  la fiecare apel de extragere sau generare. Rata = 1 − Σacceptate / Σprimite. Câmpul
  `materials.source_verified` rămâne (este în SRS), dar pentru un material salvat este mereu
  `true`; constrângerea `status <> 'valid' OR source_verified` impune RB1.
- **Acum.** Contoarele și constrângerea există. `GenerateMaterialsResponse` are
  `rejected_unverified_count`, ca interfața să poată afișa M09.
- **De confirmat.** Dacă `source_verified` trebuie păstrat ca și coloană sau eliminat.

### Q5. Valorile implicite ale preferințelor

- **Decizie (16.11.2026).** Propunerea de mai jos (câmp necompletat la Segmentul 1A).

- **Lipsă.** C-23 spune „cu valorile implicite din RF18”, dar RF18 dă doar intervale.
- **Propunere.** Temă deschisă; mascotă activă; ora 18:00; canal „în aplicație” (niciun e-mail
  fără ca studentul să-l aleagă); obiectiv 20 de recapitulări pe zi.
- **Acum.** Acestea sunt valorile `DEFAULT` din tabelul `preferences`.

### Q6. Limita lunară de cost: valoare implicită și monedă

- **Lipsă.** RF25 cere limita, SRS 2.1.8 enumeră valorile implicite ale celorlalte setări, dar nu
  și pe aceasta. Moneda nu este precizată nicăieri.
- **Propunere.** 10 USD pe lună calendaristică; costul se estimează în USD, moneda în care
  furnizorii publică prețurile.
- **Acum.** `defaultSettings()` scrie `monthly_cost_limit = 10`; contractul descrie câmpurile de
  cost ca USD.

### Q7. Dificultatea nu este păstrată pe material

- **Lipsă.** RF11 configurează testul cu dificultate (ușor, mediu, dificil), iar generarea
  primește dificultatea (Tabelul 3.3), dar entitatea MATERIAL nu are acest câmp. Un test „dificil”
  nu poate alege materialele existente potrivite.
- **Propunere.** Coloană `materials.difficulty` (`easy | medium | hard`, NULL pentru rezumat),
  adăugată printr-o migrare a Segmentului 4.
- **Acum.** Coloana nu există. Contractul acceptă `difficulty` la generare și la test.

### Q8. Unde se țin întrebările unui test înainte de răspunsuri

- **Lipsă.** În ERD, TEST și MATERIAL sunt legate doar prin RĂSPUNS. Până când studentul
  răspunde, nu există nicio înregistrare a întrebărilor alese pentru test, deci testul nu poate
  fi reluat (SRS 3.6.2 cere reluarea).
- **Propunere.** Lista se păstrează în `tests.config`, în câmpul `material_ids` (instantaneu al
  întrebărilor, în ordine). Fără tabel nou.
- **Alternativă.** Rânduri `answers` create dinainte, cu `given_answer` NULL (cere coloană
  opțională).
- **Acum.** `tests.config` este `jsonb` liber; `given_answer` este `NOT NULL`.

### Q9. Unicitatea materialelor (C-13) în baza de date

- **Lipsă.** C-13 interzice salvarea unui material cu „același enunț, după normalizare” pentru
  același concept și tip. Schema nu poate impune asta fără enunțul normalizat.
- **Propunere.** Coloană `statement_hash` (hash al enunțului normalizat) + index unic
  (`concept_id`, `type`, `statement_hash`), într-o migrare a Segmentului 4. Normalizarea să fie
  aceeași funcție ca la verificarea surselor (majuscule, spații).
- **Acum.** Doar index neunic (`concept_id`, `type`). Regula R2 trebuie verificată în serviciu.

### Q10. Administratorul tratează rapoarte fără să vadă materialul

- **Contradicție.** RF24: administratorul vede lista materialelor raportate și poate elimina
  materialul. SRS 3.4: administratorul nu accesează „textul PASAJ, RĂSPUNS sau MATERIAL”.
  Fără text, nu poate judeca dacă raportul este întemeiat.
- **Propunere.** Pentru un material **raportat**, administratorul vede enunțul, răspunsul și
  explicația (nu pasajul și nu documentul). Studentul care raportează își expune voluntar acel
  material; restul rămâne inaccesibil. Cere o modificare a SRS 3.4.
- **Acum.** Contractul respectă litera SRS: `AdminReport` conține motivul, tipul și starea
  materialului, fără text.

### Q11. Forma exportului CSV

- **Decizie (16.11.2026).** Propunerea de mai jos: JSON, respectiv ZIP cu câte un CSV pe set (câmp necompletat la Segmentul 1A). Segmentul 1B justifică dependența pentru ZIP.

- **Ambiguitate.** RF20 cere export „în format JSON și CSV” pentru materii, concepte, rezultate
  și progres. Patru seturi de date nu încap într-un singur fișier CSV.
- **Propunere.** `format=json` → un document JSON. `format=csv` → arhivă ZIP cu câte un CSV
  pentru fiecare set.
- **Acum.** Așa descrie contractul `GET /account/export`. ZIP-ul va cere o dependență în
  Segmentul 1; alternativa fără dependență este câte o cerere pe set (`?format=csv&set=concepts`).

### Q12. Documentele șterse logic: cât se păstrează; ocolirea limitei zilnice

- **Decizie (23.11.2026).** Confirmat: 48 de ore, configurabil (`DELETED_DOCUMENT_RETENTION_HOURS`); ocolirea limitei zilnice prin ștergerea materiei este acceptată.

- **Lipsă.** Starea „Șters” este finală, dar nu se spune cât rămâne rândul. Separat: ștergerea
  unei materii șterge fizic și documentele ei, deci un student poate ocoli limita de 10 încărcări
  pe zi ștergând materia.
- **Propunere.** (a) O sarcină a workerului șterge fizic rândurile `deleted` mai vechi de 48 de
  ore (contorul zilnic nu mai are nevoie de ele). (b) Ocolirea prin ștergerea materiei se
  acceptă: costă studentul toată munca din materie.
- **Acum.** Rândurile șterse rămân nelimitat. Ștergerea contului și a materiei le elimină.

### Q13. Actualizarea stării documentului în 5 s: interogare periodică

- **Decizie (23.11.2026).** Confirmat: interogare periodică la cel mult 3 s.

- **Decizie de proiectare nespecificată.** C-02 cere actualizarea stării afișate în cel mult 5 s,
  fără reîncărcarea paginii.
- **Propunere.** Interogare periodică: cât timp un document este `queued` sau `processing`,
  frontendul cere `GET /documents/{id}` la 2–3 s. Fără WebSocket sau SSE: mai puțin cod, merge
  prin orice proxy, iar 15–50 de utilizatori nu justifică o conexiune permanentă.
- **Acum.** Contractul documentează interogarea periodică. Nu există canal în timp real.

### Q14. Generarea materialelor: sincronă sau în fundal

- **Tensiune.** RNF3 cere un test de 10 întrebări în cel mult 20 s, dar SRS 3.1.3 permite 60 s
  pe apel și două reîncercări, adică până la 180 s într-o singură cerere HTTP.
- **Propunere.** Sincron în versiunea 1 (`POST /materials/generate` răspunde când a terminat),
  cu un buget total de timp impus de serviciu (de exemplu 60 s pentru toate încercările) și
  M07 la depășire. Dacă măsurătorile arată că nu ajunge, generarea trece în worker printr-un ADR
  nou și contractul devine `202` + stare.
- **Acum.** Contractul este sincron (`201` cu materialele).

### Q15. Feedback după fiecare răspuns și scor doar la final

- **Ambiguitate.** UC-07, pasul 5: după fiecare răspuns se afișează răspunsul corect, explicația
  și sursa. C-05: scorul nu se afișează înainte de încheierea ambelor ramuri de evaluare.
  Diagrama de activitate evaluează răspunsurile scurte după trimiterea testului, dar T4 vorbește
  de „evaluarea unui răspuns scurt” în 20 s.
- **Propunere.** După fiecare răspuns: răspunsul corect, explicația, sursa și verdictul, dacă
  este disponibil imediat (grilă, adevărat/fals: da; răspuns scurt: evaluat pe loc, cu
  `unevaluated` dacă modelul nu răspunde). Scorul total și pe concepte doar la `finish`.
- **Acum.** `AnswerFeedback.verdict` poate fi `unevaluated`; `total_score` este NULL până la
  finalizare (impus și de schemă).

### Q16. Numărul de pagini pentru DOCX și TXT

- **Decizie (23.11.2026).** Confirmat: 3000 de caractere pe „pagină” pentru DOCX și TXT.

- **Lipsă.** Limita de 100 de pagini și câmpul `pagină` al pasajului presupun pagini. Un fișier
  TXT nu are pagini, iar un DOCX nu are pagini fixe fără redare.
- **Propunere.** Pentru TXT și DOCX, o „pagină” = 3000 de caractere de text curățat; regula se
  documentează în interfață („aproximativ”). PDF folosește paginile reale.
- **Acum.** `page_count` este opțional; `passages.page ≥ 1`. Regula este a Segmentului 2.

### Q17. Unicitatea numelui materiei: cu sau fără majuscule

- **Decizie (23.11.2026).** Confirmat; indexul devine `(user_id, lower(name))` în migrarea Segmentului 2B.

- **Ambiguitate.** RF3: „unic pentru student”. Nu se spune dacă „Baze de date” și „baze de date”
  sunt același nume.
- **Propunere.** Același nume (comparație fără majuscule și fără spații la capete), ca la
  concepte (RF7).
- **Acum.** Indexul unic este pe (`user_id`, `name`) exact. Schimbarea cere o migrare mică
  (index pe `lower(name)`).

### Q18. „Marchează ca incorect” (RF10) și „Raportează” (RF12)

- **Ambiguitate.** RF10: studentul „va putea marca un material ca incorect”. RF12: studentul
  „va putea raporta o întrebare ca greșită, cu un motiv”. Nu se spune dacă sunt aceeași acțiune.
- **Propunere.** Aceeași acțiune și aceeași entitate (RAPORT_MATERIAL), cu motiv obligatoriu.
- **Acum.** O singură rută: `POST /materials/{id}/reports`.

### Q20. Memento-ul „în aplicație” fără entitate proprie

- **Lipsă.** RF18 permite canalul „în aplicație”, dar nu există o entitate pentru notificări.
- **Propunere.** Fără entitate: `GET /reminders/in-app` calculează pe loc dacă ora aleasă a
  trecut azi și există concepte scadente. Nu există istoric de notificări.
- **Acum.** Ruta este în contract.

### Q21. Crearea contului inițial de administrator

- **Decizie (16.11.2026).** Propunerea de mai jos: comanda `npm run admin:create` (câmp necompletat la Segmentul 1A).

- **Lipsă.** SRS 2.1.8 cere un cont inițial de administrator, fără să spună cum se creează.
- **Propunere.** O comandă a Segmentului 1 (`npm run admin:create -- --email …`), care cere
  parola interactiv; fără valori implicite în cod sau în `.env`.
- **Acum (Segmentul 1B).** `npm --prefix backend run admin:create -- --email <adresă>` sau
  `make admin EMAIL=<adresă>`; scriptul este `backend/src/scripts/create-admin.ts`. `make seed`
  scrie doar setările.

### Q22. Deconectarea nu revocă jetonul JWT

- **Decizie (16.11.2026).** Cale de mijloc, fără coloană nouă (ADR-0011): JWT-ul poartă o
  amprentă a parolei, calculată cu HMAC cu secretul serverului, deci schimbarea parolei
  invalidează toate sesiunile. Deconectarea șterge doar cookie-ul. Utilizatorul este citit din
  bază la fiecare cerere, deci blocarea de către administrator are efect imediat.
- **Risc acceptat.** După deconectare, un JWT furat rămâne valid până la expirare (cel mult 24 h)
  sau până la schimbarea parolei. Opțiune viitoare: coloana `users.session_version`.

- **Limită a soluției.** Cu un JWT fără stare, deconectarea șterge cookie-ul, dar un jeton copiat
  rămâne valid până la expirare (cel mult 24 de ore).
- **Propunere.** Se acceptă: cookie-ul este `HttpOnly`, deci greu de copiat, iar contul este
  verificat în baza de date la fiecare cerere (un cont blocat sau șters pierde accesul imediat).
  Revocarea strictă ar cere un tabel de sesiuni (ADR-0005).
- **Acum.** Doar configurarea există; implementarea este a Segmentului 1.

### Q23. Reîncercarea e-mailurilor: 3 încercări (SRS) sau una (C-01)

- **Contradicție.** SRS 3.1.3: „Trimiterea se încearcă de cel mult 3 ori”. C-01: „va reîncerca o
  singură dată după 5 minute”. C-16 (memento): „va reîncerca o dată după 30 de minute”.
- **Propunere.** Regulile din Dosar, mai precise: link de resetare → o reîncercare după 5 minute;
  memento → o reîncercare după 30 de minute, apoi renunțare pentru ziua respectivă.
- **Acum.** Neimplementat (Segmentul 8). Reîncercarea după minute cere ca starea să fie
  păstrată undeva: propunerea este o sarcină a workerului și `last_reminder_sent_on` pentru
  memento; pentru linkul de resetare, studentul poate cere altul.

### Q24. RĂSPUNS nu are legătură directă cu utilizatorul

- **Observație.** La recapitulare `test_id` este NULL, deci proprietarul răspunsului se află doar
  prin `material → concept → subject → user`. Funcționează, pentru că fiecare material aparține
  unei singure materii a unui singur student, dar interogările de progres (serie de zile,
  evoluție pe 30 de zile) fac patru join-uri.
- **Propunere.** Se păstrează ca în SRS. Dacă măsurătorile T1 o cer, Segmentul 5 adaugă
  `answers.user_id` printr-o migrare.
- **Acum.** Ca în SRS, cu index pe (`material_id`, `answered_at`).

### Q25. Docker Compose nu a fost rulat local

- **Stare de fapt.** Pe mașina de dezvoltare nu este instalat Docker. `infra/docker-compose.yml`
  și Dockerfile-urile au fost verificate doar sintactic. Verificarea reală (`make up`, `/health`,
  cele 16 tabele) se face în jobul `compose` din CI, la primul push.
- **Local s-a verificat** modul fără Docker: PostgreSQL 18 (Postgres.app), `make migrate`,
  `make seed`, `make test`, `make lint`, serverul și proxy-ul frontendului. CI și Compose folosesc
  PostgreSQL 16; migrarea nu folosește nimic specific unei versiuni.
- **Verificat (16.11.2026).** La primul push al ramurii `segment-1a-auth-design`, jobul `compose`
  din CI a trecut: `make up` de la zero, `/health`, proxy-ul frontendului, cele 16 tabele. Tot
  atunci au trecut joburile `backend` și `frontend`. Local, Docker rămâne neinstalat.

### Q26. Versiunea documentelor din `docs/`

- **Stare de fapt.** `docs/` nu exista. SRS a fost copiat din
  `Desktop/Laboratoare2027/ASCS/SRS_… (1).docx` (9 noiembrie), cum s-a indicat. Dosarul nu era în
  `docs/`; a fost găsit și copiat din `Documents/Dosar_Modele_Vizuale_Cerinte.pdf`.
- **De confirmat.** Că acesta este Dosarul de referință. Din el s-au citit integral textul și
  tabelele, plus figurile 3.1 (stări), 3.2 (dialoguri), 5.2 (cazuri de utilizare) și 5.3 (ERD).
  Figurile DFD, swimlane, diagrama de activitate și arborele de funcționalități au fost folosite
  doar prin descrierile lor din text.
- **Notă.** Secțiunea 6.3 a Dosarului (recenzia încrucișată) este necompletată; observațiile
  recenzorului pot aduce cerințe noi.

### Q32. Precondiția UC-06 „limita zilnică nu este depășită”

- **Ambiguitate.** Precondițiile UC-06 (generarea materialelor) includ „Limita zilnică nu este
  depășită”, dar singura limită zilnică definită este cea de încărcări (RF25, P6), care nu are
  legătură cu generarea.
- **Propunere.** Se ignoră pentru generare: nu există o limită de generări pe zi. Costul este
  controlat prin limita lunară (RF25) și prin limitele pe cerere (1–20 concepte, 1–20 materiale).
- **Acum.** Contractul nu are eroare de limită pentru generare.

### Q33. Limitarea ratei per IP: valori

- **Decizie (16.11.2026).** Confirmat: 20 de cereri pe minut per IP pe rutele publice de cont și 3 linkuri
  de resetare pe oră per cont, ambele configurabile. La demonstrație, când mai mulți utilizatori
  vin din aceeași rețea (aceeași adresă IP publică), limita per IP se mărește din configurare
  (`RATE_LIMIT_AUTH_MAX`), fără modificări de cod.

- **Lipsă.** SRS dă o singură limită: 5 încercări eșuate consecutive pentru același e-mail,
  15 minute (RF2). Nu există limite per adresă IP, deși fără ele un atacator poate încerca o
  parolă pe mii de conturi sau poate umple baza cu conturi.
- **Propunere.** Pe rutele publice de cont (înregistrare, autentificare, cerere și confirmare de
  resetare, dezabonare): cel mult 20 de cereri pe minut per IP. Cereri de resetare: cel mult 3 pe
  oră per cont. Toate configurabile.
- **Acum.** `RATE_LIMIT_AUTH_MAX=20`, `RATE_LIMIT_AUTH_WINDOW_SECONDS=60`,
  `PASSWORD_RESET_MAX_PER_HOUR=3`. Contorul este în memoria procesului API (un singur proces în
  pilot); la mai multe procese ar trebui mutat în baza de date.

### Q36. Contul blocat de administrator: ce poate face și ce i se spune

- **Decizie (16.11.2026).** Confirmat, propunerea de mai jos.

- **Lipsă.** RF21 permite blocarea, dar nu spune ce vede studentul blocat.
- **Propunere.** Cu parola corectă primește `403 ACCOUNT_BLOCKED` („Contul este blocat de
  administrator”); cu parola greșită primește M03, ca oricine, deci blocarea nu se află fără
  parolă. Sesiunile existente primesc `403 ACCOUNT_BLOCKED` la următoarea cerere. Nu primește
  link de resetare a parolei (cererea răspunde tot `202`).
- **Acum.** Așa descriu designul și testele din `backend/tests/auth/`.

### Q37. Administratorul își blochează sau își șterge propriul cont

- **Decizie (16.11.2026).** Confirmat. Conturile de administrator se gestionează în afara API-ului;
  procedura este în `docs/design/auth.md`, 6.4.

- **Lipsă.** RF21 nu exclude ca administratorul să se blocheze singur sau să șteargă ultimul cont
  de administrator, ceea ce ar lăsa sistemul fără administrare.
- **Propunere.** Un administrator nu își poate bloca sau șterge propriul cont, iar conturile de
  administrator nu pot fi șterse sau blocate prin API (doar din baza de date). Răspuns: `409 CONFLICT`.
- **Acum.** Așa cer testele serviciului. `POST /account/delete` este oricum doar pentru studenți.

### Q38. Resetarea parolei ridică blocarea temporară

- **Decizie (16.11.2026).** Confirmat, propunerea de mai jos.

- **Lipsă.** RF2 nu spune ce se întâmplă cu blocarea de 15 minute când studentul își resetează
  parola în acest interval.
- **Propunere.** O resetare reușită pune `failed_login_attempts = 0` și `locked_until = NULL`:
  studentul a dovedit că deține căsuța de e-mail. Blocarea de către administrator nu este atinsă.
- **Acum.** Așa cer testele.

### Q39. Mai multe jetoane de resetare valabile simultan

- **Decizie (16.11.2026).** Confirmat, cu condiția: la prima folosire a unui link, toate celelalte
  linkuri active ale contului devin invalide. Verificat de testul „invalidates every other
  outstanding link of the account (Q39)” din `backend/tests/auth/password-reset.test.ts`.

- **Ambiguitate.** Dosar, Tabelul 5.3: „Un student poate cere mai multe resetări; fiecare jeton
  este unic și valabil o oră”. Nu se spune dacă o cerere nouă anulează jetoanele vechi.
- **Propunere.** Jetoanele nefolosite rămân valabile până la expirare (litera Dosarului), dar o
  resetare reușită le anulează pe toate ale contului. Numărul lor este limitat de Q33.
- **Acum.** Așa cer testele.

### Q40. Schimbarea parolei și a e-mailului din cont nu există în SRS

- **Decizie (16.11.2026).** În afara scopului (nu sunt în SRS). Trecute la „Limitări și dezvoltări
  viitoare” în `docs/design/auth.md`, 10.

- **Lipsă.** Singura cale de a schimba parola este resetarea prin e-mail (RF2). Ecranul Setări
  (RF18–RF20) nu are schimbarea parolei și nici a adresei de e-mail.
- **Propunere.** Rămâne așa în versiunea 1. Dacă se adaugă schimbarea parolei din cont, ea cere
  parola curentă și invalidează sesiunile prin același mecanism (ADR-0011).
- **Acum.** Nu există rute pentru ele.

### Q41. Sesiunea nu se prelungește la activitate

- **Decizie (16.11.2026).** Confirmat: sesiune fixă de 24 de ore, conform SRS.

- **Ambiguitate.** RF2: jeton „valabil cel mult 24 de ore”. C-11: la expirare apare ecranul
  „Sesiune expirată”. Nu se spune dacă activitatea prelungește sesiunea.
- **Propunere.** Fără prelungire: sesiunea expiră la 24 de ore de la autentificare, oricâtă
  activitate ar fi. Este citirea literală și cea mai simplă.
- **Acum.** `expires_at` din răspuns este momentul fix al expirării; frontendul îl poate folosi
  ca să anunțe din timp.

### Q42. Acordul GDPR: fără versiune și fără retragere

- **Decizie (16.11.2026).** Versiunea textului de acord se păstrează pe utilizator: coloana
  `users.gdpr_consent_version` (migrarea `0001_user_consent_version`), completată la
  înregistrare din `GDPR_CONSENT_VERSION` și inclusă în export. Fără ecran de reconfirmare
  deocamdată. Textul acordului, inclusiv informarea despre serviciul extern al modelului de
  limbaj (ADR-0012), trebuie finalizat înainte de pilot (lista de verificare, secțiunea J).

- **Lipsă.** UTILIZATOR păstrează doar data acordului. Nu există versiunea textului acceptat și
  nici retragerea acordului altfel decât prin ștergerea contului.
- **Propunere.** Suficient pentru pilot: retragerea acordului = ștergerea contului (RF20).
- **Acum.** `gdpr_consent_at` se completează la înregistrare și nu se mai modifică.

### Q43. Ștergerea fișierelor la ștergerea contului, înainte de Segmentul 2

- **Decizie (16.11.2026).** Rămâne pentru Segmentul 2, ca obligație în
  `docs/design/auth-checklist.md`, secțiunea G. Datele deja trimise furnizorului modelului de
  limbaj nu pot fi șterse la ștergerea contului (vezi ADR-0012).

- **Dependență.** RF20 cere ștergerea imediată a datelor, deci și a fișierelor încărcate. Unde și
  cum stau fișierele pe disc decide Segmentul 2.
- **Propunere.** Modulul `auth` nu atinge discul: primește un port `UserFileStore` cu
  `deleteAllForUser(userId)`, apelat după ce tranzacția de ștergere s-a încheiat. Segmentul 2
  furnizează implementarea; până atunci implementarea implicită nu face nimic și avertizează în
  jurnal. Dacă ștergerea fișierelor eșuează, contul rămâne șters, iar eșecul se jurnalizează;
  Segmentul 2 are nevoie de o curățare a fișierelor orfane.
- **Acum.** Portul este definit în `backend/src/modules/auth/types.ts`.

### Q44. Cota zilnică de apeluri către model per utilizator

- **Decizie (16.11.2026).** Cotele se numără în apeluri către model: buget zilnic per proiect de
  80 % din RPD-ul modelului și cotă per utilizator de 60 de apeluri pe zi, ambele configurabile
  (ADR-0012). Abaterea de la SRS 3.1.3 este acceptată: generarea este grupată per tip de
  conținut și validată per concept; detaliile rămân pentru Segmentul 4. Limita de 10 încărcări
  pe zi din SRS rămâne separată.
- **Formulare propusă pentru SRS 3.1.3**, Tabelul 3.3, rândul „Generare materiale (RF10, RF12)”:
  - Intrare: „Lista conceptelor alese (1–20), fiecare cu pasajele sale (id, text); tipul;
    cantitatea pentru fiecare concept (1–20); dificultatea.”
  - Ieșire: „Listă de materiale, fiecare cu identificatorul conceptului: tip, enunț, răspuns,
    explicație, variante (grilă: 4), id pasaj, citat.”
  - Interval, timp: „Timeout 60 s; ieșirea se validează separat pentru fiecare concept:
    materialele invalide ale unui concept se resping fără a le afecta pe ale celorlalte.”
  - După tabel: „Numărul de apeluri către model este limitat zilnic, per utilizator și pe
    întreaga aplicație; limitele sunt configurabile. La atingerea lor, sistemul afișează un mesaj
    care spune când se poate relua generarea.”

- **Lipsă.** SRS limitează doar încărcările (implicit 10 pe zi per student, configurabil 1–50).
  Nu există limită pentru generare, deși UC-06 o presupune (Q32), iar cota gratuită a
  furnizorului este per proiect, nu per utilizator.
- **Propunerea autoarei.** 5 documente noi pe zi per utilizator, configurabil.
- **Estimare (16.11.2026), cu presupuneri.** Un document de curs obișnuit (20–30 de pagini,
  aproximativ 10 concepte), pentru care studentul cere rezumat, flashcard-uri și un test grilă:
  - extragerea conceptelor: 1–3 apeluri (în medie 2);
  - generarea, după interfața din SRS 3.1.3 (un apel primește un concept și pasajele lui):
    10 concepte × 3 tipuri = 30 de apeluri;
  - evaluarea răspunsurilor deschise: câte un apel pe răspuns (0–5);
  - reîncercări la format greșit (cel mult 2 pe apel): aproximativ 10 %.

  Total: aproximativ 35–40 de apeluri pe document. Dacă un apel de generare ar primi toate
  conceptele alese (abatere de la SRS 3.1.3, de decis la Segmentul 4): aproximativ 5–6.
- **Cota gratuită Gemini**, după citiri din AI Studio raportate de terți în septembrie–octombrie
  2026 (nu din documentația oficială; de verificat pe proiectul propriu): Flash 5 cereri pe
  minut și 20 pe zi; Flash-Lite 15 pe minut, 500 pe zi, 250 000 de jetoane pe minut.
- **Concluzie.** 5 documente pe zi înseamnă 175–200 de apeluri pe zi per utilizator. Pe
  Flash-Lite încap 2 utilizatori activi la maximum pe zi (cu gruparea conceptelor: aproximativ
  16). Pe Flash nu încape nici un singur document. Limita de 15 cereri pe minut face ca un
  document să dureze cel puțin 2–3 minute și cere o coadă cu ritm controlat.
- **Propunere.** (1) Cota per utilizator se numără în apeluri către model, nu în documente,
  fiindcă generarea se face la cerere și un document poate consuma oricât. (2) Pe lângă ea, un
  buget zilnic per proiect, sub cota furnizorului, cu mesaj clar la epuizare. (3) Ambele în
  CONFIGURARE. (4) Limita de încărcări din SRS rămâne separată.
- **Acum.** Nimic implementat; se decide înainte de Segmentele 3 și 4.

### Q45. Exportul citește direct tabelele altor module

- **Decizie (16.11.2026).** Citirea directă rămâne până la Segmentul 5, care are obligația de a
  trece exportul pe serviciile modulelor (lista de verificare, secțiunea G). Răspunsurile date
  de student rămân în export.

- **Contradicție.** Designul (`docs/design/auth.md`, 5.4) spune că datele celorlalte module se cer
  prin serviciile lor, iar regula modulelor cere același lucru. Exportul (RF20) trebuie însă să
  conțină materii, concepte, rezultate și progres de acum (testele din `tests/auth/` o verifică),
  iar serviciile modulelor `documents`, `analysis`, `content` și `mastery` nu există până la
  Segmentele 2–5. Interfețele Segmentului 1A nu au un port pentru aceste date.
- **Ce am făcut (Segmentul 1B).** `readStudyData` din `modules/auth/repository.ts` citește cele
  cinci seturi direct din tabele: numai citire, listă fixă de coloane, fiecare interogare
  filtrată după utilizatorul curent. Nu exportă textul documentelor și nici materialele generate.
- **Propunere.** Rămâne așa până la Segmentul 5. Atunci fie fiecare modul oferă o funcție
  `exportForUser(actor)` pe care `app.ts` o dă serviciului `auth` (ca la `UserFileStore`), fie se
  acceptă definitiv excepția, fiindcă exportul este prin natura lui transversal.
- **De hotărât și:** dacă exportul include răspunsurile date de student (`given_answer`); acum
  le include, ca parte din „rezultate”.

### Q46. Textul structurat: tabel nou `sentences` (al 17-lea)

- **Decizie (23.11.2026).** Confirmat: tabelul `sentences`, deci 17 tabele. ADR-0013 este „Acceptat”.
  Migrarea o face Segmentul 2B.
- **Cerință nouă a autoarei.** Textul extras se păstrează structurat (pagini, paragrafe,
  propoziții, cu poziții). Schema avea doar PASAJ.
- **Soluția (ADR-0013).** Un tabel `sentences`, cu paragraful și pagina ca numere de ordine;
  pasajul este un șir de propoziții întregi. Alternativa respinsă: o coloană JSONB pe `passages`,
  fără posibilitatea de a interoga sau referi propoziții.
- **Acum.** Designul și testele presupun tabelul; nimic din schemă nu s-a schimbat în 2A.

### Q47. Reprocesarea nu reextrage textul

- **Decizie (23.11.2026).** Confirmat, cum a fost propus.
- **Lipsă.** RF6 permite reprocesarea, dar nu spune ce se întâmplă cu pasajele, conceptele,
  materialele și progresul existente.
- **Soluția.** Fișierul nu se schimbă și extragerea este deterministă, deci textul se extrage
  o singură dată. Reprocesarea unui document cu pasaje reia doar analiza; pasajele își păstrează
  identificatorii. Ce face analiza reluată cu conceptele existente decide Segmentul 3.
- **Acum.** Așa cer testele din `backend/tests/documents/`.

### Q48. Limita de pagini: PDF la încărcare, DOCX și TXT la analiză

- **Decizie (23.11.2026).** PDF-urile se verifică **la încărcare**: se numără doar paginile, fără
  extragerea textului, cu timeout și limită de memorie. DOCX și TXT se verifică la analiză, fiindcă
  nu au pagini fixe (Q16). Verificarea de la analiză rămâne la toate formatele, ca plasă de
  siguranță. Dacă 2B găsește costul numărării la încărcare prea mare, revine la „doar la analiză”
  și notează aici motivul și măsurătorile.
- **Decizie (23.11.2026), precizare.** Se deosebesc două situații. Un PDF **corupt sau protejat cu
  parolă** se acceptă la încărcare, iar analiza decide (M06). Un PDF la care **numărarea atinge
  limita de timp sau de memorie** se refuză la încărcare ca „fișier prea complex”.
- **Codul de eroare.** `FILE_TOO_LARGE` (M05), cu `details.exceeded = "complexity"`,
  `details.reason = "timeout" | "memory"` și mesajul propriu „Fișierul este prea complex pentru a
  fi verificat. Încarcă o variantă mai simplă sau mai mică.”. Nu s-a adăugat un cod nou în catalog;
  dacă interfața are nevoie de unul distinct (`FILE_TOO_COMPLEX`), se adaugă la Segmentul 6.
- **Valorile numărării, măsurate în 2B (23.11.2026)** — `PDF_PAGE_COUNT_TIMEOUT_SECONDS` = 5 și
  `PDF_PAGE_COUNT_MEMORY_MB` = 256; vezi „Măsurători” mai jos. **Numărarea rulează într-un proces
  copil, nu într-un fir**: pe un fișier ostil, un fir care depășește limita de heap a oprit tot
  procesul aplicației (cod de ieșire 134), deci nu este o izolare sigură.
- **Măsurători (23.11.2026, macOS, Node 24, un procesor de laptop; ordine de mărime, nu garanții).**
  Fișiere: 5 documente reale (rapoarte de laborator și un dosar, 2–36 de pagini, 0,1–8,6 MB), un
  PDF criptat de macOS Quartz cu parolă de utilizator, două PDF-uri scanate (doar imagini; 28 de
  pagini/10 MB și 100 de pagini/15 MB), un PDF cu două coloane făcut de CUPS, și PDF-uri cu 100,
  101, 300 și 3000 de pagini formate din paginile unor documente reale.

  | Fișier                                        | Rezultat       | Timp (mediană) |
  | --------------------------------------------- | -------------- | -------------- |
  | rapoarte și dosar reale (2–36 pagini)         | numărate       | 0,45–0,53 s    |
  | document real de 8,6 MB                       | numărat        | 0,51 s         |
  | scanat, 28 și 100 de pagini (10 și 15 MB)     | numărate       | 0,31–0,40 s    |
  | două coloane (26 de pagini)                   | numărat        | 0,48 s         |
  | criptat de alt program                        | `unreadable`   | 0,46 s         |
  | 100, 101, 300, 3000 de pagini (până la 15 MB) | numărate       | 0,47–0,53 s    |

  Primul apel al procesului: aprox. 1,2 s (încărcarea modulului). Heap necesar: **cel mult
  16 MB** chiar și pentru 3000 de pagini sau 15 MB (la 8 MB rezultatul este `memory`); toate
  fișierele de mai sus se numără și cu o limită de 64 MB. Fișiere ostile, cu limitele implicite:
  20 MB de octeți aleatori după un antet PDF: `unreadable` în 1,3 s; un milion de obiecte fără
  tabel de referințe (34 MB): `memory` în 4,6 s (2,9 s cu 128 MB, 2,2 s cu 64 MB); un arbore de
  pagini adânc de 20 000 de niveluri sau care declară 100 de milioane de pagini: numărat în
  0,6 s; o „bombă” Flate de 300 MB într-un conținut de pagină: numărată în 0,5 s (nu se
  despachetează). 12 fișiere defecte de 4 MB trimise deodată: toate răspunse în 3,4 s, cu cel mult
  4 procese simultan; memoria procesului aplicației nu crește.
- **Concluzie.** 5 s este de peste 8 ori timpul unui fișier legitim (0,64 s cel mai lent, 1,2 s la
  prima pornire) și oprește cazurile ostile la cel mult 5 s. **256 MB rămâne valoarea implicită**
  fiindcă un test din 2A (`pdf-page-limit.test.ts`) o fixează; este de 16 ori mai mult decât
  cere un fișier legitim.
- **Decizie (26.11.2026).** 256 MB rămâne valoarea implicită, ca să nu se modifice un test din 2A.
  **64 MB refuză fișierele ostile de două ori mai repede** (2,2 s față de 4,9 s pe fișierul cu un
  milion de obiecte) și nu afectează niciun fișier măsurat (toate se numără și cu 64 MB). Se revine
  la asta la întărirea securității (Segmentul 10), când se poate schimba și testul care fixează
  256; până atunci `PDF_PAGE_COUNT_MEMORY_MB=64` în `.env` face aceeași treabă.
- **Citirea textului unui PDF la analiză, măsurată (26.11.2026).** Rulată în procesul workerului, o
  „bombă” Flate într-un conținut de pagină (50, 300 și 1500 MB despachetați) a ținut ocupată
  bucla de evenimente cât a durat citirea (9 s pentru 1500 MB), iar cronometrul de 60 s nu poate
  întrerupe cod sincron. Citirea rulează acum într-un proces copil, ca numărarea: la aceleași
  fișiere, bucla procesului părinte se oprește cel mult 30 ms, iar o oprire cerută de semnal ucide
  copilul în 3,0 s. Rapoarte reale de 28–36 de pagini se citesc în 0,3–0,5 s și au nevoie de mai
  puțin de 64 MB de heap; valoarea implicită `PDF_EXTRACT_MEMORY_MB` este 512. **Rămâne neacoperit:**
  memoria din afara heap-ului (octeții despachetați) nu este limitată de `--max-old-space-size`; un
  conținut care se despachetează în zeci de GB poate consuma memoria mașinii până la timeout
  (60 s). Plasa corectă este o limită a containerului workerului (`mem_limit` în Compose, sau
  cgroup), care ține de infrastructură și de Segmentul 2C; nu este pusă.
- **Limite ale măsurătorilor.** Numai PDF-uri făcute de macOS, CUPS și programele care au produs
  documentele reale; niciun PDF scanat real cu OCR, niciun PDF de 50 MB, nicio măsurătoare pe
  Linux/Docker. Memoria în afara heap-ului (octeții fișierului) nu este limitată de
  `--max-old-space-size`: în măsurători, procesul copil a rămas modest, dar o limită pe procesul
  întreg (de exemplu `ulimit -v`) ar fi o a doua plasă; nu s-a pus.
- **Ambiguitate.** RF3: „Formatul și dimensiunea se verifică înainte de salvare”; despre pagini nu
  spune când. Numărul de pagini se află doar citind fișierul, iar pentru DOCX și TXT doar după
  extragerea textului.
- **Acum.** Specificația din `backend/tests/documents/` (`pdf-page-limit.test.ts`,
  `processing.test.ts`) o descrie; numărătorul este un port, iar măsurarea limitelor reale este a
  lui 2B (design 2.5).

### Q49. Citirea configurărilor înainte de Segmentul 7

- **Decizie (23.11.2026).** Confirmat: 2B scrie în `modules/admin/service.ts` doar funcția de citire
  `getSettings`, fără rute noi. Restul administrării aparține Segmentului 7.
- **Dependență.** Încărcarea are nevoie de `max_file_size_mb` și `uploads_per_day` din
  CONFIGURARE, iar `getSettings` aparține modulului `admin`, care se construiește în Segmentul 7.
- **Soluția.** Citirea, cu valorile implicite pentru cheile lipsă. Validarea, modificarea și
  auditul rămân ale Segmentului 7.
- **Acum.** Testele schimbă limitele direct în tabelul `settings`.

### Q50. Interogări de citire peste tabelele altor module: un singur loc (`shared-queries`)

- **Decizie (23.11.2026).** Modulele de business nu citesc direct tabelele altor module. Există **un
  singur loc explicit** pentru interogările de citire transversale: `modules/shared-queries/`,
  exceptat în ESLint numai pentru acel folder (ADR-0014). Exportul din Segmentul 1
  (`readStudyData`, Q45) se mută acolo, iar numărătorile materiei (`concept_count`,
  `due_concept_count`) trec tot acolo.
- **Dependență.** `Subject` din contract are `concept_count` și `due_concept_count`, din
  tabelele `concepts` și `reviews`, pe care le construiesc segmentele 3 și 5.
- **Soluția.** Funcții numai de citire, fiecare cu un `UserActor` ca prim parametru, apelate prin
  `shared-queries/service.ts`. O numărătoare pe materie prin serviciile altor module ar însemna câte
  un apel pentru fiecare rând al listei, de aceea nu se face prin ele.
- **Obligația din Q45 rămâne:** Segmentul 5 poate trece exportul pe serviciile modulelor; atunci
  funcția respectivă dispare din `shared-queries`. Numărătorile pot rămâne acolo definitiv.
- **Verificarea mutării (23.11.2026).** Testele din `tests/auth/` rămân neschimbate și trebuie să treacă
  atât înainte, cât și după mutare.
- **Făcut în 2B (26.11.2026).** Modulul, excepția ESLint (numai pentru `shared-queries/**`; în rest, doar
  un `repository.ts` poate importa schema sau `drizzle-orm`) și mutarea exportului. **Rămâne:**
  `listUsers` din `auth/repository.ts` numără documentele unui utilizator cu SQL brut, deci tot o
  citire peste tabelele altui modul; se mută aici la Segmentul 7, când se construiește lista de
  conturi a administratorului.

### Q51. Conceptele rămase fără pasaje după ștergerea unui document

- **Închisă (29.11.2026) prin Q57: marcare inactivă.**
- **Decizie (23.11.2026).** Amânat către Segmentul 3. Un concept fără niciun pasaj nu respectă RB1 (o
  sursă verificabilă) și nici RF8; Segmentul 3 trebuie să **decidă între ștergerea lui și
  marcarea lui ca inactiv** (ascuns din liste, exclus din generare și din recapitulare). Segmentul
  2 nu atinge `concepts` și nu decide.
- **Lipsă.** Conceptul ține de materie (Q4), iar legătura cu documentul trece prin pasaje.
  Ștergerea unui document îi șterge pasajele și, în cascadă, legăturile și materialele; un
  concept poate rămâne fără niciun pasaj.
- **Acum.** Nu există încă nicio cale de a crea concepte, deci situația nu apare înainte de
  Segmentul 3. `documents` poate primi ulterior o funcție de curățare ca dependență.

### Q52. Analiza înainte de Segmentul 3: documentul devine „Gata” fără concepte

- **Închisă (08.12.2026), decizia C.** Zero concepte după analiză → documentul trece în „Eroare” cu codul nou
  `NO_CONCEPTS_EXTRACTED` (reprocesare posibilă). Invariant: „Gata” înseamnă cel puțin un concept. O reprocesare a
  unui document care are deja concepte nu este eroare. Au fost schimbate cu acordul autoarei testele 3A care cereau
  „Gata” la zero concepte (`analysis-service`, `analysis-port`). **De adăugat în SRS** la actualizarea ulterioară:
  mesajul nou și invariantul. Mai jos: istoricul, cu opțiunile A, B, C.

- **Decizie (23.11.2026).** Amânat către Segmentul 3, cum a fost propus.
- **Dependență.** Trecerea în „Gata” urmează extragerii conceptelor (RF7), care este a
  Segmentului 3 și a cărei metodă nu este încă hotărâtă (ADR-0012).
- **Soluția.** `documents` primește analiza ca funcție (`analyseDocument`). Până la Segmentul 3,
  funcția implicită nu face nimic: documentul devine „Gata” cu text și pasaje, fără concepte.
- **Acum.** Testele injectează o analiză falsă, ca să verifice eșecul, limita de timp și
  rezultatele tardive.

- **Întrebare redeschisă (08.12.2026), de decis: ce înseamnă „Gata” fără concepte.** Testele 3A (`analysis-service`,
  `analysis-port`) cer ca un document fără niciun concept să fie „Gata”; 3B le respectă și **nu a luat o decizie nouă**.
  Opțiuni, cu consecințe:
  - **A (acum): „Gata” cu zero concepte** și mesajul „Nu am găsit concepte” (RF8: adăugare manuală). Simplu; dar un
    document la care toate conceptele au fost respinse la verificare (modelul a răspuns, nimic nu a trecut de RB1) arată
    studentului la fel ca un text fără concepte, iar cauza reală se pierde.
  - **B (propunerea autoarei): „Eroare” cu mesaj și reprocesare când modelul a dat concepte și **niciunul** nu a rămas
    verificat; „Gata” numai când modelul a răspuns valid cu listă goală.** Distinge „nu există concepte” de „nu s-a
    putut verifica nimic”; cere un cod de eroare nou și schimbarea unui test din 3A (`a document with no concepts … ready`
    rămâne valabil doar pentru lista goală).
  - **C: „Eroare” pentru orice zero concepte.** Cel mai strict; un document de tabele sau imagini ar fi mereu „Eroare”.
  Până la decizie, 3B implementează A și contorizează `items_received` / `items_accepted`, deci cazul B se poate detecta
  din jurnal (`items_received > 0` și `items_accepted = 0`).

### Q53. Limita de 60 s pentru analiză: valoare provizorie

- **Starea reală a cerinței.** 60 s apare în Dosar, ca pragul evenimentului PE („procesare
  eșuată sau depășire de 60 s”, Tabelul 3.1) și în C-10, și în SRS, ca timp-țintă T2/RNF2: analiza
  unui document **de până la 50 de pagini** în cel mult 60 s, în fundal. Pentru 51–100 de pagini
  (limita din RF3) SRS nu garantează niciun timp: tabelul P4 spune că timpul garantat este pentru
  50. Pragul de eșec este totuși aplicat tuturor documentelor.
- **Valoare provizorie.** `DOCUMENT_PROCESSING_TIMEOUT_SECONDS = 60` este valoarea din
  specificații, dar nu este validată pentru 100 de pagini. Analiza include apelurile către model
  (Segmentul 3), limitate de cota furnizorului (ADR-0012: aprox. 15 cereri pe minut), deci un
  document mare poate depăși 60 s fără să fie defect.
- **De făcut (Segmentul 3).** Măsurarea pe un document real de 100 de pagini, cu apelurile
  reale. Dacă 60 s nu ajunge: fie se ridică valoarea (este configurabilă, 1–600 s), fie limita
  depinde de numărul de pagini; în ambele cazuri se actualizează SRS (RNF2) sau se consemnează
  abaterea.
- **Decizie (23.11.2026).** Confirmat ca **valoare configurabilă**, de validat în Segmentul 3 pe un
  document real de 100 de pagini.
- **Acum.** 60 s, configurabil. Nu schimbă nimic în 2B.

### Q54. Rularea cozii în procesul worker (Segmentul 2C)

- **Decizie (27.11.2026).** Închisă în Segmentul 2C. Valorile alese, cu sursa lor:

  | Ce | Valoare | Sursă |
  | -- | ------- | ----- |
  | Documente procesate în paralel | 1 (sarcina `process-queue` nu se suprapune cu ea însăși; PDF-urile se citesc în proces copil) | propunere, acceptată |
  | Cât de des se uită workerul la coadă | `WORKER_POLL_INTERVAL_MS`, implicit 1000 ms; **workerul refuză să pornească peste 3000** | Q13, C-02 (SRS: starea în 5 s) |
  | Limita de memorie a containerului workerului | `mem_limit: 768m` (peste cei 512 MB ai `PDF_EXTRACT_MEMORY_MB`) | propunere, acceptată |
  | Perioada de grație la oprire | `stop_grace_period` 75 s (`WORKER_STOP_GRACE_PERIOD`); **trebuie să fie > `DOCUMENT_PROCESSING_TIMEOUT_SECONDS` (60 s) + un rest (15 s)** | derivată din Q53; restul de 15 s este propunerea mea |
  | `PDF_PAGE_COUNT_MEMORY_MB` | 256, neschimbat | Q48 |
  | Limita de timp a analizei | 60 s, neschimbată | Q53 |

- **Ce s-a făcut.** `documentsWorkerTasks` este înregistrată în `backend/src/worker.ts`, cu un singur
  serviciu de documente pentru tot procesul. Fără `analyseDocument` până la Segmentul 3: documentul
  devine „Gata” cu text și pasaje, fără concepte (Q51, Q52); workerul o spune în jurnal la pornire.
  Jobul `documents-spec` a fost șters din CI.
- **Oprirea.** La SIGTERM workerul nu mai ia documente noi și lasă documentul din lucru să se
  termine; sarcina nu primește semnalul de oprire ca să-l dea analizei, fiindcă ar ucide în câteva
  secunde procesul copil care citește PDF-ul (testat: dacă semnalul s-ar da, documentul ar ajunge
  „Eroare”). Un worker ucis totuși lasă documentul „În analiză”, iar `failStuckDocuments` îl trece în
  „Eroare” cu `DOCUMENT_PROCESSING_TIMEOUT` la pornirea următoare.
- **Verificat.** Teste cu runtime-ul real al workerului (`worker-integration.test.ts`): TXT, DOCX și
  PDF din „În coadă” în „Gata” în sub 5 s; un document odată; ștergere în timpul analizei (C-08);
  timeout și rezultat tardiv (C-10); document rămas în „În analiză” la pornire; oprire cu document în
  lucru. În CI, jobul Compose verifică limitele cu `docker inspect`, rulează `make verify-worker`
  (inclusiv numărarea paginilor pe Alpine) și oprește workerul: cod de ieșire 0 în perioada de grație.
- **Node.** Imaginile Docker, CI și `.nvmrc` au același major (24); pasul din Compose numără acum
  paginile unui PDF în imaginea Alpine, ceea ce lipsea.
- **Rămâne deschis.** (1) Oprirea cu un document în lucru NU este verificată în Compose (în CI nu
  rămâne niciun document în lucru când se oprește workerul), ci doar cu runtime-ul real în teste.
  (2) Memoria din afara heap-ului este limitată doar de containerul workerului; un fișier ostil real
  nu a fost încercat pe containerul limitat. (3) Mai mulți workeri în paralel sunt permiși de
  `FOR UPDATE SKIP LOCKED`, dar nu s-a verificat în Compose.
---

### Q55. Normalizarea citatului pentru verificarea sursei (C3)

- **Decizie (28.11.2026).** Potrivire **strictă**, cu aceste transformări aplicate în același fel
  citatului și pasajului, și nimic în plus:
  1. Unicode NFC și minuscule;
  2. spații multiple și întreruperi de rând → un singur spațiu (și capetele se taie);
  3. ghilimele și liniuțe tipografice → ASCII (`“ ” „ « »` → `"`, `‘ ’` → `'`, `– — −` → `-`);
  4. ligaturi PDF (ﬁ, ﬂ, ﬀ, ﬃ, ﬄ) → literele componente;
  5. cuvinte rupte cu cratimă la capăt de rând (`-` urmat de întrerupere de rând) → cuvântul întreg;
  6. ş și ţ cu sedilă (U+015F, U+0163) → ș și ț cu virgulă (U+0219, U+021B); la fel pentru Ş, Ţ.
- **Diacriticele NU se elimină:** „tara” nu se potrivește cu „țara”. Un citat al modelului fără
  diacritice este respins; este direcția sigură pentru RB1.
- **Diferența față de Dosar.** Tabelul 4.1 spune la C3 „după normalizarea majusculelor și a
  spațiilor”. Lista de mai sus o extinde (punctele 3–6); se actualizează C3 în teză. Lista de
  diferențe este în `docs/design/llm.md`.
- **Deschis.** Potrivirea aproximativă (distanță de editare) nu se folosește. Dacă în evaluare
  rata de respingere a citatelor corecte se dovedește mare, se reia aici.

### Q56. Plafonul de așteptare în limitatorul de rată și cronometrul de 60 s

- **Decizie (28.11.2026), Q53 confirmat.** Cele 60 s ale analizei (`DOCUMENT_PROCESSING_TIMEOUT_SECONDS`)
  numără doar lucrul efectiv: extragerea textului și apelurile către model. Timpul petrecut în
  așteptarea unui loc în limitatorul de rată NU intră în cele 60 s, dar are plafon propriu,
  configurabil; depășirea lui dă `LLM_QUOTA_EXHAUSTED`.
- **Valoarea implicită propusă:** `LLM_RATE_WAIT_MAX_SECONDS = 300` (5 minute), în intervalul 10–1800.
  Justificare: la ~15 cereri pe minut (ADR-0012) și 5–6 apeluri pe document, un document așteaptă în
  mod normal sub un minut; 300 s acoperă câteva documente puse în coadă în același timp, fără ca
  un document să stea ore „În analiză”. Peste plafon, studentul vede un mesaj clar și poate
  relua mai târziu sau folosi rezerva clasică.
- **Consecință pentru 2C.** `failStuckDocuments` consideră „blocat” un document peste
  `DOCUMENT_PROCESSING_TIMEOUT_SECONDS` de la revendicare. Cu așteptări de până la 300 s, 3B trebuie
  să facă una din două: măsoară limita pe timpul de lucru (propus: documentul păstrează momentul
  revendicării și ceasul „de lucru” este ținut de analiză), sau ridică pragul `failStuckDocuments` la
  60 s + plafonul de așteptare. Alegerea este descrisă în `llm.md`, secțiunea 1.

### Q57. Conceptul rămas fără pasaje: inactiv sau șters (continuă Q51)

- **Decizie (29.11.2026), confirmată de autoare.** **Marcare inactivă**, nu ștergere: coloană
  `concepts.active boolean not null default true` (Segmentul 3B, migrare cu inversă). Un concept inactiv este
  ascuns din liste și exclus din generare și recapitulare; redevine activ dacă o analiză ulterioară îi leagă un pasaj. Nu apare în coada de azi, în radar și în teste.
- **Motiv.** Ștergerea ar distruge `concept_progress` și `reviews` pentru un document pe care studentul îl poate
  reîncărca. **Contra:** concepte inactive care se acumulează; se pot curăța la ștergerea materiei.
- **Acum.** Testele 3A nu depind de decizie; descrierea este în `docs/design/llm.md`, secțiunea 1.

### Q58. Rezumatul la cerere și cheia de cache cu versiunea promptului

- **Decizie (29.11.2026), aprobată de autoare.** (1) Rezumatul se generează la prima cerere, nu la încărcare (SRS
  3.1.3 spune la încărcare; ADR-0012 spune „nimic nu se generează la încărcare”). (2) Cache-ul este verificarea C4
  (concept + tip); pentru invalidarea la schimbarea promptului, `materials` primește `prompt_version` (Segmentul 4).
- **Acum.** `PROMPT_VERSION` este o constantă în `analysis`; `llm_calls.prompt_version` o păstrează (3B).

### Q59. Rezerva clasică prin `POST /documents/{id}/reprocess`, cu câmpul `method`

- **Implementat în 3B (08.12.2026).** Corpul opțional `{ method }`, coloana `documents.analysis_method` (migrarea 0003),
  citirea în worker, `openapi.json` regenerat. Detalii în `llm.md` §8.

- **Decizie (29.11.2026).** Fără rută nouă. `reprocess` primește în corp un câmp opțional `method`: `llm` (implicit)
  sau `classic`. Cu `classic`, documentul intră în coadă și worker-ul apelează `analyseDocumentClassic`.
- **Pentru 3B.** Schimbarea de contract (schema Zod, `make openapi`, mențiune în commit) și purtarea metodei până
  la worker (coloană sau câmp pe document) se fac în 3B; descrierea este în `docs/design/llm.md`, secțiunea 8.
- **Risc deschis pentru 3B (Q56).** Plafonul de așteptare (300 s) depășește `stop_grace_period` (75 s): la SIGTERM,
  așteptarea se întrerupe, iar documentul revine „În coadă” printr-o tranziție nouă în `state-machine.ts`
  (și în trigger). Detalii în `llm.md`, secțiunea 14.

### Q60. Teste cu timeout real care pică sub încărcare (2B, 2C)

- **Stare (28.12.2026): nereprodusă (peste 15 rulări), în monitorizare.** Fără alte experimente; la o reapariție se notează
  datele de mai jos.

- **Constatare (01–04.12.2026), cauză neconfirmată.** Testele cu timeout real (`pdf-page-counter` 10 s,
  `DOCUMENT_PROCESSING_TIMEOUT`, worker mort) pică sub încărcare. Rulând suita completă (992 de teste, 43 de fișiere),
  fără alte rulări în paralel, a picat câte o rulare din trei pe fiecare dintre cele două commit-uri măsurate
  (1 din 3 pe `5e71ffa`, 1 din 3 pe `afc8486`), cu teste diferite de fiecare dată:
  - `tests/documents/pdf-page-counter.test.ts` › „answers "unreadable" for a corrupt PDF, not an error”;
  - `tests/documents/worker-integration.test.ts` › „becomes "error" with DOCUMENT_PROCESSING_TIMEOUT, and a result that arrives later changes nothing”
    și „a document left in "processing" by a worker that died is failed when a worker starts”;
  - `tests/documents/processing.test.ts` › „a corrupt file is TEXT_NOT_EXTRACTABLE”, cu `FILE_TOO_LARGE`
    („prea complex pentru a fi verificat”, `reason: timeout`).
- **Ce se știe.** Rulate singure, aceste fișiere trec. Rulările care au picat au durat 286–338 s, față de ~75 s în mod normal;
  în una, `worker-integration` a durat 216 s în loc de 6 s (nu se știe de ce). Pe `segment-3a-gata` nu a picat nimic în 3 rulări, dar încărcarea
  mașinii nu fusese măsurată. Nu s-a dovedit că vreo modificare din 3B este cauza.
- **De făcut.** Un segment separat: fie timpi mai largi sau măsurați pe ceasul procesului, fie ceas controlat în aceste teste.
  Nu se modifică în 3B.
- **Comparația alternată (04.12.2026), mașină liberată de Figma și Adobe, `caffeinate -i`, load(1m) < 3 la pornire.**
  Suita completă, `segment-3a-gata` și `afc8486` pe rând, de 3 ori fiecare: 6 din 6 verzi (992/992, 73–77 s).
  Sub încărcare artificială (8 × `yes`) pe `segment-3a-gata`: verde, 95 s. Fișierele `pdf-page-counter`,
  `worker-integration` și `processing`, de 10 ori fiecare, la load < 3: 10/10 pe ambele commit-uri, toate trei fișierele.
  **Concluzie provizorie:** nu s-a reprodus nici pe ramura 3B, nici pe 3a; eșecurile din 01.12 au coincis cu blocaje ale
  mașinii (rulări de 286–1147 s), nu cu o modificare de cod. Cauza rămâne neconfirmată; un 8 × `yes` nu a reprodus-o,
  deci simpla lipsă de CPU nu a reprodus-o. Cauza rămâne nereprodusă; nicio cauză probabilă nu este dovedită.
- **Suita completă pe `41917c1` (04.12.2026):** `make test` 992/992 în 76 s, load 1,29 la start și 7,19 la final, fără eșec
  de timp (încărcarea de la final include suita în sine și procese de sistem).
- **Reapariție (08.12.2026), `make test` pe commit-ul cu evenimentul IR:** `tests/documents/pdf-page-limit.test.ts` ›
  „a password-protected PDF: accepted at upload, TEXT_NOT_EXTRACTABLE at analysis” a primit 413 în loc de 201 (contorul
  de pagini PDF, timeout), o singură dată din două rulări; pe aceeași mașină, imediat după, trecea. Date la reapariție:
  `uptime` load 6,04 / 4,57 / 4,50; `memory_pressure`: 41 % memorie liberă; `vm_stat`: pagini libere 5734 (pagini de
  16 KB, adică ~90 MB), 2 443 826 pageouts; `top -l 1 -o cpu -n 5`: primele procese erau Chrome Helper, ShipIt și
  duetexpertd, toate sub 1 % CPU în acel moment (măsurat după terminarea suitei). PhysMem: 7,3 GB folosiți, 274 MB
  neutilizați, 2,9 GB comprimați. **Nu s-a dovedit nicio cauză**; memoria aproape epuizată a mașinii este de notat ca
  observație, nu ca explicație. Două procese worker rămase în urmă de la testele mele de pornire (le-am oprit) au
  furat documente în rularea imediat anterioară; testul pornește acum `node` direct, nu învelișul `tsx`.
- **Verificare ieftină a ipotezei „presiune de memorie” (08.12.2026) — rămâne observație, nu cauză.** Șase rulări complete
  alternate (`make test`, 1005 de teste), fără modificări de teste, după închiderea Figma: 3 implicite și 3 cu
  `--maxWorkers=2` (cu `fileParallelism: false` suita rulează oricum un fișier odată, deci diferența așteptată e mică).
  **Toate 6 trecute (1005/1005)**, durate 77–100 s: implicit 100, 84, 81 s; `--maxWorkers=2` 90, 77, 84 s. Memoria nu a ajuns
  la ≥ 3 GB liberi: măsurat ca pagini libere + inactive + speculative, 1,4–1,7 GB (32–40 % „free percentage” după
  `memory_pressure`; imediat după închiderea Figma s-a văzut 2,6 GB și 57 %); pentru mai mult ar fi trebuit închise
  aplicații ale autoarei (Chrome, Word, VS Code), ceea ce nu s-a făcut. Load la start 4,6–8,9. Suma memoriei rezidente a
  tuturor proceselor în timpul rulărilor: 4,9–5,2 GB din 8,6 GB. Cele mai mari procese (instantaneu după rulări; eșantionarea
  din timpul rulărilor a avut o greșeală de script și nu a produs date): Figma Helper (Renderer) 414 MB, claude 266 MB,
  Code Helper (Renderer) 246 MB, Microsoft Word 146 MB, Figma 131 MB. Concluzie: la această memorie și cu aceste încărcări
  nu a picat nimic; ipoteza nu se confirmă și nu se infirmă (eșecurile din 01 și 08.12 au apărut cu 41 % memorie liberă și
  load 6, iar aici 32–40 % liberă și load 4,6–8,9 nu au picat).
- **Testele cu ceas adăugate în 3B:** `tests/llm/interruption.test.ts`, testul cu procesul real de worker și SIGTERM
  (așteaptă fiecare condiție prin polling cu termen-limită, fără sleep fix; pornirea procesului durează câteva secunde),
  și `tests/llm/startup-limits.test.ts` (pornește procesele reale; termen 30 s). Dacă apar pe lista de instabile, se
  tratează ca cele de mai sus.
- **La o reapariție** se notează imediat `uptime`, `memory_pressure`, `vm_stat` și `top -l 1 -o cpu -n 5`.

### Q61. Întrebare pentru client: reîncercările consumă din cota utilizatorului?

- **Starea (08.12.2026).** Q44 numără **apeluri**. Implementarea numără orice rând din `llm_calls`, deci reîncercările
  eșuate (C-14: răspuns invalid, timeout, eroare; și cele după 429) scad atât din cota **utilizatorului** (60 pe zi), cât
  și din bugetul **proiectului** (80 % din RPD). Furnizorul le numără oricum pe proiect.
- **Întrebarea.** Reîncercările eșuate trebuie să scadă din cota utilizatorului sau doar din cea a proiectului?
- **Consecința variantei actuale.** O pană a furnizorului (5xx, timeout, 429 repetate) poate consuma cele 60 de apeluri
  ale unui student într-o zi fără ca el să fi primit nimic: 3 încercări per cerere logică înseamnă 20 de cereri
  eșuate. Varianta „doar proiect” ar proteja studentul, dar o pană lungă ar goli bugetul proiectului pentru toți.
- **Acum.** Comportamentul nu s-a schimbat (decizia Q44). Dacă se alege „doar proiect”, se schimbă numai `reserveCall`
  (contorul utilizatorului numără doar rândurile cu `attempt = 1`, nu și reîncercările) și un test nou.

### Q62. Rutele de gestiune a conceptelor rămân pentru Segmentul 3C

- **Decizie (autoarea, în timpul 3B).** Rutele `/concepts` (RF8) nu se implementează în 3B; le face un segment separat, **3C**, imediat
  după 3B. Criteriul „fără 501” al lui 3B se aplică doar rutelor pe care 3B le atinge: `POST /documents/{id}/reprocess` (cu `method`).
- **Rutele rămase (6), toate încă `501`, în `backend/src/modules/analysis/router.ts`:**
  1. `GET /concepts`: listare pe materie sau pe document;
  2. `POST /concepts`: adăugare manuală;
  3. `GET /concepts/{id}`: citire, cu pasajele sursă verificate;
  4. `PATCH /concepts/{id}`: redenumire și editarea definiției;
  5. `DELETE /concepts/{id}`: ștergere cu materialele și progresul;
  6. `POST /concepts/{id}/merge`: îmbinare (C-22: numai concepte din același document).
- **De decis în 3C:** (a) un concept adăugat manual, are nevoie de cel puțin un pasaj ales de student? Acum sarcina de fundal care
  inactivează conceptele fără pasaje (Q57) **lasă în pace** conceptele cu `origin = 'manual'`; (b) listele, coada de azi, radarul și
  testele trebuie să excludă conceptele inactive (`concepts.active`); contoarele materiei o fac deja; (c) `describeOwnership` va cere
  ca rutele să răspundă 404 pentru conceptul altui student.

## Confirmate (istoric)

### Q34. Parola și limita de 72 de octeți a bcrypt

- RNF6 impune bcrypt, care ignoră tot ce depășește 72 de octeți. RF1 permite 64 de caractere, iar
  64 de litere cu diacritice înseamnă până la 128 de octeți: două parole diferite ar deveni egale.
- **Decizie (16.11.2026).** O parolă de peste 72 de octeți în UTF-8 este respinsă cu
  `PASSWORD_TOO_LONG` (variantă a mesajului M01), cu un mesaj care spune limita explicit.

### Q35. Blocarea după 5 încercări dezvăluie că e-mailul există

- După a 5-a încercare greșită, un cont existent răspunde `429 ACCOUNT_TEMPORARILY_LOCKED`, iar
  o adresă fără cont răspunde în continuare `401`. Diferența arată că adresa are cont.
- **Decizie (16.11.2026).** Excepție acceptată de la anti-enumerare, fiindcă RF2, M03 și C-12 cer
  explicit blocarea și afișarea timpului rămas. Este atenuată de limita per IP (Q33). A doua
  excepție cerută de SRS este M02 la înregistrare.

### Q4. CONCEPT ține de materie (SRS) sau de document (Dosar)

- SRS: CONCEPT are `materie`. Dosar: CONCEPT are `document_id` (N:1), iar C-22 permite unirea
  doar în același document. RF7 limitează la 100 de concepte „pentru un document”.
- **Decizie (12.11.2026).** Rămâne `concepts.subject_id`; documentul se deduce prin
  `concept_passages → passages.document_id`. Fără coloană nouă.
- **Consecință de reținut.** Schema permite, tehnic, un concept cu pasaje din două documente.
  Serviciul din Segmentul 3 trebuie să o împiedice (la creare, la unire) și să aibă test.
  API-ul expune `Concept.document_id` ca valoare derivată.

### Q19. Auditul în jurnalul structurat, fără tabel

- SRS 2.4 și 3.5.1 cer consemnarea ștergerii conturilor și a modificărilor de configurare „cu
  data, autorul și rezultatul”; SRS 3.6.3 cere jurnale pentru autentificări eșuate și acțiuni ale
  administratorului. Nicio entitate nu le poate reține.
- **Decizie (12.11.2026).** Evenimente în jurnalul structurat, prin `auditLog()`
  (`backend/src/core/logger.ts`), fără tabel nou. `preferences.last_reminder_sent_on` și
  `concept_progress.celebrated` acoperă celelalte două lipsuri.
- **De reținut.** Păstrarea jurnalului depinde de locul în care rulează aplicația; nu există
  interfață de consultare.

### Q27. Cele 15 entități din enunț și cele 16 tabele

- **Decizie (12.11.2026).** Baza este SRS (15 entități) + TOKEN_RESETARE = 16 tabele. ERD-ul din
  Dosar are tot 15, pentru că unește PROGRES_CONCEPT și RECAPITULARE în STĂPÂNIRE.
  Corespondența este în DATA_MODEL.md, secțiunea 3.

### Q28. Tipurile de material: patru (RF10) sau cinci (Tabelul 3.21)

- **Decizie (12.11.2026).** Cinci valori: `summary`, `flashcard`, `multiple_choice`, `open`,
  `true_false`. „Răspuns scurt” (RF11) = `open`. Studentul poate cere patru tipuri (RF10);
  `true_false` apare doar în teste.

### Q29. `tests.subject_id`

- **Decizie (12.11.2026).** Coloană adăugată, ca ștergerea materiei să șteargă testele (RF3).

### Q30. Stack: Node.js, nu Python

- **Decizie (12.11.2026).** Node.js + TypeScript, conform SRS 2.4. Fastify, Drizzle, Zod, Vitest
  (ADR-0001, ADR-0002). Nu există abatere de la SRS.

### Q31. PPTX

- **Decizie (12.11.2026).** În afara contractului: SRS acceptă doar PDF, DOCX, TXT. Extractorul
  PPTX rămâne în `legacy/express/` și nu se portează.
