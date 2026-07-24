# Cycle 02: API kliens és egyedi csevegés lekérdezése — Tasks

**Státusz:** `Kész`

## Prerequisite dokumentumok

_Az implementáló agent ezeket olvassa be a végrehajtás előtt._

- [plan.md](plan.md)

> `[RED]` = teszt írása (bukni fog) · `[GREEN]` = implementáció (teszt zöldítése) · `[CHECK]` = ellenőrzés futtatása

## Előkészítés és TDD teszt (RED)

- [x] T001         Hozd létre a `src/api-client.ts` fájl vázát (stub) a függvények (`fetchConversation`, `saveConversationJson`) üres deklarációival — [src/api-client.ts](../../src/api-client.ts)
- [x] T002         Bővítsd a `src/auth.ts` fájlt a `launchAuthenticatedBrowser` függvény üres deklarációjával (stub) — [src/auth.ts](../../src/auth.ts)
- [x] T003 [RED]   Hozd létre az integrációs teszteket a 4 tesztesettel (TC-02-01 - TC-02-04) — [test/integration/api-client.test.ts](../../test/integration/api-client.test.ts) — plan.md § Integrációs tesztek
- [x] T004 [CHECK] Futtasd az integrációs teszteket (RED fázis): `npx vitest run test/integration/api-client.test.ts`

## Implementáció (GREEN)

- [x] T005 [GREEN] Implementáld a `fetchConversation` és `saveConversationJson` függvényeket — [src/api-client.ts](../../src/api-client.ts) — plan.md § `src/api-client.ts`
- [x] T006 [GREEN] Implementáld a `launchAuthenticatedBrowser` függvény teljes megvalósítását — [src/auth.ts](../../src/auth.ts) — plan.md § `src/auth.ts`
- [x] T007 [CHECK] Futtasd az integrációs teszteket (GREEN fázis): `npx vitest run test/integration/api-client.test.ts`

## Integráció és Ellenőrzés

- [x] T008         Hozd létre a `temp/test-fetch.ts` scriptet moduláris `runFetchProcess` belépési ponttal — [temp/test-fetch.ts](../../temp/test-fetch.ts) — plan.md § `temp/test-fetch.ts` ⟂ T009
- [x] T009         Hozd létre a Vitest E2E tesztet (TC-02-05) `runFetchProcess` hívásával és auth mockkal — [test/e2e/api-client.test.ts](../../test/e2e/api-client.test.ts) — plan.md § E2E tesztek ⟂ T008
- [x] T010         Hozd létre a `test/e2e/cycle-02-api-client.sh` E2E tesztfuttató shell scriptet — [test/e2e/cycle-02-api-client.sh](../../test/e2e/cycle-02-api-client.sh)
- [x] T011         Ellenőrizd és frissítsd a `package.json` scriptjeit (typecheck, test) ha szükséges — [package.json](../../package.json)
- [x] T012 [CHECK] Futtasd a TypeScript típusellenőrzést: `npm run typecheck`
- [x] T013 [CHECK] Futtasd az E2E tesztet: `bash test/e2e/cycle-02-api-client.sh`

## Review javítások

_Prerequisite: [code-review.md](code-review.md)_

- [x] T_REV1 [GREEN] Helyezd el a hibakezelést a `launchAuthenticatedBrowser` függvényben: ha a `page.goto` vagy az oldal inicializálása meghiúsul, zárd be a böngészőt az `await browser.close()` hívással. — [src/auth.ts](../../src/auth.ts)
- [x] T_REV2 [CHECK] Futtasd a teszteket a javítás ellenőrzésére: `npm run typecheck && npx vitest run test/integration/api-client.test.ts && bash test/e2e/cycle-02-api-client.sh`
