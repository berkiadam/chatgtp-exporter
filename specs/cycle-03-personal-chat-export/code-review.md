# Cycle 03: Csevegéslista lekérése és személyes chatek mentése Markdown formátumban — Code review

## Összefoglaló

A korábbi 3 review-kör mind a 7 Must Fix-e igazoltan javítva, a teljes releváns tesztkészlet (markdown-converter, file-manager, backup integrációs, api-client integrációs, personal-chat-export E2E, auth-session E2E) és a `npm run typecheck` is hibátlanul lefut, korábbi stray/scope-creep tartalom nem maradt vissza. Ebben a negyedik, elfogulatlan átvizsgálásban ugyanakkor két ÚJ, korábban nem jelentett spec/plan-eltérést találtam: a `sanitizeFilename` a spec.md-ben rögzítettnél egy karakterrel több tiltott karaktert kezel, valamint egy dokumentálatlan, tesztekkel nem fedett projekt/sablon-szűrési mechanizmus került be a listalekérdezésbe és a koordinátorba. Ezek a projektben eddig következetesen alkalmazott szigorú spec-hűségi mérce (lásd a korábbi körökben eltávolított, hasonlóan "tervezetlen mechanizmus" jellegű funkciókat) alapján blokkolják a merge-et, amíg nincsenek a specifikációval szinkronban vagy eltávolítva.

## Kritikus javítandók (Must Fix)

- [ ] src/markdown-converter.ts:8 — A `sanitizeFilename` a spec.md-ben (148. sor) taxatíve felsorolt 8 tiltott karakteren (`\ / : * ? " < > |`) felül a `!` karaktert is eltávolítja (`/[\\/:*?"<>|!]/g`). Konkrét hibaszcenárió: egy `"Wow!"` című csevegés a spec szerint `"Wow!"` fájlnevet kapna, a jelenlegi kód viszont `"Wow"`-ra tisztítja — ez ellenőrizhető, tesztelt eltérés a dokumentált szabálytól. A hozzá tartozó teszt (`test/unit/markdown-converter.test.ts` TC-03-04, `"*?!"` → `"untitled"`) és az LLD.md (129. sor: „...`\ / : * ? " < > | !`") is a kód mögé lett igazítva a spec helyett, ahelyett hogy a spec.md-t hivatalosan bővítették volna vagy a kódot/tesztet a dokumentált 8 karakterre korlátozták volna.
- [ ] src/api-client.ts:113 és src/backup.ts:52 — A `fetchConversationsPage` a plan.md 1. szakaszában (26-32. sor) rögzített query paraméterlistán (`offset`, `limit`, `order=updated`, `is_archived=false`, `is_starred=false`) felül egy dokumentálatlan `hide_snorlax=true` paramétert küld, a `backup.ts` pedig emellett kliensoldalon kiszűri a `conversation_template_id` mezőben `g-p-` prefixet tartalmazó elemeket. Ez utóbbi mező sem a spec.md dokumentált lista-item sémájában (spec.md 58-64. sor), sem a rögzített referencia hálózati forgalomban (`docs/chatgpt.com.har`) nem fordul elő (`grep -rn "conversation_template_id" docs/chatgpt.com.har` nulla találat) — tehát nem igazolt, spekulatív, tervezetlen mechanizmus, ugyanabba a kategóriába tartozik, mint a korábbi körben (R006) emiatt eltávolított `metadata.attachments`-alapú placeholder logika. Egyetlen teszt sem fedi (`grep -rn "hide_snorlax\|conversation_template_id" test/` nulla találat). Emellett látens kockázatot is hordoz: a lapozás leállítási feltétele (`backup.ts` ~119. sor) a kliensoldalon szűrt `listed` számlálót hasonlítja a szerver `total` mezőjéhez — ha a szűrő valaha ténylegesen kiszűr egy elemet, `listed` sosem érné el a `total`-t, és a lapozás csak az `items.length < limit` másodlagos feltételre hagyatkozva állna le.

## Javasolt fejlesztések (Suggestions)

- src/backup.ts:82 — Az `item.workspace_id` átadása a `fetchConversation`-nek szintén nem igazolt: a spec.md dokumentált lista-item sémája nem tartalmaz `workspace_id` mezőt, és a HAR referenciaforgalomban sincs ilyen kulcs, így a paraméter gyakorlatban valószínűleg mindig `undefined` (ártalmatlanul visszaesik a globális `accountId`-ra). Érdemes valós adaton igazolni, vagy — ha nem igazolható — eltávolítani.
- src/index.ts:56-73 — A nem-auth hibaágon a `browser.close()` explicit hívása után a `finally` blokk ismét meghívja a `browser.close()`-t (elnyelt hibával). Működésre nincs hatással, de felesleges duplikáció; elegendő lenne csak a `finally`-ben egyszer lezárni.
- src/backup.ts és src/file-manager.ts — A helyi időbélyeg-formázás logikája (`YYYY-MM-DD HH:mm`, illetve `YYYY-MM-DD_HH-mm-ss`) két helyen, egymástól függetlenül van megírva; egy közös segédfüggvénybe kiemelve csökkenthető lenne a duplikáció.
- src/markdown-converter.ts:44-53 — A modell-fallback keresés (ha a `default_model_slug` hiányzik) az aktív ág összes asszisztensi üzenetén visszafelé keres `model_slug`-ot tartalmazó csomópontot, míg a spec.md szövege szerint kifejezetten "az aktív ág legutolsó asszisztensi üzenetéből" kellene azt kinyerni. Ha a lánc utolsó asszisztensi üzenete nem tartalmaz `model_slug`-ot, de egy korábbi igen, a jelenlegi kód a korábbi üzenet modelljét adja vissza `"unknown"` helyett. Ritka, tesztekkel nem fedett él-eset.
- src/backup.ts, src/index.ts — Az `err: any` típusok helyett érdemes `unknown`-t használni `instanceof Error` típusőrzéssel, konzisztensen a `loadConfig` és a `main` catch-ágában már alkalmazott mintával.

# Review History
- **Run 1 (2026-07-24 17:01) - FAIL**
  - **Failed Item:** src/markdown-converter.ts:829
  - **Consecutive Failures for this item:** 1
  - **Failed Item:** src/markdown-converter.ts:854
  - **Consecutive Failures for this item:** 1
  - **Failed Item:** test/unit/markdown-converter.test.ts:1763
  - **Consecutive Failures for this item:** 1
- **Run 2 (2026-07-24 17:44) - PASS**
- **Run 3 (2026-07-24 17:51) - FAIL**
  - **Failed Item:** src/markdown-converter.ts:44-53,98
  - **Consecutive Failures for this item:** 1
  - **Details:** 2. review kör: tool-role kép-üzenetek exportja, metadata.attachments scope creep, kódblokk auto-lezárás tartalom-módosítás
  - **Failed Item:** src/markdown-converter.ts:100-107,134
  - **Consecutive Failures for this item:** 1
  - **Details:** 2. review kör: tool-role kép-üzenetek exportja, metadata.attachments scope creep, kódblokk auto-lezárás tartalom-módosítás
  - **Failed Item:** src/markdown-converter.ts:127-132
  - **Consecutive Failures for this item:** 1
  - **Details:** 2. review kör: tool-role kép-üzenetek exportja, metadata.attachments scope creep, kódblokk auto-lezárás tartalom-módosítás
- **Run 4 (2026-07-24 17:58) - PASS**
- **Run 5 (2026-07-24 18:04) - FAIL**
  - **Failed Item:** test/unit/file-manager.test.ts:18-67
  - **Consecutive Failures for this item:** 1
  - **Details:** 3. review kör: stray AI chain-of-thought komment maradt a TC-03-07 teszt előtt
- **Run 6 (2026-07-24 18:09) - PASS**
- **Run 7 (2026-07-24 18:22) - FAIL**
  - **Failed Item:** src/markdown-converter.ts:8
  - **Consecutive Failures for this item:** 1
  - **Details:** 4. review kör: sanitizeFilename ! karakter vs spec.md tiltott-lista ellentmond a jóváhagyott TC-03-04 tesztnek; hide_snorlax/conversation_template_id szűrés dokumentálatlan és teszteletlen
  - **Failed Item:** src/api-client.ts:113 + src/backup.ts:52
  - **Consecutive Failures for this item:** 1
  - **Details:** 4. review kör: sanitizeFilename ! karakter vs spec.md tiltott-lista ellentmond a jóváhagyott TC-03-04 tesztnek; hide_snorlax/conversation_template_id szűrés dokumentálatlan és teszteletlen
- **Run 8 (2026-07-24 18:33) - FAIL**
  - **Failed Item:** src/markdown-converter.ts:8 (R012 - spec.md/TC-03-04 ellentmondás, ESZKALÁCIÓ)
  - **Consecutive Failures for this item:** 1
