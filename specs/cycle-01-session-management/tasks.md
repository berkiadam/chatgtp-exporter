# Cycle 01: Munkamenet-kezelés és interaktív bejelentkezés — Tasks

**Státusz:** `Implementálásra kész`

## Prerequisite dokumentumok

_Az implementáló agent ezeket olvassa be a végrehajtás előtt._

- `plan.md`

> `[RED]` = teszt írása (bukni fog) · `[GREEN]` = implementáció (teszt zöldítése) · `[CHECK]` = ellenőrzés futtatása

## Alapkonfiguráció és függőségek

- [ ] T001 Hozd létre a package.json fájlt a függőségekkel és scriptekkel — `../../package.json`
- [ ] T002 Futtasd a csomagok telepítését: `npm install`
- [ ] T003 Telepítsd a Playwright Chromium böngészőt: `npx playwright install chromium`
- [ ] T004 Hozd létre a tsconfig.json fájlt a compiler beállításokkal — `../../tsconfig.json`
- [ ] T005 Hozd létre a config.json-t az alapbeállításokkal — `../../config.json`
- [ ] T006 Hozd létre a stubs/üres index.ts és src/auth.ts fájlokat a típusellenőrzés elindulásához — `../../index.ts`, `../../src/auth.ts`
- [ ] T007 [CHECK] Futtasd a típusellenőrzést a projekt beállításainak ellenőrzésére: `npm run typecheck`

## Konfiguráció betöltése és CLI argumentumok (TDD)

- [ ] T008 [RED] Írd meg a konfiguráció betöltésének és felülbírálásának unit tesztjeit (TC-01-01, TC-01-02, TC-01-03) — `../../test/unit/config.test.ts`
- [ ] T009 [GREEN] Implementáld a config.json beolvasását és CLI argumentum-kezelést az index.ts-ben — `../../index.ts`
- [ ] T010 [CHECK] Futtasd a konfigurációs unit teszteket: `npx vitest run test/unit/config.test.ts`

## Hitelesítés és munkamenet-kezelés E2E (TDD)

- [ ] T011 [RED] Írd meg az E2E teszteket mock hálózati réteggel (TC-01-04 - TC-01-08) — `../../test/e2e/auth-session.test.ts`
- [ ] T012 [GREEN] Implementáld a munkamenet-ellenőrzést, érvényesítést és interaktív bejelentkezést az src/auth.ts fájlban — `../../src/auth.ts`
- [ ] T013 [CHECK] Futtasd a hitelesítési E2E teszteket: `npx vitest run test/e2e/auth-session.test.ts`
- [ ] T014 [CHECK] Futtasd a teljes teszt suite-ot és típusellenőrzést: `npm run typecheck && npx vitest run`

## Dokumentáció

- [ ] TLAST1 Hozd létre a README.md fájlt a használati útmutatóval — `../../README.md`
