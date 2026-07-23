**Gazdája:** doc-sync (08) | **Lefedve:** cycle-01-ig | **Utolsó frissítés:** cycle-01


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
