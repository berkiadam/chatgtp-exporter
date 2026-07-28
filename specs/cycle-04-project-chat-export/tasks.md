# Cycle 04: Projektek és projekt-specifikus chatek mentése — Tasks

**Státusz:** `Implementálásra kész`

## Prerequisite dokumentumok

_Az implementáló agent ezeket olvassa be a végrehajtás előtt._

- [plan.md](plan.md)

> `[RED]` = teszt írása (bukni fog) · `[GREEN]` = implementáció (teszt zöldítése) · `[CHECK]` = ellenőrzés futtatása

## API Client fejlesztése

- [x] T001 [RED]   Írd meg az integrációs teszteket a ChatGPT API projekt/projekt-csevegés végpontok lekérdezéséhez — [api-client.test.ts](../../test/integration/api-client.test.ts) — plan.md § Integrációs tesztek
- [x] T002 [GREEN] Implementáld a fetchProjectsPage és fetchProjectConversationsPage metódusokat a ChatGPT-Account-ID fejléccel és lapozással — [api-client.ts](../../src/api-client.ts) — plan.md § Tervezett módosítások
- [x] T003 [CHECK] Futtasd: `npm test -- test/integration/api-client.test.ts`

## Markdown konverter fejlesztése

- [x] T004 [RED]   Írd meg a unit tesztet a YAML frontmatter project mezőjének ellenőrzésére, ha a projectName meg van adva — [markdown-converter.test.ts](../../test/unit/markdown-converter.test.ts) — plan.md § Unit tesztek
- [x] T005 [GREEN] Egészítsd ki a convertToMarkdown függvényt, hogy a megadott projectName-et beillessze a YAML frontmatter project mezőjébe — [markdown-converter.ts](../../src/markdown-converter.ts) — plan.md § Tervezett módosítások
- [x] T006 [CHECK] Futtasd: `npm test -- test/unit/markdown-converter.test.ts`

## File Manager fejlesztése

- [x] T007 [RED]   Írd meg a unit teszteket a backupExistingProjects rotáció (üres és nem üres mappák) kezelésére — [file-manager.test.ts](../../test/unit/file-manager.test.ts) — plan.md § Unit tesztek
- [x] T008 [GREEN] Implementáld a backupExistingProjects rotációt és a saveProjectMarkdownChat projekt chat mentési függvényt — [file-manager.ts](../../src/file-manager.ts) — plan.md § Tervezett módosítások
- [x] T009 [CHECK] Futtasd: `npm test -- test/unit/file-manager.test.ts`

## Backup vezérlés és CLI integráció

- [ ] T010 [RED]   Írd meg az E2E tesztet a projektek, projekt-csevegések letöltésére, rotációra és a deduplikáció ellenőrzésére Playwright hálózati szintű mockolással — [project-chat-export.test.ts](../../test/e2e/project-chat-export.test.ts) — plan.md § E2E tesztek
- [ ] T011 [GREEN] Implementáld a projekt és csevegés lekérő fő logikát az exportProjects függvényben, valamint add hozzá a deduplikációt az exportPersonalChats függvényhez — [backup.ts](../../src/backup.ts) — plan.md § Tervezett módosítások
- [ ] T012 [GREEN] Egészítsd ki a CLI belépési pont main() függvényét az exportProjects meghívásával és az API hiba/re-auth kezeléssel — [index.ts](../../src/index.ts) — plan.md § Tervezett módosítások
- [ ] T013 [CHECK] Futtasd: `npm test -- test/e2e/project-chat-export.test.ts`
- [ ] T014 [CHECK] Futtasd: `npm run typecheck`

## Regressziós tesztek felülvizsgálata

- [ ] TREG1 Ellenőrizd / frissítsd: [personal-chat-export.test.ts](../../test/e2e/personal-chat-export.test.ts) — érintett, mert a main() CLI belépési pont változik, ellenőrizni kell, hogy a személyes chatek mentése továbbra is helyesen fut-e
