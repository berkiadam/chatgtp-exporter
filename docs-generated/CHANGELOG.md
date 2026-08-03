**Gazdája:** doc-sync (08) | **Lefedve:** cycle-05-ig | **Utolsó frissítés:** cycle-05 (2026-08-03)


# CHANGELOG — ChatGPT Exporter

---

## [cycle-05] — Csatolmányok letöltése és beágyazása (2026-08-03)

### Új funkciók

- **Csatolmány felismerés és Markdown beágyazás** (`src/markdown-converter.ts`):
  Felismeri az üzenetekhez csatolt képeket és fájlokat (`image_asset_pointer`, `file_asset_pointer`). Relatív hivatkozásokat hoz létre a Markdown fájlban (kép beágyazás `![]()` vagy sima link `[]()`). Elkészíti a csatolmány letöltési sort (queue). Névütközés elkerülésének érdekében egyedi utótagot fűz a fájlnevekhez.
- **Csatolmány API végpontok** (`src/api-client.ts`):
  Új hívások a `/backend-api/files/download/{id}` eléréséhez a Playwright kontextuson belül, majd a bináris tartalmak base64 kódolású áthozásához a Node.js futtatókörnyezetbe.
- **Bináris fájlkezelés és caching** (`src/file-manager.ts`):
  Letöltött csatolmányok lemezre mentése a megfelelő projekt vagy chat `attachments/` alkönyvtárába sorszámozva és sanitizálva. Beépült egy létezésellenőrzés (cache hit), amivel a már letöltött fájlok letöltését átugorja a script.
- **Letöltési orchestrator és rate-limit védelem** (`src/backup.ts`):
  A mentési folyamat során a queue feldolgozása egyesével. Sikertelen letöltés esetén (pl. 429 vagy 404 hálózat) max. 3 exponenciális backoff kísérlet (2s, 4s, 8s). A letöltések között 1-2 másodperces randomizált jitter várakozás került bevezetésre.

### Tesztek

- Szimulált E2E teszt csatolmányos chatek exportjára és cache/skip működésére (`test/e2e/attachments-export.test.ts`).
- Valós, éles session ellenőrzést vizsgáló E2E/szanitás teszt és script a valós működés ellenőrzésére (`test/e2e/real-session.test.ts`).

---

## [cycle-04] — Workspace projektek és projekt csevegések exportálása (2026-07-28)

### Új funkciók

- **Projekt-export** (`src/backup.ts` — `exportProjects`):
  Workspace/Team projektek listázása és projekt-specifikus csevegések exportálása a személyes csevegések előtt. A mentett projekt-chat ID-k kizárásra kerülnek a személyes chat exportból (duplikáció elkerülése).
- **Projekt API végpontok** (`src/api-client.ts` — `fetchProjectsPage`, `fetchProjectConversationsPage`):
  A `/backend-api/gizmos/snorlax/sidebar` végpont lekérdezi az összes workspace projektet (lapozással, `owned_only=true`, `limit=100`, a 09-review Must Fix javítás után a spec.md-nek megfelelően). A `/backend-api/gizmos/<id>/conversations` végpont lekérdezi egy adott projekt csevegéseit (`owned_only=true`, `limit=100`).
- **Projekt fájlkezelés** (`src/file-manager.ts` — `backupExistingProjects`, `saveProjectMarkdownChat`):
  A projekt csevegések a `projects/<projektmappa>/` mappába kerülnek, sorszámozva. Névütközés esetén `<név>-<id>` formátum.
- **Session token caching** (`src/api-client.ts` — `getSession`):
  A `/api/auth/session` végpont eredménye Node.js oldali `WeakMap`-ban cachelve — lapnkénti egyszeri lekérdezés az összes API függvénynél.
- **Rate-limit throttling** (`src/backup.ts` — `getRandomDelayMs`, `delayWithCountdown`):
  Véletlenszerű 20/25/30/35 másodperces várakozás minden API hívás között, projektek között és lapozások között is. Visszaszámlálás a konzolon.
- **Exponenciális backoff** (`src/backup.ts` — `fetchConversationWithRetry`):
  429 Too Many Requests esetén exponenciálisan növekvő várakozás (30s → 300s, max 5 kísérlet). Globális session-szintű backoff állapot (`globalBackoffDelayMs`).

### Tesztek

- Integrációs tesztek a projekt API végpontokra (`test/integration/api-client.test.ts` — `fetchProjectsPage`, `fetchProjectConversationsPage`).
- E2E teszt a teljes projekt-export folyamatra szimulált API-val (`test/e2e/project-chat-export.test.ts`).

---

## [cycle-03] — Személyes csevegések exportálása és Markdown mentés (2026-07-24)

### Új funkciók

- **Csevegéslista letöltés** (`src/api-client.ts` — `fetchConversationsPage`):
  Lekéri a ChatGPT sidebar-on látható csevegések listáját lapozható formában.
- **Markdown konverziós motor** (`src/markdown-converter.ts`):
  Bejárja a csevegés JSON gráf aktív ágát, kiszűri a user/assistant üzeneteket, a csatolmányokat helyőrzővel jelöli, YAML frontmattert generál, és normalizálja/tisztítja a fájlneveket.
- **Fájl- és biztonsági mentés kezelés** (`src/file-manager.ts`):
  Rotálja a korábbi mentéseket egy időbélyeggel ellátott alkönyvtárba a chats/ backup mappán belül, és a chatek mentésekor sorszámozott formátumot használ (pl. `001-cím.md`).
- **Koordináció és Throttling** (`src/backup.ts`):
  Összefogja az exportfolyamatot, lapoz, rate-limit elkerüléséhez 1000 ms várakozást tart, kezeli a nem-kritikus hibákat, hitelesítési hibák esetén interaktív re-auth folyamatot indít.
- **CLI integráció** (`src/index.ts`):
  Integrálja az exportfolyamatot, kiírja a letöltött/sikeres/sikertelen csevegések darabszámát a futás végén.

### Tesztek

- Unit tesztek a markdown konverterre (`test/unit/markdown-converter.test.ts`) és a fájlkezelőre (`test/unit/file-manager.test.ts`).
- Integrációs tesztek az export coordinatorra mock API válaszokkal (`test/integration/backup.test.ts`).
- CLI E2E teszt a teljes hitelesített-letöltő-mentő folyamatra szimulált API-val (`test/e2e/personal-chat-export.test.ts`).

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
