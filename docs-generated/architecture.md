**Gazdája:** doc-sync (08) | **Lefedve:** cycle-05-ig | **Utolsó frissítés:** cycle-05 (2026-08-03)

# Architektúra — ChatGPT Exporter

> Ez a dokumentum a rendszer **hogyan épül/fut** leírása.  
> Működési áttekintés (flow-k, állapot) → [system-overview.md](./system-overview.md)

---

## Rendszerösszefoglaló

A ChatGPT Exporter egy Node.js CLI eszköz, amely TypeScript forrásból (`tsx` runtime) fut. Playwright Chromium böngészőt vezérel a ChatGPT munkamenet-hitelesítéshez és (jövőbeli ciklusokban) az API-hívásokhoz.

---

## Komponensek

| Komponens | Fájl | Felelősség |
|---|---|---|
| **CLI belépési pont** | `src/index.ts` | Konfiguráció betöltése, a mentési folyamat indítása, re-auth loop és statisztika kiírása |
| **Auth modul** | `src/auth.ts` | Munkamenet-érvényesítés, interaktív bejelentkezés, session mentés, auth böngésző indítás |
| **API Kliens** | `src/api-client.ts` | A ChatGPT belső API végpontok elérése (conversations, projects, file downloads); session token Node.js oldali cachelve, bináris base64 konverzió böngészőből |
| **Markdown Konverter** | `src/markdown-converter.ts` | JSON csevegések Markdown formátumba fordítása, relatív hivatkozások csatolmányokhoz, download queue összeállítása, címsanitáció |
| **Fájlkezelő** | `src/file-manager.ts` | Biztonsági mentések rotálása, fájlmentés sorszámozással, csatolmány bináris mentése és sanitizálása, caching ellenőrzés (skip) |
| **Mentési Koordinátor** | `src/backup.ts` | Projekt-export és chat export orkesztrációja, csatolmány-letöltési sor feldolgozása, rate-limit throttling, exponenciális backoff retry, duplikáció-szűrés |
| **Konfiguráció** | `config.json` | Futási paraméterek (backupDir, maxChats, headless, authStatePath) |
| **Munkamenet-állapot** | `auth_state.json` | Playwright storageState (sütik + local storage) — gitignore-ban |

### `src/index.ts`
- `loadConfig(configPath?)`: `config.json` betöltése, hiányzó fájl esetén alapértelmezett értékek visszaadása; érvénytelen JSON esetén kivétel dobása.
- `main()`: Konfiguráció betöltése, `handleAuthentication()` koordinációja; `exportProjects()` futtatása (workspace/Team fióknál), majd `exportPersonalChats()` futtatása a projekt-chateket kizárva; re-auth loop menedzselése.
- VITEST környezetben a `main()` nem fut le automatikusan (`process.env.VITEST` check).

### `src/auth.ts`
- `handleAuthentication(config, timeoutMs?)`: Orchestrátor — `validateSession()` → ha érvényes, kész; ha nem, `runInteractiveLogin()`.
- `validateSession(authStatePath, headless)`: `auth_state.json` betöltése headless Playwright kontextusba, `/api/auth/session` fetch, `session.user` ellenőrzés.
- `runInteractiveLogin(authStatePath, timeoutMs)`: Non-headless Playwright indítás, URL + session polling, `context.storageState()` mentés.
- `launchAuthenticatedBrowser(config)`: Hitelesített Playwright kontextus indítása a meglévő állapottal a későbbi API hívásokhoz.

### `src/api-client.ts`
- `fetchConversation(page, conversationId, workspaceId?)`: Böngésző kontextusában hívja meg a `/backend-api/conversation/<id>` végpontot. Session token cachelve (Node.js WeakMap).
- `fetchAttachmentDownloadUrl(page, fileId, workspaceId?)`: Lekéri egy csatolmány letöltési URL-jét a `/backend-api/files/download/{file_id}` végpontról.
- `downloadAttachmentAsBase64(page, downloadUrl)`: Letölti a bináris fájlt a böngésző kontextusából, és base64 formátumban átadja a Node-nak.
- `saveConversationJson(backupDir, conversationId, data)`: A nyers adatokat kimenti a `chats/workdir/` könyvtárba.
- `fetchConversationsPage(page, offset, limit)`: Lekéri a személyes beszélgetések listájának egy lapját a `/backend-api/conversations` végpontról.
- `fetchProjectsPage(page, cursor?, workspaceId?)`: Lekéri a workspace projektek listájának egy lapját a `/backend-api/gizmos/snorlax/sidebar` végpontról (limit: 100, owned_only: true).
- `fetchProjectConversationsPage(page, gizmoId, cursor?, workspaceId?)`: Lekéri egy projekt csevegéseinek listájának egy lapját a `/backend-api/gizmos/<id>/conversations` végpontról.
- **Session caching:** minden API függvény a `getSession(page)` helperen keresztül szerzi be a token+accountId párt — Node.js oldali `WeakMap`-ban cachelve, lapnkénti egyszeri lekérdezéssel.

### `src/markdown-converter.ts`
- `convertToMarkdown(conversation, chatNumber, existingFilenames)`: Kinyeri az aktív ágat a gráfból, Markdown-ra fordít. Felismeri a csatolmányokat, relatív hivatkozásokat (`![]()`, `[]()`) illeszt be egyedi fájlnevekkel, és visszaadja a kigenerált formátumot a letöltendő fájlok listájával (`attachments` queue).
- `sanitizeFilename(title)`: Eltávolítja a tiltott karaktereket a címből, fallbackként "untitled" nevet ad.

### `src/file-manager.ts`
- `backupExistingChats(backupDir)`: A chats/ mappában lévő meglévő `.md` fájlokat elmenti a `chats/backup/<timestamp>/` mappába.
- `saveMarkdownChat(backupDir, index, title, content)`: Sorszámozott, sanitizált és ékezetmentesített nevű Markdown fájlként menti a személyes csevegést.
- `backupExistingProjects(backupDir)`: A projects/ mappában lévő meglévő tartalmakat rotálja a `projects/backup/<timestamp>/` mappába.
- `saveProjectMarkdownChat(backupDir, projectFolder, index, title, content)`: Projekt-specifikus csevegést ment a `projects/<projektmappa>/` alá.
- `saveAttachmentBinary(targetPath, base64Data)`: Csatolmány fájl base64-ből történő bináris lemezre mentése, `attachments/` mappa létrehozása.
- `checkFileExists(filePath)`: Fájl meglétének (cache skip) ellenőrzése.
- `sanitizeAttachmentFilename(name)`: Csatolmány fájlnév tisztítása és ékezetmentesítése.

### `src/backup.ts`
- `exportProjects(config, page)`: Workspace/Team projektek exportálása — projektek listázása, csevegéslista lekérése projektenként, letöltés és mentés throttlinggal. Visszaadja a mentett projekt-chat ID-k halmazát a duplikáció-szűréshez. Letölti a csatolmányokat cache check (skip), jitter (1-2s) és exponenciális retry backoff bevetésével.
- `exportPersonalChats(config, page, excludeIds?)`: Koordinálja a személyes mentési futást; a projekt-chat ID-kat kizárja. Throttle várakozás: véletlenszerű 20/25/30/35s. Csatolmányok sorba rendezett letöltése szintén itt zajlik.
- `fetchConversationWithRetry(page, id, workspaceId?, retries?)`: Exponenciális backoff retry 429 esetén (kezdeti 30s, max 300s, 5 kísérlet); globális backoff állapot (`globalBackoffDelayMs`) session-szintű követéssel.
- `getRandomDelayMs()`: Véletlenszerű választás [20, 25, 30, 35] másodpercből.
- `delayWithCountdown(ms, prefix)`: Visszaszámlálást jelenít meg a konzolon (`Next call: Xs...`).

---

## Tech stack

| Réteg | Technológia | Verzió |
|---|---|---|
| Nyelv | TypeScript | ^5.7.2 |
| Runtime | Node.js | v18+ |
| Futtatás | tsx | ^4.19.2 |
| Böngésző-automatizálás | Playwright (Chromium) | ^1.49.0 |
| Típusellenőrzés | tsc | ^5.7.2 |
| Tesztelés | Vitest | ^2.1.8 |

---

## Build és futtatás

```bash
# Telepítés
npm install
npx playwright install chromium

# Futtatás (TypeScript, tsx runtime — nincs előzetes build lépés)
npm start
# vagy: tsx src/index.ts

# Típusellenőrzés
npm run typecheck
# vagy: tsc --noEmit

# Tesztek
npm test
# vagy: vitest run
```

> **Nincs külön build lépés:** a `tsx` a TypeScript forrást közvetlenül futtatja, nem kell `dist/` mappa.

---

## Tesztelési architektúra

| Típus | Mappa | Framework | Jellemző |
|---|---|---|---|
| Unit | `test/unit/` | Vitest | config betöltés, JSON-parse hibák, markdown konverzió, címsanitáció, fájlrotáció és mentés |
| Integrációs | `test/integration/` | Vitest (Playwright) | API hívások és fájlmentés mockolva, mentési koordináció lefutása |
| E2E | `test/e2e/` | Playwright (Vitest-ben) | Teljes folyamat (auth + conversations + detail fetch + Markdown mentés) route interceptorokkal |

**Mock-stratégia:** Playwright `page.route()` interceptorokkal szimuláljuk a `/api/auth/session`, `/backend-api/conversations` és a `/backend-api/conversation/<id>` végpontokat, így valódi hálózati kapcsolat nélkül tesztelhetők az auth flow-k, az API kliens lekérdezések és a teljes mentési ciklus.

**Segéd runner scriptek:** 
- `test/e2e/cycle-01-auth-session.sh` — Cycle 01 E2E teszt runner.
- `test/e2e/cycle-02-api-client.sh` — Cycle 02 E2E teszt runner.

---

## Deployment / ops

- **Nincs konténerizáció** (Docker nem szükséges).
- **Nincs CI/CD pipeline** (cycle-01 állapot).
- **Helyi futtatás:** `npm start` a projekt gyökerében.
- **Gitignore-ban:** `auth_state.json`, `node_modules/`, `chatGTP-backup/`.

---

## Adatfolyam (cycle-04)

```mermaid
sequenceDiagram
    participant User
    participant CLI as src/index.ts
    participant Auth as src/auth.ts
    participant Backup as src/backup.ts
    participant Converter as src/markdown-converter.ts
    participant FS as Fájlrendszer
    participant PW as Playwright (Chromium)
    participant API as chatgpt.com

    User->>CLI: npm start
    CLI->>FS: config.json olvasása
    CLI->>Auth: handleAuthentication(config)
    Auth->>FS: auth_state.json létezik?
    alt Érvényes session
        Auth->>PW: headless launch + storageState betöltés
        PW->>API: GET /api/auth/session (cachelve)
        API-->>PW: { user: {...} }
        Auth-->>CLI: return (hitelesített browser kontextus)
    else Hiányzó/lejárt session
        Auth->>PW: non-headless launch
        PW->>User: böngészőablak megnyítása
        User->>PW: manuális bejelentkezés
        PW->>API: /api/auth/session polling
        PW->>FS: storageState() → auth_state.json
        Auth-->>CLI: return (hitelesített browser kontextus)
    end
    CLI->>Backup: exportProjects(config, page)
    Backup->>FS: backupExistingProjects() (rotáció)
    Backup->>API: fetchProjectsPage(cursor) [snorlax/sidebar]
    API-->>Backup: Projektek listája
    loop Minden projekt
        Backup->>API: fetchProjectConversationsPage(gizmoId, cursor)
        API-->>Backup: Projekt csevegéslista
        loop Minden projekt csevegés (throttlinggal 20-35s)
            Backup->>API: fetchConversationWithRetry(id) [retry backoff]
            API-->>Backup: Csevegés JSON
            Backup->>Converter: convertToMarkdown(json, time, projectName)
            Converter-->>Backup: Markdown string
            Backup->>FS: saveProjectMarkdownChat(projectFolder, index, title, content)
        end
    end
    Backup-->>CLI: savedProjectChatIds (Set)
    CLI->>Backup: exportPersonalChats(config, page, excludeIds)
    Backup->>FS: backupExistingChats() (rotáció)
    Backup->>API: fetchConversationsPage(offset, limit)
    API-->>Backup: Személyes csevegéslista (projekt chateket kizárva)
    loop Minden kiválasztott csevegés (maxChats-ig, throttlinggal)
        Backup->>API: fetchConversationWithRetry(id)
        API-->>Backup: Csevegés részletes gráfja
        Backup->>Converter: convertToMarkdown(json, time)
        Converter-->>Backup: Markdown string
        Backup->>FS: saveMarkdownChat(index, title, content)
    end
    Backup-->>CLI: BackupSummary statisztika
    CLI->>User: Futási összegzés konzolon
```

---

## Hivatkozások

- [LLD.md](../LLD.md) — Low Level Design (rendszer-szintű tervezési döntések)
- [conventions.md](../conventions.md) — Projekt konvenciók, tech stack, fejlesztési flow
- [system-overview.md](./system-overview.md) — Működési áttekintés (flow-k, állapot)
