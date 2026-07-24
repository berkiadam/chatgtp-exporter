# Cycle 04: Projektek és projekt-specifikus chatek mentése — Plan

**Státusz:** `Task írásra kész`

## Cél és megközelítés

A ChatGPT Team fiókhoz tartozó projektek (Workspace Projects) és azok csevegéseinek kimentése a megadott `projects/` mappába. A megközelítés a Playwright hálózati szintű hitelesített kéréseit használja a belső API `/gizmos` végpontjain keresztül a projektek és projekt-csevegések lekérésére, majd a csevegések letöltésére. A letöltött csevegéseket egy Set-ben tartva kiszűrjük a személyes csevegések listájából, így elkerülve a duplikációt.

## Érintett komponensek

- `src/api-client.ts` (módosítás): Új API lekérdező metódusok a projektek és projekt-csevegések listázásához (lapozással).
- `src/markdown-converter.ts` (módosítás): Projekt név támogatás a YAML frontmatter `project` mezőjében.
- `src/file-manager.ts` (módosítás): Rotációs mentés támogatása a `projects/` mappára (archiválás a `projects/backup/<timestamp>/` alá), valamint projekt-specifikus mappák létrehozása és névütközések feloldása.
- `src/backup.ts` (módosítás): Projektek exportálásának vezérlése (Project Discovery loop, rate limit, progress indicator) és a deduplikáció átadása a személyes csevegések exportálójának.
- `src/index.ts` (módosítás): A fő futási folyamat (`main()`) kiegészítése a projekt mentéssel a személyes chatek előtt.

## Tervezett módosítások

### [src/api-client.ts](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/src/api-client.ts)

- `fetchProjectsPage(page: Page, cursor?: string)` (új): Projektek listázása lapozással.
  - Végpont: `GET /backend-api/gizmos/snorlax/sidebar?owned_only=true&conversations_per_gizmo=0&limit=100` (cursor paraméterrel, ha létezik).
  - Fejlécek: `ChatGPT-Account-ID` fejlécben az aktív Workspace ID/Account ID átadása.
- `fetchProjectConversationsPage(page: Page, gizmoId: string, cursor?: string)` (új): Projekt csevegéseinek lekérdezése lapozással.
  - Végpont: `GET /backend-api/gizmos/{gizmo_id}/conversations?limit=100&owned_only=true` (cursor paraméterrel, ha létezik).
  - Fejlécek: `ChatGPT-Account-ID` fejlécben az aktív Workspace ID/Account ID átadása.

### [src/markdown-converter.ts](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/src/markdown-converter.ts)

- `convertToMarkdown(conversationJson: any, localSaveTime: string, projectName?: string)` (módosítás, `src/markdown-converter.ts:22`):
  - Ha a `projectName` meg van adva, a YAML frontmatter-ben adjunk hozzá egy `project: "<Project Name>"` mezőt a `conversation_id` után.

### [src/file-manager.ts](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/src/file-manager.ts)

- `backupExistingProjects(backupDir: string)` (új): Ha a `projects/` mappa létezik és nem üres, hozzunk létre egy `projects/backup/<timestamp>` mappát, és mozgassuk át a korábbi projekt-mappákat és fájlokat (kihagyva a `projects/backup/` mappát).
- `saveProjectMarkdownChat(backupDir: string, projectFolder: string, index: number, title: string, content: string)` (új): Projekt chat mentése a `projects/{projectFolder}/{001}-{title}.md` helyre. A fájlnév generálás ugyanazt az ékezetmentesítő/normalizáló logikát használja, mint a `saveMarkdownChat`.

### [src/backup.ts](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/src/backup.ts)

- `exportProjects(config: AuthConfig, page: Page)` (új):
  - Hozzuk létre az egyedi projekt mappaneveket a `file-manager` normalizáló függvényével. Ha névütközés van (ugyanaz a normalizált név több projektnél), fűzzük a mappa nevéhez a gizmo ID-t (`{normalizalt-nev}-{gizmo_id}`).
  - Hívjuk meg a `backupExistingProjects` rotációt.
  - Hajtsuk végre a projektek lekérdezését, majd a csevegések lekérdezését lapozással.
  - A csevegések letöltése között tartsunk `1000ms` késleltetést.
  - Minden projekt mentésekor írjuk ki a konzolra az állást egy sorban: `saving project: <projekt-neve> X/Y`, a sor végén lévő számlálót `\r` carriage return segítségével növelve. Amikor a projekt kész, írjunk ki egy `\n`-t.
  - Gyűjtsük a sikeresen lementett csevegések ID-it egy `Set<string>`-be, majd adjuk vissza ezt.
- `exportPersonalChats(config: AuthConfig, page: Page, projectChatIds?: Set<string>)` (módosítás, `src/backup.ts:16`):
  - A chatek bejárása során ellenőrizzük, hogy a chat ID szerepel-e a `projectChatIds` Set-ben. Ha igen, ugorjuk át (deduplikáció).

### [src/index.ts](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/src/index.ts)

- `main()` (módosítás, `src/index.ts:30`):
  - Mielőtt meghívjuk az `exportPersonalChats` funkciót, futtassuk az `exportProjects`-et, megkapva a lementett projekt-chatek ID-it, majd adjuk tovább a személyes chatek exportálójának.
  - Biztosítsuk, hogy az API 401/403 hitelesítési hibák esetén a projekt API lekérdezései is leállítják a scriptet és új bejelentkezési folyamatot indítanak el.

## Új függőségek

Nincs új függőség.

## Konfiguráció és build változások

Nincs konfiguráció változás.

## Schema Artifaktumok

Nincs bevezetve új formális séma vagy API leíró.

## Tesztelési stratégia

### E2E infrastruktúra

A meglévő tesztelési mintát folytatjuk Docker konténerek használata nélkül, a Playwright hálózati szintű mockolásával (`page.route`).

- **E2E szint:** Részleges mock (Playwright API router interceptorok)
- **Futó service-ek:** Nincs konténerizált service
- **Mock indoklás:** CLI alkalmazás lévén nincs szerveroldali infrastruktúra, a ChatGPT API végpontjait a Playwright hálózati rétegében mockoljuk.
- **Frontend tesztek:** Playwright Chromium (headless)
- **Backend tesztek:** Vitest

### Regressziós érintettség

| Tesztfájl / E2E script | Miért érintett |
|---|---|
| [test/e2e/personal-chat-export.test.ts](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/test/e2e/personal-chat-export.test.ts) | A `main()` CLI belépési pont változik, ellenőrizni kell, hogy a személyes chatek mentése továbbra is helyesen fut-e. |

## Teszt specifikáció

A tesztek során a Playwright segítségével mockoljuk a ChatGPT API végpontjait, biztosítva a projektek, projekt-csevegések és a személyes csevegések helyes eloszlását, a mappa-rotációt és a deduplikációt.

### Lifecycle

| Szint | Mikor írjuk | Mikor futtatjuk | Mit blokkol |
|---|---|---|---|
| Unit | implementáció ELŐTT | minden commit | RED→GREEN ciklus |
| Integrációs | implementáció UTÁN | tsc + vitest | ciklus lezárás |
| E2E | implementáció UTÁN | tsc + vitest | ciklus lezárás |

### Unit tesztek

#### [test/unit/file-manager.test.ts](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/test/unit/file-manager.test.ts) (Bővítés)

| TC-ID | Scenario | Input | Elvárt kimenet |
|---|---|---|---|
| TC-04-01 | Projekt rotáció üres könyvtár esetén | Üres `projects/` | Nem hoz létre backup mappát |
| TC-04-02 | Projekt rotáció nem üres könyvtár esetén | `projects/` amiben fájlok/mappák vannak | Létrejön `projects/backup/<timestamp>`, a régi elemek átkerülnek |

#### [test/unit/markdown-converter.test.ts](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/test/unit/markdown-converter.test.ts) (Bővítés)

| TC-ID | Scenario | Input | Elvárt kimenet |
|---|---|---|---|
| TC-04-03 | Markdown generálás projekt névvel | `projectName: "Projekt-A"` paraméter | YAML frontmatter-ben `project: "Projekt-A"` mező szerepel |

### Integrációs tesztek

#### [test/integration/api-client.test.ts](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/test/integration/api-client.test.ts) (Bővítés)

1. `fetchProjectsPage` hívása -> API mock 200 visszatér a projektek listájával és kurzorral.
2. `fetchProjectConversationsPage` hívása -> API mock 200 visszatér a projekt csevegéseinek listájával és kurzorral.

### E2E tesztek

#### [test/e2e/project-chat-export.test.ts](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/test/e2e/project-chat-export.test.ts) (Új)

1. Futtassa a `main()` CLI-t teszt konfigurációval.
2. Interceptálja a Playwright API hívásokat:
   - `/backend-api/gizmos/snorlax/sidebar` -> Visszaad 2 projektet (`Projekt-A` és `Projekt-B`).
   - `/backend-api/gizmos/g-p-A/conversations` -> Visszaadja a `Projekt-A` chateit (egyik egyezik a személyes chatek listájában szereplő ID-val).
   - `/backend-api/conversations` -> Visszaad 2 személyes chatet (az egyik megegyezik a projekt chatekben már szereplő ID-val, a másik tisztán személyes).
3. Ellenőrizze:
   - A `projects/Projekt-A` és `projects/Projekt-B` mappák létrejönnek a megfelelő `.md` fájlokkal és a YAML fejlécben lévő `project` mezővel.
   - A `chats/` mappába CSAK a tisztán személyes csevegés kerül mentésre, a projekt csevegés kiszűrésre kerül (deduplikáció).
   - Ha a futás előtt voltak projektek a `projects/` mappában, azok átkerültek a `projects/backup/<timestamp>` mappába.
   - A stdout progress indicator kiírásra került: `saving project: projekt-a X/Y`.

## Végrehajtási sorrend

1. `src/api-client.ts` módosítása (lekérő metódusok).
2. `src/markdown-converter.ts` módosítása (YAML frontmatter project kulcs).
3. `src/file-manager.ts` módosítása (backup rotáció és projekt mentés).
4. `src/backup.ts` módosítása (orchestrator + progress indicator + deduplikáció).
5. `src/index.ts` módosítása (fő folyamat bekötése).

## Ellenőrzési stratégia

- **Típusellenőrzés:**
  `npm run typecheck`
- **Unit & Integrációs tesztek futtatása:**
  `npm test -- test/unit/file-manager.test.ts`
  `npm test -- test/unit/markdown-converter.test.ts`
  `npm test -- test/integration/api-client.test.ts`
- **E2E tesztek futtatása:**
  `npm test -- test/e2e/project-chat-export.test.ts`

## Kockázatok és döntési pontok

- **Névütközés projekt nevekben:** Ha két projektnek ugyanaz a neve de különböző az ID-ja (pl. `Berki Science`), a mappa nevéhez hozzáfűzzük a projekt egyedi azonosítóját (pl. `berki-science-g-p-12345`).
- **Nagy mennyiségű projekt:** A Playwright lapozási logikáját (`cursor` paraméterek) pontosan le kell követni mind a projektek, mind a projekt-csevegések listázása során, hogy minden adat kimentésre kerüljön.
