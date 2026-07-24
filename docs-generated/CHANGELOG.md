**Gazdája:** doc-sync (08) | **Lefedve:** cycle-02-ig | **Utolsó frissítés:** cycle-02


# CHANGELOG — ChatGPT Exporter

---

## [cycle-02] — API kliens és egyedi csevegés lekérdezése (2026-07-23)

### Új funkciók

- **API Kliens** (`src/api-client.ts`):
  Böngésző-kontextuson belüli API hívás (`fetchConversation`), amely kinyeri a munkamenet adatait és eléri a `/backend-api/conversation/<id>` végpontot.
- **JSON Adatmentés** (`src/api-client.ts` — `saveConversationJson`):
  A nyers JSON válasz mentése a `${backupDir}/chats/workdir/<id>.json` fájlba.
- **Hitelesített böngésző indítás** (`src/auth.ts` — `launchAuthenticatedBrowser`):
  Egy `page` kontextust szolgáltat a további lekérdezésekhez.

### Tesztek

- Vitest integrációs tesztek a kliensre Playwright route mockgal (`test/integration/api-client.test.ts`).
- `temp/test-fetch.ts` a funkció kísérleti manuális tesztelésére.
- Vitest E2E tesztek a teljes lekérési és mentési folyamatra (`test/e2e/api-client.test.ts`).
- `test/e2e/cycle-02-api-client.sh` futtató script az E2E tesztekhez.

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
