# Cycle 03: Csevegéslista lekérése és személyes chatek mentése Markdown formátumban — Tasks

**Státusz:** `Implementálásra kész`

## Prerequisite dokumentumok

_Az implementáló agent ezeket olvassa be a végrehajtás előtt._

- `plan.md`

> `[RED]` = teszt írása (bukni fog) · `[GREEN]` = implementáció (teszt zöldítése) · `[CHECK]` = ellenőrzés futtatása

## Unit tesztek előkészítése és RED fázis

- [ ] T001 [RED]   Hozd létre a markdown konverter unit tesztjeit — `../../test/unit/markdown-converter.test.ts` ⟂ T002
- [ ] T002 [RED]   Hozd létre a fájlkezelő unit tesztjeit — `../../test/unit/file-manager.test.ts` ⟂ T001
- [ ] T003 [CHECK] Futtasd: `npx vitest run test/unit/markdown-converter.test.ts test/unit/file-manager.test.ts`

## Segédmodulok implementálása (GREEN fázis)

- [ ] T004 [GREEN] Implementáld a `convertToMarkdown` és `sanitizeFilename` funkciókat — `../../src/markdown-converter.ts` ⟂ T005
- [ ] T005 [GREEN] Implementáld a `backupExistingChats` és `saveMarkdownChat` funkciókat — `../../src/file-manager.ts` ⟂ T004
- [ ] T006 [CHECK] Futtasd: `npx vitest run test/unit/markdown-converter.test.ts test/unit/file-manager.test.ts`

## API kliens bővítése és Koordinátor implementálása

- [ ] T007         Implementáld a `fetchConversationsPage` API kliens függvényt — `../../src/api-client.ts`
- [ ] T008         Implementáld a csevegés mentést koordináló `exportPersonalChats` funkciót — `../../src/backup.ts`
- [ ] T009 [CHECK] Futtasd: `npm run typecheck`

## Integrációs és E2E tesztek megírása

- [ ] T010         Hozd létre a mentési folyamat integrációs tesztjeit — `../../test/integration/backup.test.ts` ⟂ T011
- [ ] T011         Hozd létre az exportálási folyamat CLI E2E tesztjét — `../../test/e2e/personal-chat-export.test.ts` ⟂ T010
- [ ] T012 [CHECK] Futtasd: `npx vitest run test/integration/backup.test.ts test/e2e/personal-chat-export.test.ts`

## CLI integráció

- [ ] T013         Integráld az exportálási folyamatot a CLI belépési pontjába — `../../src/index.ts`
- [ ] T014 [CHECK] Futtasd: `npx vitest run test/e2e/personal-chat-export.test.ts`

## Regressziós tesztek felülvizsgálata

- [ ] TREG1        Ellenőrizd / frissítsd: `../../test/unit/config.test.ts` — érintett, mert az alapkonfiguráció betöltését ellenőrzi a plan szerint.
- [ ] TREG2        Ellenőrizd / frissítsd: `../../test/integration/api-client.test.ts` — érintett, mert az egyedi csevegéslekérés API hívásának helyes működését ellenőrzi a plan szerint.
- [ ] TREG3        Ellenőrizd / frissítsd: `../../test/e2e/auth-session.test.ts` — érintett, mert a hitelesítési állapot betöltését és az interaktív bejelentkezés ágait ellenőrzi a plan szerint.

## Dokumentáció

- [ ] TLAST1       Frissítsd a projekt README fájlját az export parancs bemutatásával — `../../README.md` ⟂ TLAST2
- [ ] TLAST2       Frissítsd a technikai specifikációt az új modulok leírásával — `../../LLD.md` ⟂ TLAST1
