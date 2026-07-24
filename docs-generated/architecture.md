**Gazdája:** doc-sync (08) | **Lefedve:** cycle-02-ig | **Utolsó frissítés:** cycle-02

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
| **CLI belépési pont** | `src/index.ts` | Konfiguráció betöltése, auth modul meghívása, `main()` |
| **Auth modul** | `src/auth.ts` | Munkamenet-érvényesítés, interaktív bejelentkezés, session mentés, auth böngésző indítás |
| **API Kliens** | `src/api-client.ts` | A ChatGPT backend API meghívása és JSON fájlok mentése |
| **Konfiguráció** | `config.json` | Futási paraméterek (backupDir, maxChats, headless, authStatePath) |
| **Munkamenet-állapot** | `auth_state.json` | Playwright storageState (sütik + local storage) — gitignore-ban |

### `src/index.ts`
- `loadConfig(configPath?)`: `config.json` betöltése, hiányzó fájl esetén alapértelmezett értékek visszaadása; érvénytelen JSON esetén kivétel dobása.
- `main()`: Konfiguráció betöltése, `handleAuthentication()` meghívása; hibák kezelése és `process.exit(1)`.
- VITEST környezetben a `main()` nem fut le automatikusan (`process.env.VITEST` check).

### `src/auth.ts`
- `handleAuthentication(config, timeoutMs?)`: Orchestrátor — `validateSession()` → ha érvényes, kész; ha nem, `runInteractiveLogin()`.
- `validateSession(authStatePath, headless)`: `auth_state.json` betöltése headless Playwright kontextusba, `/api/auth/session` fetch, `session.user` ellenőrzés.
- `runInteractiveLogin(authStatePath, timeoutMs)`: Non-headless Playwright indítás, URL + session polling, `context.storageState()` mentés.
- `launchAuthenticatedBrowser(config)`: Hitelesített Playwright kontextus indítása a meglévő állapottal a későbbi API hívásokhoz.

### `src/api-client.ts`
- `fetchConversation(page, conversationId)`: Böngésző kontextusában hívja meg a `/backend-api/conversation/<id>` végpontot, lekérve a tokent/sessiont.
- `saveConversationJson(backupDir, conversationId, data)`: A nyers adatokat kimenti a `chats/workdir/` könyvtárba.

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
| Unit | `test/unit/` | Vitest | config betöltés, JSON-parse hibák |
| Integrációs | `test/integration/` | Vitest (Playwright) | API hívások és fájlmentés mockolva |
| E2E | `test/e2e/` | Playwright (Vitest-ben) | Teljes folyamat (auth + fetch) route interceptorokkal |

**Mock-stratégia:** Playwright `page.route()` interceptorokkal szimuláljuk a `/api/auth/session` és a `/backend-api/conversation/<id>` végpontokat, így valódi hálózati kapcsolat nélkül tesztelhetők az auth flow-k és az API kliens lekérdezések.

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

## Adatfolyam (cycle-01)

```mermaid
sequenceDiagram
    participant User
    participant CLI as src/index.ts
    participant Auth as src/auth.ts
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
        Auth-->>CLI: return (folytatás cycle-02+)
    else Hiányzó/lejárt session
        Auth->>PW: non-headless launch
        PW->>User: böngészőablak megnyitása
        User->>PW: manuális bejelentkezés
        PW->>API: /api/auth/session polling
        API-->>PW: { user: {...} }
        PW->>FS: storageState() → auth_state.json
        Auth-->>CLI: return
    end
```

---

## Hivatkozások

- [LLD.md](../LLD.md) — Low Level Design (rendszer-szintű tervezési döntések)
- [conventions.md](../conventions.md) — Projekt konvenciók, tech stack, fejlesztési flow
- [system-overview.md](./system-overview.md) — Működési áttekintés (flow-k, állapot)
