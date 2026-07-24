# Doc-sync Plan — Cycle 02

**Státusz:** `Kész`

## Doc-sync plan javaslat

- [x] `docs-generated/system-overview.md` — reconciliation — Állapot/képességek frissítése és `/backend-api/conversation/<id>` endpoint hozzáadása (scope: API lekérdezés, végpontok).
- [x] `docs-generated/architecture.md` — reconciliation — `api-client.ts` és az új `launchAuthenticatedBrowser` funkció felvétele (scope: komponensek, architektúra).
- [x] `docs-generated/CHANGELOG.md` — reconciliation — A cycle-02 fejlesztéseinek dokumentálása (scope: verziókövetés).
- [x] `docs-generated/design-drift.md` — reconciliation — A `temp/test-fetch.ts` eltérés felvezetése (scope: konvenciók és eltérések).
- [x] `docs-generated/README.md` — reconciliation — Coverage marker bump.

## Csereszövegek

### docs-generated/system-overview.md — fejlec
**Lecserélendő (jelenlegi):**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-01-ig | **Utolsó frissítés:** cycle-01
```
**Új szöveg:**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-02-ig | **Utolsó frissítés:** cycle-02
```

### docs-generated/system-overview.md — aktualis-allapot
**Lecserélendő (jelenlegi):**
```
**Aktuális állapot (cycle-01):** Munkamenet-kezelés és interaktív bejelentkezés implementálva. A tényleges chat-exportálás a következő ciklusokban kerül megvalósításra.
```
**Új szöveg:**
```
**Aktuális állapot (cycle-02):** Munkamenet-kezelés és egyedi chatek JSON exportálása (`api-client.ts`) implementálva.
```

### docs-generated/system-overview.md — kepessegek-kibovites
**Lecserélendő (jelenlegi):**
```
**`auth_state.json` struktúra:**
```json
{
  "cookies": [{ "name": "__Secure-next-auth.session-token", "value": "...", "domain": "chatgpt.com", "..." : "..." }],
  "origins": [{ "origin": "https://chatgpt.com", "localStorage": [{ "name": "...", "value": "..." }] }]
}
```
```
**Új szöveg:**
```
**`auth_state.json` struktúra:**
```json
{
  "cookies": [{ "name": "__Secure-next-auth.session-token", "value": "...", "domain": "chatgpt.com", "..." : "..." }],
  "origins": [{ "origin": "https://chatgpt.com", "localStorage": [{ "name": "...", "value": "..." }] }]
}
```

### 5. Chat JSON letöltése

A `src/api-client.ts` modullal egy adott beszélgetés ID alapján közvetlenül meghívja a `/backend-api/conversation/<id>` végpontot a hitelesített böngésző-munkamenetet felhasználva.
A kapott nyers JSON adatok a beállított `backupDir` alapján a `chats/workdir/<id>.json` fájlba kerülnek elmentésre.
```

### docs-generated/system-overview.md — endpoint-leltar
**Lecserélendő (jelenlegi):**
```
## Endpoint-leltár (belső API, cycle-01)

| Endpoint | Metódus | Cél | Forrás |
|---|---|---|---|
| `/api/auth/session` | GET | Munkamenet érvényesítése (session.user ellenőrzés) | `src/auth.ts` |

> A ChatGPT `backend-api` végpontok (chat-letöltés, projektek) a következő ciklusokban kerülnek bevezetésre.
```
**Új szöveg:**
```
## Endpoint-leltár (belső API, cycle-02)

| Endpoint | Metódus | Cél | Forrás |
|---|---|---|---|
| `/api/auth/session` | GET | Munkamenet érvényesítése | `src/auth.ts` |
| `/backend-api/conversation/<id>` | GET | Egyedi chat JSON adatok lekérése | `src/api-client.ts` |
```

### docs-generated/architecture.md — fejlec
**Lecserélendő (jelenlegi):**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-01-ig | **Utolsó frissítés:** cycle-01
```
**Új szöveg:**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-02-ig | **Utolsó frissítés:** cycle-02
```

### docs-generated/architecture.md — komponensek
**Lecserélendő (jelenlegi):**
```
| **CLI belépési pont** | `src/index.ts` | Konfiguráció betöltése, auth modul meghívása, `main()` |
| **Auth modul** | `src/auth.ts` | Munkamenet-érvényesítés, interaktív bejelentkezés, session mentés |
| **Konfiguráció** | `config.json` | Futási paraméterek (backupDir, maxChats, headless, authStatePath) |
| **Munkamenet-állapot** | `auth_state.json` | Playwright storageState (sütik + local storage) — gitignore-ban |
```
**Új szöveg:**
```
| **CLI belépési pont** | `src/index.ts` | Konfiguráció betöltése, auth modul meghívása, `main()` |
| **Auth modul** | `src/auth.ts` | Munkamenet-érvényesítés, interaktív bejelentkezés, session mentés, auth böngésző indítás |
| **API Kliens** | `src/api-client.ts` | A ChatGPT backend API meghívása és JSON fájlok mentése |
| **Konfiguráció** | `config.json` | Futási paraméterek (backupDir, maxChats, headless, authStatePath) |
| **Munkamenet-állapot** | `auth_state.json` | Playwright storageState (sütik + local storage) — gitignore-ban |
```

### docs-generated/architecture.md — komponens-reszletek
**Lecserélendő (jelenlegi):**
```
### `src/auth.ts`
- `handleAuthentication(config, timeoutMs?)`: Orchestrátor — `validateSession()` → ha érvényes, kész; ha nem, `runInteractiveLogin()`.
- `validateSession(authStatePath, headless)`: `auth_state.json` betöltése headless Playwright kontextusba, `/api/auth/session` fetch, `session.user` ellenőrzés.
- `runInteractiveLogin(authStatePath, timeoutMs)`: Non-headless Playwright indítás, URL + session polling, `context.storageState()` mentés.
```
**Új szöveg:**
```
### `src/auth.ts`
- `handleAuthentication(config, timeoutMs?)`: Orchestrátor — `validateSession()` → ha érvényes, kész; ha nem, `runInteractiveLogin()`.
- `validateSession(authStatePath, headless)`: `auth_state.json` betöltése headless Playwright kontextusba, `/api/auth/session` fetch, `session.user` ellenőrzés.
- `runInteractiveLogin(authStatePath, timeoutMs)`: Non-headless Playwright indítás, URL + session polling, `context.storageState()` mentés.
- `launchAuthenticatedBrowser(config)`: Hitelesített Playwright kontextus indítása a meglévő állapottal a későbbi API hívásokhoz.

### `src/api-client.ts`
- `fetchConversation(page, conversationId)`: Böngésző kontextusában hívja meg a `/backend-api/conversation/<id>` végpontot, lekérve a tokent/sessiont.
- `saveConversationJson(backupDir, conversationId, data)`: A nyers adatokat kimenti a `chats/workdir/` könyvtárba.
```

### docs-generated/CHANGELOG.md — fejlec
**Lecserélendő (jelenlegi):**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-01-ig | **Utolsó frissítés:** cycle-01
```
**Új szöveg:**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-02-ig | **Utolsó frissítés:** cycle-02
```

### docs-generated/CHANGELOG.md — uj-ciklus
**Lecserélendő (jelenlegi):**
```
## [cycle-01] — Munkamenet-kezelés és interaktív bejelentkezés (2026-07-23)
```
**Új szöveg:**
```
## [cycle-02] — API kliens és egyedi csevegés lekérdezése (2026-07-23)

### Új funkciók

- **API Kliens** (`src/api-client.ts`):
  Böngésző-kontextuson belüli API hívás (`fetchConversation`), amely kinyeri a munkamenet adatait és eléri a `/backend-api/conversation/<id>` végpontot.
- **JSON Adatmentés** (`src/api-client.ts` — `saveConversationJson`):
  A nyers JSON válasz mentése a `${backupDir}/chats/workdir/<id>.json` fájlba.
- **Hitelesített böngésző indítás** (`src/auth.ts` — `launchAuthenticatedBrowser`):
  Egy `page` kontextust szolgáltat a további lekérdezésekhez.

### Tesztek

- Vitest integration tesztek a kliensre Playwright route mockkal.
- `temp/test-fetch.ts` a funkció kísérleti manuális tesztelésére.

---

## [cycle-01] — Munkamenet-kezelés és interaktív bejelentkezés (2026-07-23)
```

### docs-generated/design-drift.md — fejlec
**Lecserélendő (jelenlegi):**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-01-ig | **Utolsó frissítés:** cycle-01
```
**Új szöveg:**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-02-ig | **Utolsó frissítés:** cycle-02
```

### docs-generated/design-drift.md — uj-drift
**Lecserélendő (jelenlegi):**
```
---

## Lezárt eltérések
```
**Új szöveg:**
```
### DRIFT-03 — Kísérleti teszt szkript a `temp/` mappában

| Mező | Érték |
|---|---|
| **Ciklus** | cycle-02 |
| **LLD/Roadmap szándék** | Csak tesztek (`test/`) és forráskód (`src/`) vannak definiálva az alapstruktúrában |
| **As-built megvalósítás** | Kísérleti és manuális tesztszkriptek a `temp/` mappában (pl. `temp/test-fetch.ts`) kaptak helyet |
| **Indoklás** | Fejlesztési kényelem és elkülönítés az éles kódtól/tesztektől a cikluson belül |
| **Státusz** | Aktív — amíg ezek a skriptek kivezetésre vagy refaktorálásra nem kerülnek |

---

## Lezárt eltérések
```

### docs-generated/README.md — fejlec
**Lecserélendő (jelenlegi):**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-01-ig | **Utolsó frissítés:** cycle-01
```
**Új szöveg:**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-02-ig | **Utolsó frissítés:** cycle-02
```

## Doc-sync kérdésjavaslatok

Nincs.

## DS22 kapu-leltár

**Átnevezések:** N/A
**Ábrák:** N/A
**Mappa-index:** system-overview.md, architecture.md, CHANGELOG.md, design-drift.md, README.md
**Coverage-marker:** `system-overview.md`, `architecture.md`, `CHANGELOG.md`, `design-drift.md`, `README.md` (cycle-01 -> cycle-02)
**Feltételes API-check:** N/A (ChatGPT backend nem rendelkezik deklarált specifikációval)
