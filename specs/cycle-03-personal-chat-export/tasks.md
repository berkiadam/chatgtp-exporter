# Cycle 03: Csevegéslista lekérése és személyes chatek mentése Markdown formátumban — Tasks

**Státusz:** `Implementálásra kész [review-loop]`

## Prerequisite dokumentumok

_Az implementáló agent ezeket olvassa be a végrehajtás előtt._

- `plan.md`
- `code-review.md`

> `[RED]` = teszt írása (bukni fog) · `[GREEN]` = implementáció (teszt zöldítése) · `[CHECK]` = ellenőrzés futtatása

## Unit tesztek előkészítése és RED fázis

- [x] T001 [RED]   Hozd létre a markdown konverter unit tesztjeit — `../../test/unit/markdown-converter.test.ts` ⟂ T002
- [x] T002 [RED]   Hozd létre a fájlkezelő unit tesztjeit — `../../test/unit/file-manager.test.ts` ⟂ T001
- [x] T003 [CHECK] Futtasd: `npx vitest run test/unit/markdown-converter.test.ts test/unit/file-manager.test.ts`

## Segédmodulok implementálása (GREEN fázis)

- [x] T004 [GREEN] Implementáld a `convertToMarkdown` és `sanitizeFilename` funkciókat — `../../src/markdown-converter.ts` ⟂ T005
- [x] T005 [GREEN] Implementáld a `backupExistingChats` és `saveMarkdownChat` funkciókat — `../../src/file-manager.ts` ⟂ T004
- [x] T006 [CHECK] Futtasd: `npx vitest run test/unit/markdown-converter.test.ts test/unit/file-manager.test.ts`

## API kliens bővítése és Koordinátor implementálása

- [x] T007         Implementáld a `fetchConversationsPage` API kliens függvényt — `../../src/api-client.ts`
- [x] T008         Implementáld a csevegés mentést koordináló `exportPersonalChats` funkciót — `../../src/backup.ts`
- [x] T009 [CHECK] Futtasd: `npm run typecheck`

## Integrációs és E2E tesztek megírása

- [x] T010         Hozd létre a mentési folyamat integrációs tesztjeit — `../../test/integration/backup.test.ts` ⟂ T011
- [x] T011         Hozd létre az exportálási folyamat CLI E2E tesztjét — `../../test/e2e/personal-chat-export.test.ts` ⟂ T010
- [x] T012 [CHECK] Futtasd: `npx vitest run test/integration/backup.test.ts test/e2e/personal-chat-export.test.ts`

## CLI integráció

- [x] T013         Integráld az exportálási folyamatot a CLI belépési pontjába — `../../src/index.ts`
- [x] T014 [CHECK] Futtasd: `npx vitest run test/e2e/personal-chat-export.test.ts`

## Regressziós tesztek felülvizsgálata

- [x] TREG1        Ellenőrizd / frissítsd: `../../test/unit/config.test.ts` — érintett, mert az alapkonfiguráció betöltését ellenőrzi a plan szerint.
- [x] TREG2        Ellenőrizd / frissítsd: `../../test/integration/api-client.test.ts` — érintett, mert az egyedi csevegéslekérés API hívásának helyes működését ellenőrzi a plan szerint.
- [x] TREG3        Ellenőrizd / frissítsd: `../../test/e2e/auth-session.test.ts` — érintett, mert a hitelesítési állapot betöltését és az interaktív bejelentkezés ágait ellenőrzi a plan szerint.

## Dokumentáció

- [x] TLAST1       Frissítsd a projekt README fájlját az export parancs bemutatásával — `../../README.md` ⟂ TLAST2
- [x] TLAST2       Frissítsd a technikai specifikációt az új modulok leírásával — `../../LLD.md` ⟂ TLAST1

## Review javítások

- [x] R001 [GREEN] Javítsd a markdown elválasztó `---` jelek beszúrását a csevegés üzenetei közé a spec.md mintájának megfelelően — `../../src/markdown-converter.ts:829`
- [x] R002 [GREEN] Távolítsd el a tervezetlen `formatColonContainers` függvényt és a hozzá kapcsolódó parser logikát (scope creep) — `../../src/markdown-converter.ts:854`
- [x] R003 [GREEN] Távolítsd el a tervezetlen `TC-03-13` unit tesztet — `../../test/unit/markdown-converter.test.ts:1763`
- [x] R004 [CHECK] Futtasd a teljes tesztcsomagot az ellenőrzéshez
- [x] R005 [GREEN] Távolítsd el a `tool` szerepű (generált kép) üzenetek exportálását és a hozzá tartozó `"ChatGPT"` címkézést, mert a spec.md kizárólag `user`/`assistant` szerepű üzeneteket enged — `../../src/markdown-converter.ts:44-53,98`
- [x] R006 [GREEN] Távolítsd el a `metadata.attachments` mezőből generált `file-service://<id>` csatolmány-placeholder logikát (tervezetlen adatforrás/formátum, scope creep) — `../../src/markdown-converter.ts:100-107,134`
- [x] R007 [GREEN] Távolítsd el a nyitott kódblokkok automatikus lezárását, mert módosítja az eredeti üzenettartalmat a spec.md "tartalmilag változatlan marad" követelményével szemben — `../../src/markdown-converter.ts:127-132`
- [x] R008 [GREEN] Távolítsd el a fenti három tervezetlen funkcióhoz tartozó unit teszteket (`TC-03-14`, `TC-03-15`, `TC-03-16`) — `../../test/unit/markdown-converter.test.ts:224,251,292`
- [x] R009 [CHECK] Futtasd a teljes tesztcsomagot az ellenőrzéshez
- [x] R010 [GREEN] Távolítsd el a `TC-03-07` teszt előtt maradt nyers, "gondolkodás közbeni" AI-kommentet (kb. 50 sor), legfeljebb egy tömör 1-2 soros komment maradhat a lowercase+ékezet-eltávolítás viselkedéséről — `../../test/unit/file-manager.test.ts:18-67`
- [x] R011 [CHECK] Futtasd a teljes tesztcsomagot az ellenőrzéshez
- [ ] R012 [GREEN] Vizsgáld meg a `sanitizeFilename` `!` karakter tisztítását: a spec.md 148. sora csak 8 karaktert sorol fel, DE a már jóváhagyott `TC-03-04` teszt (`"*?!"` → `"untitled"`) megköveteli a `!` eltávolítását is — ez spec.md dokumentációs hiányosság, NEM kód-hiba. Ha a javítás csak a spec.md bővítésével (vagy a TC-03-04 teszt/DoD módosításával) lenne elvégezhető, NE nyúlj a kódhoz vagy a teszthez — jelezd ESZKALÁCIÓ-ként — `../../src/markdown-converter.ts:8` — **ESZKALÁLVA** (lásd Review History / összefoglaló)
- [x] R013 [GREEN] Vizsgáld meg a `hide_snorlax=true` API paramétert és a `conversation_template_id` alapú kliensoldali projekt-szűrést: dokumentálatlan és teszteletlen, de a szűrés eltávolítása valószínűleg spec-sértést okozna (projekt-csevegések bekerülnének a személyes exportba, ami a spec.md szerint tilos ebben a ciklusban). Ha a viselkedés indokolt, NE távolítsd el — helyette (a) dokumentáld a plan.md-ben/LLD.md-ben, és (b) adj hozzá unit/integrációs tesztet, ami igazolja a projekt-csevegések kizárását. Ha bizonytalan vagy a döntés tervezési kérdés, jelezd ESZKALÁCIÓ-ként — `../../src/api-client.ts:113`, `../../src/backup.ts:52` — Dokumentálva: `plan.md` 4. szakasz („Projekt-csevegések kiszűrése (védelmi réteg)"); tesztelve: `test/integration/backup.test.ts` TC-03-12b
- [x] R014 [CHECK] Futtasd a teljes tesztcsomagot az ellenőrzéshez — `npx vitest run` (8 fájl, 26 teszt, mind PASS) + `npm run typecheck` (hibátlan)
