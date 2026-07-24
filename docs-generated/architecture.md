**Gazdája:** doc-sync (08) | **Lefedve:** cycle-03-ig | **Utolsó frissítés:** cycle-03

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
| **API Kliens** | `src/api-client.ts` | A ChatGPT belső API végpontok (conversations page, conversation details) elérése |
| **Markdown Konverter** | `src/markdown-converter.ts` | JSON csevegések Markdown formátumba fordítása és címsanitáció |
| **Fájlkezelő** | `src/file-manager.ts` | Biztonsági mentések időbélyeges rotálása, fájlmentés sorszámozással |
| **Mentési Koordinátor** | `src/backup.ts` | Lapozás, várakozási idő (throttling), hibakezelés és mentési orkesztráció |
| **Konfiguráció** | `config.json` | Futási paraméterek (backupDir, maxChats, headless, authStatePath) |
| **Munkamenet-állapot** | `auth_state.json` | Playwright storageState (sütik + local storage) — gitignore-ban |

### `src/index.ts`
- `loadConfig(configPath?)`: `config.json` betöltése, hiányzó fájl esetén alapértelmezett értékek visszaadása; érvénytelen JSON esetén kivétel dobása.
- `main()`: Konfiguráció betöltése, `handleAuthentication()` és `exportPersonalChats()` koordinációja, re-auth loop menedzselése.
- VITEST környezetben a `main()` nem fut le automatikusan (`process.env.VITEST` check).

### `src/auth.ts`
- `handleAuthentication(config, timeoutMs?)`: Orchestrátor — `validateSession()` → ha érvényes, kész; ha nem, `runInteractiveLogin()`.
- `validateSession(authStatePath, headless)`: `auth_state.json` betöltése headless Playwright kontextusba, `/api/auth/session` fetch, `session.user` ellenőrzés.
- `runInteractiveLogin(authStatePath, timeoutMs)`: Non-headless Playwright indítás, URL + session polling, `context.storageState()` mentés.
- `launchAuthenticatedBrowser(config)`: Hitelesített Playwright kontextus indítása a meglévő állapottal a későbbi API hívásokhoz.

### `src/api-client.ts`
- `fetchConversation(page, conversationId, workspaceId?)`: Böngésző kontextusában hívja meg a `/backend-api/conversation/<id>` végpontot.
- `saveConversationJson(backupDir, conversationId, data)`: A nyers adatokat kimenti a `chats/workdir/` könyvtárba.
- `fetchConversationsPage(page, offset, limit)`: Lekéri a beszélgetések listájának egy lapját a `/backend-api/conversations` végpontról.

### `src/markdown-converter.ts`
- `convertToMarkdown(conversationJson, localSaveTime)`: Kinyeri az aktív ágat a gráfból, kiszűri a user/assistant szerepköröket, lefordítja a tartalmat Markdown-ra (frontmatter, csatolmány-helyőrzők).
- `sanitizeFilename(title)`: Eltávolítja a tiltott karaktereket a címből, fallbackként "untitled" nevet ad.

### `src/file-manager.ts`
- `backupExistingChats(backupDir)`: A chats/ mappában lévő meglévő `.md` fájlokat elmenti a `chats/backup/<timestamp>/` mappába.
- `saveMarkdownChat(backupDir, index, title, content)`: Sorszámozott, sanitizált és ékezetmentesített nevű Markdown fájlként menti a csevegést.

### `src/backup.ts`
- `exportPersonalChats(config, page)`: Koordinálja a mentési futást: rotálás, csevegéslista letöltése lapozással, throttle késleltetés (1s), konverzió és mentés, egyedi hibák kezelése, re-auth trigger.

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

## Adatfolyam (cycle-03)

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
        PW->>API: GET /api/auth/session
        API-->>PW: { user: {...} }
        PW-->>Auth: session érvényes
        Auth-->>CLI: return (hitelesített browser kontextus)
    else Hiányzó/lejárt session
        Auth->>PW: non-headless launch
        PW->>User: böngészőablak megnyitása
        User->>PW: manuális bejelentkezés
        PW->>API: /api/auth/session polling
        API-->>PW: { user: {...} }
        PW->>FS: storageState() → auth_state.json
        Auth-->>CLI: return (hitelesített browser kontextus)
    end
    CLI->>Backup: exportPersonalChats(config, page)
    Backup->>FS: backupExistingChats() (rotáció)
    Backup->>API: fetchConversationsPage(offset, limit)
    API-->>Backup: Csevegéslista
    loop Minden kiválasztott csevegés (maxChats-ig)
        Backup->>API: fetchConversation(id)
        API-->>Backup: Csevegés részletes gráfja
        Backup->>Converter: convertToMarkdown(json, time)
        Converter-->>Backup: Markdown string
        Backup->>FS: saveMarkdownChat(index, title, content)
        FS-->>Backup: Mentett fájl útvonal
    end
    Backup-->>CLI: BackupSummary statisztika
    CLI->>User: Futási összegzés konzolon
```

---

## Hivatkozások

- [LLD.md](../LLD.md) — Low Level Design (rendszer-szintű tervezési döntések)
- [conventions.md](../conventions.md) — Projekt konvenciók, tech stack, fejlesztési flow
- [system-overview.md](./system-overview.md) — Működési áttekintés (flow-k, állapot)
