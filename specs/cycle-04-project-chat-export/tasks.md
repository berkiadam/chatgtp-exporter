# Cycle 04: Projektek és projekt-specifikus chatek mentése — Tasks

**Státusz:** `Implementálásra kész [review-loop]`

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

- [x] T010 [RED]   Írd meg az E2E tesztet a projektek, projekt-csevegések letöltésére, rotációra és a deduplikáció ellenőrzésére Playwright hálózati szintű mockolással — [project-chat-export.test.ts](../../test/e2e/project-chat-export.test.ts) — plan.md § E2E tesztek
- [x] T011 [GREEN] Implementáld a projekt és csevegés lekérő fő logikát az exportProjects függvényben, valamint add hozzá a deduplikációt az exportPersonalChats függvényhez — [backup.ts](../../src/backup.ts) — plan.md § Tervezett módosítások
- [x] T012 [GREEN] Egészítsd ki a CLI belépési pont main() függvényét az exportProjects meghívásával és az API hiba/re-auth kezeléssel — [index.ts](../../src/index.ts) — plan.md § Tervezett módosítások
- [x] T013 [CHECK] Futtasd: `npm test -- test/e2e/project-chat-export.test.ts`
- [x] T014 [CHECK] Futtasd: `npm run typecheck`

## Regressziós tesztek felülvizsgálata

- [x] TREG1 Ellenőrizd / frissítsd: [personal-chat-export.test.ts](../../test/e2e/personal-chat-export.test.ts) — érintett, mert a main() CLI belépési pont változik, ellenőrizni kell, hogy a személyes chatek mentése továbbra is helyesen fut-e

## Review javítások

_Prerequisite: [code-review.md](code-review.md)_

- [x] RV001 [GREEN] `src/api-client.ts:107` — A `fetchProjectsPage` a spec.md 34. sora / plan.md 22. sora szerint `owned_only=true&limit=100` paraméterekkel hívjon a `/backend-api/gizmos/snorlax/sidebar` végpontra (jelenleg `owned_only=false&limit=50`). Javítva: `owned_only=true&conversations_per_gizmo=0&limit=100`.
- [x] RV002 [GREEN] `src/api-client.ts:135` — A `fetchProjectConversationsPage` a spec.md 40. sora / plan.md 25. sora szerint `owned_only=true&limit=100`-at használjon (jelenleg `limit=50&owned_only=false`). Javítva: `limit=100&owned_only=true`.
- [ ] RV003 [GREEN] `src/backup.ts:13-19,147,157,192,304` — A spec.md 48. sora / plan.md 44. sora fix `1000ms` késleltetést ír elő a csevegés-lekérdezések között; a jelenlegi `getRandomDelayMs()` (20-35s) + `fetchConversationWithRetry` retry/backoff nincs a plan.md-ben tervezve. **ESZKALÁLVA** — lásd a review-fixer összefoglalóját: a git history (külön commitok) szerint ez szándékos, valóságban tesztelt 429-elhárítás; a kódot a spec/plan felülvizsgálata előtt nem szabad visszaállítani 1000ms-re.
- [x] RV004 [GREEN] `src/backup.ts:78-91` — A spec.md 77. sora szerint a projektek/projekt-csevegések lekérdezési hibája esetén (nem 401/403) a scriptnek naplóznia kell a hibát és le kell állnia (`exit 1`); jelenleg csak `console.warn` és üres `Set`-tel folytatás. Javítva: `console.error` + `throw err`, ami a `main()` külső catch-én keresztül `process.exit(1)`-hez vezet.
- [x] RV005 [GREEN] `src/backup.ts:189-199` — A spec.md 67-69. sora szerint a progress indicator `saving project: <név> 0/<összes>`-tal kezdődjön, és 0 csevegésű projektnél is íródjon ki státuszsor; jelenleg az első iterációban rögtön `1/total`, 0 csevegésű projektnél nincs státuszsor. Javítva: kezdő `0/total` sor a ciklus előtt, számláló-frissítés minden iteráció végén, záró `\n` mindig (0 csevegésű projektnél is).
- [x] RV006 [CHECK] Futtasd újra az érintett teszteket (`npm test -- test/integration/api-client.test.ts test/e2e/project-chat-export.test.ts`) és `npm run typecheck`. Eredmény: mindkét teszt-szuit és a teljes `npm test` (33/33) zöld, `npm run typecheck` hibátlan.
