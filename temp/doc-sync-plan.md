# Doc-Sync Plan — Bootstrap (cycle-01-session-management)

**Futás típusa:** Bootstrap (docs-generated/ még nem létezett)  
**Ciklus:** cycle-01-session-management  
**Készítve:** 2026-07-23  
**Fő ág:** `feature/cycle-01-session-management`

---

## Teendők

### A. Kötelező új fájlok (`docs-generated/`)

- [x] A01 — `docs-generated/system-overview.md` létrehozása  
  **Csereszöveg:** Új fájl — tartalmat lásd alább.

- [x] A02 — `docs-generated/architecture.md` létrehozása  
  **Csereszöveg:** Új fájl — tartalmat lásd alább.

- [x] A03 — `docs-generated/CHANGELOG.md` létrehozása  
  **Csereszöveg:** Új fájl — tartalmat lásd alább.

- [x] A04 — `docs-generated/design-drift.md` létrehozása  
  **Csereszöveg:** Új fájl — tartalmat lásd alább.

- [x] A05 — `docs-generated/README.md` létrehozása  
  **Csereszöveg:** Új fájl — tartalmat lásd alább.

### B. Komponens README-k

- [ ] B01 — Gyökér `README.md` ellenőrzése: létezik, az `src/index.ts` és `src/auth.ts` modulokat leírja — nincs teendő (a gyökér README nem generált doksi, érintetlen marad).

- [x] C01 — `ds22-gate-check.py` futtatása — **PASS**

### D. Commit

- [x] D01 — `docs-generated/` mappa commitálása a ciklus branchére — **DONE** (0f0d2df)

---

## Drift-megállapítások (DS20)

Az LLD.md-vel való összevetés alapján azonosított eltérések:

| ID | LLD szándék | As-built megvalósítás | Ciklus |
|---|---|---|---|
| DRIFT-01 | LLD Node.js + TypeScript-ről „JS" környezetet ír (csak Node.js és Playwright) | Az implementáció TypeScript-et használ (`tsx` runtimetal, `tsconfig.json` beállításokkal) | cycle-01 |
| DRIFT-02 | LLD `src/auth.js` fájlnevet említ | Az implementáció `src/auth.ts` TypeScript fájlnevet használ (Roadmap cycle-01 komponens listájában is `auth.js` szerepel) | cycle-01 |
| DRIFT-03 | LLD `index.js` fájlnevet említ | Az implementáció `src/index.ts` fájlt használ | cycle-01 |

---

## Csereszövegek (teljes fájl-tartalmak)

### A01 — system-overview.md

```
<!-- DOCS-GENERATED: system-overview.md -->
<!-- Lefedve cycle-01-ig | Utolsó frissítés: 2026-07-23 | Gazdája: doc-sync (08) -->
<!-- FEJLÉC-SCOPE: A rendszer összes felhasználói/üzleti flow-ja és állapota (cycle-01 as-built állapot) -->

# Rendszer-áttekintés — ChatGPT Exporter

> Ez a dokumentum az **aktuálisan megvalósult** rendszer működési áttekintése.  
> Technikai build/ops részletek → [architecture.md](./architecture.md)  
> Változásnapló → [CHANGELOG.md](./CHANGELOG.md)  
> Terv ↔ megvalósítás eltérések → [design-drift.md](./design-drift.md)

---

## Mi ez a rendszer?

A **ChatGPT Exporter** egy Node.js parancssori eszköz, amely a ChatGPT (személyes és Team előfizetés) beszélgetések és projektek automatizált, strukturált kimentésére (exportálására) szolgál. A Playwright Chromium böngésző-automatizálást használ hibrid/API-alapú megközelítéssel: a bejelentkezett böngésző-munkamenetet felhasználva közvetlenül a ChatGPT belső `backend-api` végpontjait hívja a chatek letöltéséhez.

**Aktuális állapot (cycle-01):** Munkamenet-kezelés és interaktív bejelentkezés implementálva. A tényleges chat-exportálás a következő ciklusokban kerül megvalósításra.

---

## Képességek (as-built, cycle-01)

### 1. Konfiguráció betöltése

A script indításakor beolvassa a `config.json` fájlt a projekt gyökeréből.

| Paraméter | Típus | Alapértelmezés | Leírás |
|---|---|---|---|
| `backupDir` | string | `"./chatGTP-backup"` | A mentések célmappája |
| `maxChats` | number\|null | `null` | Max letöltendő chat (null = korlátlan) |
| `headless` | boolean | `true` | Háttér-futás engedélyezése |
| `authStatePath` | string | `"./auth_state.json"` | Munkamenet-fájl útvonala |

- Ha a `config.json` nem létezik, az alapértelmezett értékek érvényesek.
- Ha a `config.json` érvénytelen JSON, a script hibaüzenetet ír és exit code 1-gyel leáll.

### 2. Munkamenet-érvényesítés (Session Validation)

A script indításakor ellenőrzi, hogy az `authStatePath`-en lévő munkamenet érvényes-e.

```mermaid
flowchart TD
    A["Indítás"] --> B["config.json beolvasása"]
    B --> C{"auth_state.json létezik?"}
    C -- "Nem" --> D["Interaktív bejelentkezés"]
    C -- "Igen" --> E["Headless böngésző indítása mentett sessionnel"]
    E --> F["GET /api/auth/session"]
    F --> G{"session.user létezik?"}
    G -- "Igen" --> H["✅ Érvényes munkamenet"]
    G -- "Nem" --> D
    D --> I["Non-headless Chromium megnyitása\nchatgpt.com"]
    I --> J["Felhasználó belép manuálisan"]
    J --> K["URL figyelés + /api/auth/session polling"]
    K --> L{"Sikeres bejelentkezés?"}
    L -- "Igen" --> M["storageState() mentése → auth_state.json"]
    L -- "Időtúllépés (5 perc)" --> N["❌ Hiba: timeout, exit 1"]
    L -- "Böngésző bezárva" --> O["❌ Hiba: megszakítva, exit 1"]
    M --> P["✅ Mentett munkamenet"]
```

### 3. Interaktív bejelentkezés

Ha nincs érvényes munkamenet, a script non-headless Chromium böngészőt nyit meg a `https://chatgpt.com/` oldalon, és várakozik a manuális bejelentkezésre (max. 5 perc).

**Bot-detection bypass:**
- `--disable-blink-features=AutomationControlled` Chromium flag
- `--enable-automation` alapértelmezett arg eltávolítása
- Egyedi `userAgent` (Chrome 128, Linux x86_64)
- `navigator.webdriver` felülírása `undefined`-ra

**Sikeres bejelentkezés észlelése:** Az URL figyelése + `/api/auth/session` polling (1 másodpercenként). Ha `session.user` nem null → mentés.

### 4. Munkamenet-mentés

Sikeres interaktív bejelentkezés után a Playwright `context.storageState({ path: authStatePath })` API-val menti a sütik + local storage tartalmát az `auth_state.json` fájlba.

**`auth_state.json` struktúra:**
```json
{
  "cookies": [{ "name": "__Secure-next-auth.session-token", "value": "...", "domain": "chatgpt.com", ... }],
  "origins": [{ "origin": "https://chatgpt.com", "localStorage": [{ "name": "...", "value": "..." }] }]
}
```

---

## Állapotmodell

```mermaid
stateDiagram-v2
    [*] --> KonfigurációcBetöltés
    KonfigurációcBetöltés --> MunkamenetEllenaőrzés
    MunkamenetEllenaőrzés --> ÉrvényesMunkamenet: auth_state.json érvényes
    MunkamenetEllenaőrzés --> InteraktívBejelentkezés: auth_state.json hiányzik vagy lejárt
    InteraktívBejelentkezés --> MunkamenetMentés: sikeres bejelentkezés
    InteraktívBejelentkezés --> Hiba: timeout vagy böngésző bezárva
    MunkamenetMentés --> ÉrvényesMunkamenet
    ÉrvényesMunkamenet --> [*]: folytatás (cycle-02+)
    Hiba --> [*]
```

---

## Endpoint-leltár (belső API, cycle-01)

| Endpoint | Metódus | Cél | Forrás |
|---|---|---|---|
| `/api/auth/session` | GET | Munkamenet érvényesítése (session.user ellenőrzés) | `src/auth.ts` |

> A ChatGPT `backend-api` végpontok (chat-letöltés, projektek) a következő ciklusokban kerülnek bevezetésre.

---

## Ismert korlátok (cycle-01)

- A tényleges chat-exportálás (letöltés, Markdown konverzió) még nincs megvalósítva.
- A `src/index.ts` jelenleg csak a hitelesítést végzi el; a backup-koordináció a Cycle 02+ ciklusokban kerül hozzáadásra.
```

### A02 — architecture.md

```
<!-- DOCS-GENERATED: architecture.md -->
<!-- Lefedve cycle-01-ig | Utolsó frissítés: 2026-07-23 | Gazdája: doc-sync (08) -->
<!-- FEJLÉC-SCOPE: A rendszer felépítése és üzemeltetése (build, komponensek, deployment, ops) -->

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
| **Auth modul** | `src/auth.ts` | Munkamenet-érvényesítés, interaktív bejelentkezés, session mentés |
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
| E2E | `test/e2e/` | Playwright (Vitest-ben) | route interceptorokkal mockolt ChatGPT |

**E2E mock-stratégia:** A `test/e2e/auth-session.test.ts` Playwright `page.route()` interceptorokkal szimulálja a `/api/auth/session` végpont válaszait (érvényes session, 401, stb.), így valódi hálózati kapcsolat nélkül tesztelhetők az auth flow-k.

**Segéd runner script:** `test/e2e/cycle-01-auth-session.sh` — teljes E2E tesztcsomag futtatásához.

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
```

### A03 — CHANGELOG.md

```
<!-- DOCS-GENERATED: CHANGELOG.md -->
<!-- Gazdája: doc-sync (08) — Inkrementálisan bővül ciklusonként -->

# CHANGELOG — ChatGPT Exporter

---

## [cycle-01] — Munkamenet-kezelés és interaktív bejelentkezés (2026-07-23)

### Új funkciók

- **Konfiguráció-betöltés** (`src/index.ts` — `loadConfig()`):  
  A `config.json` fájl beolvasása indításkor; alapértelmezett értékek, ha a fájl hiányzik; kivétel érvénytelen JSON esetén.

- **Munkamenet-érvényesítés** (`src/auth.ts` — `validateSession()`):  
  Az `auth_state.json` betöltése headless Playwright kontextusba; a ChatGPT `/api/auth/session` végpont lekérdezése; `session.user` ellenőrzése.

- **Interaktív bejelentkezés** (`src/auth.ts` — `runInteractiveLogin()`):  
  Non-headless Chromium megnyitása; URL + session polling; `context.storageState()` mentése az `auth_state.json`-ba; 5 perces timeout.

- **Bot-detection bypass:**  
  `--disable-blink-features=AutomationControlled`, `--enable-automation` eltávolítása, egyedi Chrome 128 userAgent, `navigator.webdriver = undefined`.

- **CLI belépési pont** (`src/index.ts` — `main()`):  
  Konfiguráció betöltése és az auth modul meghívása; hibakezelés és `process.exit(1)`.

### Tesztek

- `test/unit/config.test.ts` — Konfiguráció betöltés unit tesztek (Vitest).
- `test/e2e/auth-session.test.ts` — Playwright E2E tesztek route interceptorokkal (érvényes session, hiányzó session, lejárt session, timeout, böngésző-bezárás).
- `test/e2e/cycle-01-auth-session.sh` — Teljes E2E tesztcsomag runner.

### Konfigurációs fájlok (új)

- `package.json`, `tsconfig.json`, `config.json`, `.gitignore`

### Dokumentáció (új)

- `README.md` — Projekt README (telepítés, konfiguráció, futtatás)
- `docs-generated/` — Generált dokumentációs mappa (bootstrap)
```

### A04 — design-drift.md

```
<!-- DOCS-GENERATED: design-drift.md -->
<!-- Gazdája: doc-sync (08) — A terv ↔ as-built eltérések nyilvántartása -->
<!-- FONTOS: Eltérések soha nem törlődnek — megszűnt eltérés a "Lezárt eltérések" szekcióba kerül -->

# Design Drift — ChatGPT Exporter

> Ez a dokumentum az LLD/HLD szándék és az aktuálisan megvalósult rendszer közötti **dokumentált eltéréseket** tartalmazza.  
> Forrás-hierarchia: [LLD.md](../LLD.md) (3. szint — szándék/kontextus)

---

## Aktív eltérések

### DRIFT-01 — TypeScript használata (tervezett JS-sel szemben)

| Mező | Érték |
|---|---|
| **Ciklus** | cycle-01 |
| **LLD/Roadmap szándék** | A Roadmap és az LLD Node.js + Playwright megközelítést ír le, az érintett komponenseket `.js` kiterjesztéssel nevezi meg (`src/auth.js`, `index.js`) |
| **As-built megvalósítás** | Az implementáció TypeScript-et használ (`.ts` kiterjesztésű fájlok, `tsconfig.json`, `tsx` runtime, `typescript` devDependency) |
| **Indoklás** | A conventions.md tech stack szekciója TypeScript-et ír (`TypeScript`), ez a mérvadó; az LLD/Roadmap fájlnév-hivatkozásai (`.js`) pontatlanak |
| **Státusz** | Aktív — a következő ciklusok is TypeScript-et használnak |

### DRIFT-02 — Komponens fájlnevek (.ts vs .js)

| Mező | Érték |
|---|---|
| **Ciklus** | cycle-01 |
| **LLD/Roadmap szándék** | `src/auth.js`, `index.js` fájlneveket említ |
| **As-built megvalósítás** | `src/auth.ts`, `src/index.ts` |
| **Indoklás** | DRIFT-01 következménye; TypeScript konvenciónak megfelelő |
| **Státusz** | Aktív — a konvencióhoz igazodott megnevezés |

---

## Lezárt eltérések

_(Jelenleg nincsenek lezárt eltérések.)_
```

### A05 — README.md (mappa-index)

```
<!-- DOCS-GENERATED: docs-generated/README.md -->
<!-- Gazdája: doc-sync (08) — A docs-generated/ mappa indexe/manifesztje -->

# docs-generated/ — Generált dokumentáció

Ez a mappa a ChatGPT Exporter projekt **automatikusan karbantartott** dokumentációit tartalmazza. A fájlokat a `doc-sync` (08) fázis generálja és frissíti ciklusonként.

> ⚠️ **Ne szerkeszd manuálisan** — a tartalom a következő doc-sync futáskor felülíródhat.

---

## Fájlok

| Fájl | Leírás |
|---|---|
| [system-overview.md](./system-overview.md) | As-built működési áttekintés: képességek, flow-k, állapotmodell, endpoint-leltár |
| [architecture.md](./architecture.md) | Hogyan épül/fut: komponensek, tech stack, build, deployment, adatfolyam |
| [CHANGELOG.md](./CHANGELOG.md) | Inkrementális, ciklusonkénti változásnapló |
| [design-drift.md](./design-drift.md) | A terv (LLD/HLD) és az as-built megvalósítás közötti dokumentált eltérések |
| [README.md](./README.md) | Ez a fájl — a mappa indexe/manifesztje |
```
