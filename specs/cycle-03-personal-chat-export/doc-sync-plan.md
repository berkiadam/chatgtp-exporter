# Cycle 03: Csevegéslista lekérése és személyes chatek mentése Markdown formátumban — Doc-sync plan

## Doc-sync plan javaslat

- [x] docs-generated/README.md — reconciliation — Fejléc coverage marker frissítése (scope: docs-generated)
- [x] docs-generated/system-overview.md — reconciliation — Fejléc marker, jelenlegi állapot frissítése, új képességek (csevegéslista, markdown konverter, fájlmentés) bevezetése, állapotmodell diagram és endpoint leltár frissítése, korlátok módosítása (scope: system-overview)
- [x] docs-generated/architecture.md — reconciliation — Fejléc marker, új komponensek (markdown-converter, file-manager, backup) bevezetése a táblázatba és a leírásokba, tesztelési architektúra táblázat és mock-stratégia frissítése, adatfolyam szekvencia diagram kiterjesztése az export folyamattal (scope: architecture)
- [x] docs-generated/CHANGELOG.md — reconciliation — Fejléc marker frissítése, cycle-03 bejegyzés beillesztése az új funkciókkal és tesztekkel (scope: changelog)
- [x] docs-generated/design-drift.md — reconciliation — Fejléc marker frissítése (scope: design-drift)

## Csereszövegek

### docs-generated/README.md — fejléc
**Lecserélendő (jelenlegi):**
```markdown
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-02-ig | **Utolsó frissítés:** cycle-02
```
**Új szöveg:**
```markdown
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-03-ig | **Utolsó frissítés:** cycle-03
```

### docs-generated/system-overview.md — fejléc
**Lecserélendő (jelenlegi):**
```markdown
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-02-ig | **Utolsó frissítés:** cycle-02
```
**Új szöveg:**
```markdown
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-03-ig | **Utolsó frissítés:** cycle-03
```

### docs-generated/system-overview.md — jelenlegi állapot
**Lecserélendő (jelenlegi):**
```markdown
**Aktuális állapot (cycle-02):** Munkamenet-kezelés és egyedi chatek JSON exportálása (`api-client.ts`) implementálva.
```
**Új szöveg:**
```markdown
**Aktuális állapot (cycle-03):** Személyes csevegések automatizált exportálása Markdown formátumba, rotációs mentéssel és címsanitációval.
```

### docs-generated/system-overview.md — képességek folytatása, állapotmodell és endpoint leltár
**Lecserélendő (jelenlegi):**
```markdown
### 5. Chat JSON letöltése

A `src/api-client.ts` modullal egy adott beszélgetés ID alapján közvetlenül meghívja a `/backend-api/conversation/<id>` végpontot a hitelesített böngésző-munkamenetet felhasználva.
A kapott nyers JSON adatok a beállított `backupDir` alapján a `chats/workdir/<id>.json` fájlba kerülnek elmentésre.

```mermaid
graph TD
    A["Munkamenet betöltése"] --> B["api-client.ts: fetchConversation"]
    B --> C{"Sikeres lekérés?\nGET /backend-api/conversation/<id>"}
    C -- "① Igen (200 OK)" --> D["Nyers JSON mentése lemezre\nchats/workdir/<id>.json"]
    C -- "② Nem (401/403/404/5xx)" --> E["Hiba logolása és leállás\n(nincs végtelen retry hurok)"]
```

---

## Állapotmodell

```mermaid
stateDiagram-v2
    [*] --> KonfiguracioBetoltes
    KonfiguracioBetoltes --> MunkamenetEllenorzes
    MunkamenetEllenorzes --> ErvenyesMunkamenet : auth_state.json érvényes
    MunkamenetEllenorzes --> InteraktivBejelentkezes : auth_state.json hiányzik vagy lejárt
    InteraktivBejelentkezes --> MunkamenetMentes : sikeres bejelentkezés
    InteraktivBejelentkezes --> Hiba : timeout vagy böngésző bezárva
    MunkamenetMentes --> ErvenyesMunkamenet
    ErvenyesMunkamenet --> [*] : folytatás (cycle-02+)
    Hiba --> [*]
```

---

## Endpoint-leltár (belső API, cycle-02)

| Endpoint | Metódus | Cél | Forrás |
|---|---|---|---|
| `/api/auth/session` | GET | Munkamenet érvényesítése | `src/auth.ts` |
| `/backend-api/conversation/<id>` | GET | Egyedi chat JSON adatok lekérése | `src/api-client.ts` |

---

## Ismert korlátok (cycle-02)

- A csevegések listájának lekérése és a Markdown formátumba konvertálás még nem megvalósított (Cycle 03+).
- A `src/index.ts` jelenleg csak a hitelesítést végzi el; a teljes backup folyamat koordinációja a későbbi ciklusokban kerül átvezetésre az éles belépési pontba.
```
**Új szöveg:**
```markdown
### 5. Chat JSON letöltése

A `src/api-client.ts` modullal egy adott beszélgetés ID alapján közvetlenül meghívja a `/backend-api/conversation/<id>` végpontot a hitelesített böngésző-munkamenetet felhasználva.
A kapott nyers JSON adatok a beállított `backupDir` alapján a `chats/workdir/<id>.json` fájlba kerülnek elmentésre.

```mermaid
graph TD
    A["Munkamenet betöltése"] --> B["api-client.ts: fetchConversation"]
    B --> C{"Sikeres lekérés?\nGET /backend-api/conversation/<id>"}
    C -- "① Igen (200 OK)" --> D["Nyers JSON mentése lemezre\nchats/workdir/<id>.json"]
    C -- "② Nem (401/403/404/5xx)" --> E["Hiba logolása és leállás\n(nincs végtelen retry hurok)"]
```

### 6. Csevegéslista lekérése

A hitelesített `GET /backend-api/conversations` kéréssel a script lekéri a csevegések listáját lapozással (alapértelmezett limit: 28). A `maxChats` konfiguráció határozza meg a mentendő csevegések felső korlátját.

### 7. Markdown konvertálás

A ChatGPT JSON gráfjából az aktív ág kerül kinyerésre (a `current_node`-tól a szülőkön visszafelé a gyökérig, majd időrendbe állítva). Csak a `user` és `assistant` üzeneteket mentjük, a csatolmányokat pedig helyőrzőkkel (`[Csatolmány: <id_vagy_nev>]`) jelöljük. A frontmatter YAML fejlécet tartalmaz: `conversation_id`, `created_at` (ISO formátumban), és `model` adatokkal.

### 8. Rotációs biztonsági mentés és fájlmentés

A folyamat indításakor a korábbi mentéseket a `chats/` gyökeréből átmozgatjuk a `chats/backup/<YYYY-MM-DD_HH-mm-ss>/` helyi időbélyeges mappába. Az új exportok sorszámozva (pl. `001-vilagos-porkolesu-kavek.md`) kerülnek mentésre, a fájlneveket sanitizálva (tiltott karakterek kiszűrése, lowercase és ékezetmentesítés).

---

## Állapotmodell

```mermaid
stateDiagram-v2
    [*] --> KonfiguracioBetoltes
    KonfiguracioBetoltes --> MunkamenetEllenorzes
    MunkamenetEllenorzes --> ErvenyesMunkamenet : auth_state.json érvényes
    MunkamenetEllenorzes --> InteraktivBejelentkezes : auth_state.json hiányzik vagy lejárt
    InteraktivBejelentkezes --> MunkamenetMentes : sikeres bejelentkezés
    InteraktivBejelentkezes --> Hiba : timeout vagy böngésző bezárva
    MunkamenetMentes --> ErvenyesMunkamenet
    ErvenyesMunkamenet --> BiztonsagiMentesRotacio
    BiztonsagiMentesRotacio --> CsevegeslistaLekeres
    CsevegeslistaLekeres --> CsevegesekExportjaLoop
    state CsevegesekExportjaLoop {
        [*] --> APIKeres
        APIKeres --> MarkdownKonvertalas : sikeres (200 OK)
        APIKeres --> HibaNaplozas : egyedi lekérési/írási hiba
        MarkdownKonvertalas --> FajlMentes
        FajlMentes --> VarakozasThrottling
        VarakozasThrottling --> [*] : maxChats elérése vagy lista vége
        HibaNaplozas --> [*] : folytatás a következővel
    }
    CsevegesekExportjaLoop --> FutasiOsszegzes
    FutasiOsszegzes --> [*]
    Hiba --> [*]
```

---

## Endpoint-leltár (belső API, cycle-03)

| Endpoint | Metódus | Cél | Forrás |
|---|---|---|---|
| `/api/auth/session` | GET | Munkamenet érvényesítése | `src/auth.ts` |
| `/backend-api/conversations` | GET | Csevegéslista lekérése lapozással | `src/api-client.ts` |
| `/backend-api/conversation/<id>` | GET | Egyedi chat JSON adatok lekérése | `src/api-client.ts` |

---

## Ismert korlátok (cycle-03)

- A projektek és a hozzájuk tartozó csevegések exportálása még nem megvalósított (Cycle 04).
- A csatolmányok letöltése és beágyazása még nem támogatott (Cycle 05).
- Az inkrementális mentés (csak a változások letöltése) és az automatikus retry még nem támogatott (Cycle 06).
```

### docs-generated/architecture.md — fejléc
**Lecserélendő (jelenlegi):**
```markdown
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-02-ig | **Utolsó frissítés:** cycle-02
```
**Új szöveg:**
```markdown
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-03-ig | **Utolsó frissítés:** cycle-03
```

### docs-generated/architecture.md — Komponensek
**Lecserélendő (jelenlegi):**
```markdown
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
```
**Új szöveg:**
```markdown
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
```

### docs-generated/architecture.md — Tesztelési architektúra és adatfolyam
**Lecserélendő (jelenlegi):**
```markdown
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
**Új szöveg:**
```markdown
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

### docs-generated/CHANGELOG.md — fejléc
**Lecserélendő (jelenlegi):**
```markdown
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-02-ig | **Utolsó frissítés:** cycle-02
```
**Új szöveg:**
```markdown
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-03-ig | **Utolsó frissítés:** cycle-03
```

### docs-generated/CHANGELOG.md — cycle-03 bejegyzés
**Lecserélendő (jelenlegi):**
```markdown
# CHANGELOG — ChatGPT Exporter

---

## [cycle-02] — API kliens és egyedi csevegés lekérdezése (2026-07-23)
```
**Új szöveg:**
```markdown
# CHANGELOG — ChatGPT Exporter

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
```

### docs-generated/design-drift.md — fejléc
**Lecserélendő (jelenlegi):**
```markdown
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-02-ig | **Utolsó frissítés:** cycle-02
```
**Új szöveg:**
```markdown
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-03-ig | **Utolsó frissítés:** cycle-03
```

## Doc-sync kérdésjavaslatok

Nincs.

## DS22 kapu-leltár

**Átnevezések:** N/A
**Ábrák:**
- spec.md (12-21. sorok) -> docs-generated/system-overview.md
- spec.md (23-38. sorok) -> docs-generated/system-overview.md
**Mappa-index:**
- docs-generated/README.md
- docs-generated/system-overview.md
- docs-generated/architecture.md
- docs-generated/CHANGELOG.md
- docs-generated/design-drift.md
**Coverage-marker:**
- docs-generated/README.md (cycle-03-ra bumpolva)
- docs-generated/system-overview.md (cycle-03-ra bumpolva)
- docs-generated/architecture.md (cycle-03-ra bumpolva)
- docs-generated/CHANGELOG.md (cycle-03-ra bumpolva)
- docs-generated/design-drift.md (cycle-03-ra bumpolva)
**Feltételes API-check:** skip - nincs deklarált API-leíró a conventions.md-ben.
