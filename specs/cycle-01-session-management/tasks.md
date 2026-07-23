# Cycle 01: Munkamenet-kezelés és interaktív bejelentkezés — Tasks

**Státusz:** `Piszkozat [analyze-loop]`

## Prerequisite dokumentumok

_Az implementáló agent ezeket olvassa be a végrehajtás előtt._

- `plan.md`

> `[RED]` = teszt írása (bukni fog) · `[GREEN]` = implementáció (teszt zöldítése) · `[CHECK]` = ellenőrzés futtatása

## Alapkonfiguráció és függőségek

- [ ] T001 Hozd létre a package.json fájlt a függőségekkel és scriptekkel — `../../package.json`
- [ ] T002 Futtasd a csomagok telepítését: `npm install`
- [ ] T003 Hozd létre a .gitignore fájlt a biztonsági és dependency kizárásokkal (auth_state.json, node_modules, chatGTP-backup, teszt variációk) — `../../.gitignore`
- [ ] T004 Telepítsd a Playwright Chromium böngészőt: `npx playwright install chromium`
- [ ] T005 Hozd létre a tsconfig.json fájlt a compiler beállításokkal — `../../tsconfig.json`
- [ ] T006 Hozd létre a config.json-t az alapbeállításokkal — `../../config.json`
- [ ] T007 Hozd létre a stubs/üres src/index.ts és src/auth.ts fájlokat a típusellenőrzés elindulásához — `../../src/index.ts`, `../../src/auth.ts`
- [ ] T008 [CHECK] Futtasd a típusellenőrzést a projekt beállításainak ellenőrzésére: `npm run typecheck`

## Konfiguráció betöltése (TDD)

- [ ] T009 [RED] Írd meg a konfiguráció betöltésének unit tesztjeit (TC-01-01, TC-01-02) — `../../test/unit/config.test.ts`
- [ ] T010 [GREEN] Implementáld a config.json beolvasását az src/index.ts-ben — `../../src/index.ts`
- [ ] T011 [CHECK] Futtasd a konfigurációs unit teszteket: `npx vitest run test/unit/config.test.ts`

## Hitelesítés és munkamenet-kezelés E2E (TDD)

- [ ] T012 [RED] Írd meg a teszteket in-process hívásokkal és vi.mock('playwright') használatával (TC-01-04 - TC-01-08) — `../../test/e2e/auth-session.test.ts`
- [ ] T013 [GREEN] Implementáld a munkamenet-ellenőrzést és interaktív bejelentkezést (`timeoutMs` támogatással) az src/auth.ts fájlban — `../../src/auth.ts`
- [ ] T014 Hozd létre a teszt futtató shell scriptet — `../../test/e2e/cycle-01-auth-session.sh`
- [ ] T015 [CHECK] Futtasd a hitelesítési E2E teszteket: `./test/e2e/cycle-01-auth-session.sh`
- [ ] T016 [CHECK] Futtasd a teljes teszt suite-ot és típusellenőrzést: `npm run typecheck && ./test/e2e/cycle-01-auth-session.sh`

## Dokumentáció

- [ ] TLAST1 Hozd létre a README.md fájlt a használati útmutatóval — `../../README.md`
