# Cycle 04: Projektek és projekt-specifikus chatek mentése — Doc-sync terv

**Ciklus:** cycle-04-project-chat-export  
**Fázis:** 08-doc-sync  
**Ág:** inkrementális (system-overview.md létezik)

---

## Doc-sync plan

- [x] docs-generated/system-overview.md — reconciliation — fejléc marker bump + „Aktuális állapot" frissítése + „Projekt exportálás" képesség (9. pont) hozzáadása + állapotmodell frissítése projektexporttal + endpoint-leltár bővítése + Ismert korlátok frissítése (scope: projekt-export flow, állapotmodell, endpoint-leltár)
- [x] docs-generated/architecture.md — reconciliation — fejléc marker bump + Komponens táblázat + minden modulleírás frissítése cycle-04 változásokkal + adatfolyam diagram bővítése (scope: api-client, backup, file-manager, index komponensek)
- [x] docs-generated/CHANGELOG.md — új — cycle-04 bejegyzés hozzáadása (scope: projekt-export funkció)
- [x] docs-generated/design-drift.md — nincs teendő — a ciklus spec nem deklarál új eltérést az LLD-től; fejléc marker bump szükséges (scope: design-drift)
- [x] docs-generated/README.md — nincs teendő — mappa-index nem változott, csak fejléc marker bump (scope: mappa-index)
- [x] DS22 konzisztencia-kapu futtatása — PASS

---

## Csereszövegek

### docs-generated/system-overview.md — fejléc + aktuális állapot + képességek + állapotmodell + endpoint-leltár + ismert korlátok

**Lecserélendő (jelenlegi):**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-03-ig | **Utolsó frissítés:** cycle-03
```
**Új szöveg:**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-04-ig | **Utolsó frissítés:** cycle-04 (2026-07-28)
```

---

**Lecserélendő (jelenlegi):**
```
**Aktuális állapot (cycle-03):** Személyes csevegések automatizált exportálása Markdown formátumba, rotációs mentéssel és címsanitációval.
```
**Új szöveg:**
```
**Aktuális állapot (cycle-04):** Személyes csevegések és workspace/Team projektek automatizált exportálása Markdown formátumba, rotációs mentéssel, rate-limit kezeléssel és session cachinggel.
```

---

**Lecserélendő (jelenlegi):**
```
### 8. Rotációs biztonsági mentés és fájlmentés

A folyamat indításakor a korábbi mentéseket a `chats/` gyökeréből átmozgatjuk a `chats/backup/<YYYY-MM-DD_HH-mm-ss>/` helyi időbélyeges mappába. Az új exportok sorszámozva (pl. `001-vilagos-porkolesu-kavek.md`) kerülnek mentésre, a fájlneveket sanitizálva (tiltott karakterek kiszűrése, lowercase és ékezetmentesítés).
```
**Új szöveg:**
```
### 8. Rotációs biztonsági mentés és fájlmentés

A folyamat indításakor a korábbi mentéseket a `chats/` gyökeréből átmozgatjuk a `chats/backup/<YYYY-MM-DD_HH-mm-ss>/` helyi időbélyeges mappába. Az új exportok sorszámozva (pl. `001-vilagos-porkolesu-kavek.md`) kerülnek mentésre, a fájlneveket sanitizálva (tiltott karakterek kiszűrése, lowercase és ékezetmentesítés).

A projektek csevegései a `projects/<projekt-mappa>/` alá kerülnek, szintén sorszámozva. Névütközés esetén a projekt mappaneve `<név>-<id>` formátumba egészül ki.

### 9. Workspace/Team projektek exportálása

A script automatikusan exportálja a ChatGPT workspace projektek összes csevegését, megelőzve a személyes csevegések mentését. A projekt-exportálás folyamata:

1. A projektek listája a `/backend-api/gizmos/snorlax/sidebar` végpontról kerül lekérésre (lapozással, limit: 50).
2. Minden projekthez a csevegések listája a `/backend-api/gizmos/<id>/conversations` végpontról kerül lekérésre.
3. Az egyes csevegések letöltése a személyes chateknél megismert `fetchConversationWithRetry()` mechanizmussal történik, exponenciális backoff-fal (kezdeti 30s, max 300s, 5 kísérlet).
4. A projekt csevegések ID-jai kizárásra kerülnek a személyes chat exportból (duplikáció elkerülése).

**Rate-limit kezelés (cycle-04):**
- Véletlenszerű várakozás minden API hívás előtt: 20, 25, 30 vagy 35 másodperc (egyenletes elosztásból véletlenszerűen).
- Projektek közötti várakozás és lapozások között is throttling aktív.
- Visszaszámlálás a konzolon (`Next call: Xs...`).
- Session token caching: a `/api/auth/session` hívás eredménye Node.js oldali `WeakMap`-ban cachelve — csak az első híváskor kerül lekérdezésre.
```

---

**Lecserélendő (jelenlegi):**
```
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
```
**Új szöveg:**
```
```mermaid
stateDiagram-v2
    [*] --> KonfiguracioBetoltes
    KonfiguracioBetoltes --> MunkamenetEllenorzes
    MunkamenetEllenorzes --> ErvenyesMunkamenet : auth_state.json érvényes
    MunkamenetEllenorzes --> InteraktivBejelentkezes : auth_state.json hiányzik vagy lejárt
    InteraktivBejelentkezes --> MunkamenetMentes : sikeres bejelentkezés
    InteraktivBejelentkezes --> Hiba : timeout vagy böngésző bezárva
    MunkamenetMentes --> ErvenyesMunkamenet
    ErvenyesMunkamenet --> ProjektExport
    state ProjektExport {
        [*] --> ProjektListaLekeres
        ProjektListaLekeres --> ProjektCsevegesListaLekeres
        ProjektCsevegesListaLekeres --> ProjektCsevegesekMentese
        state ProjektCsevegesekMentese {
            [*] --> APIKeresProjekt
            APIKeresProjekt --> MarkdownKonvertalas : sikeres (200 OK)
            APIKeresProjekt --> RateLimitRetry : 429 Too Many Requests
            RateLimitRetry --> APIKeresProjekt : várakozás után
            MarkdownKonvertalas --> FajlMentesProjekt
            FajlMentesProjekt --> VarakozasThrottling
            VarakozasThrottling --> [*] : lista vége
        }
        ProjektCsevegesekMentese --> [*]
    }
    ProjektExport --> SzemelyesCsevegesekExport
    state SzemelyesCsevegesekExport {
        [*] --> BiztonsagiMentesRotacio
        BiztonsagiMentesRotacio --> CsevegeslistaLekeres
        CsevegeslistaLekeres --> CsevegesekExportjaLoop
        state CsevegesekExportjaLoop {
            [*] --> APIKeres
            APIKeres --> MarkdownKonvertalas2 : sikeres (200 OK)
            APIKeres --> HibaNaplozas : egyedi lekérési/írási hiba
            MarkdownKonvertalas2 --> FajlMentes
            FajlMentes --> VarakozasThrottling2
            VarakozasThrottling2 --> [*] : maxChats elérése vagy lista vége
            HibaNaplozas --> [*] : folytatás a következővel
        }
    }
    SzemelyesCsevegesekExport --> FutasiOsszegzes
    FutasiOsszegzes --> [*]
    Hiba --> [*]
```
```

---

**Lecserélendő (jelenlegi):**
```
## Endpoint-leltár (belső API, cycle-03)

| Endpoint | Metódus | Cél | Forrás |
|---|---|---|---|
| `/api/auth/session` | GET | Munkamenet érvényesítése | `src/auth.ts` |
| `/backend-api/conversations` | GET | Csevegéslista lekérése lapozással | `src/api-client.ts` |
| `/backend-api/conversation/<id>` | GET | Egyedi chat JSON adatok lekérése | `src/api-client.ts` |
```
**Új szöveg:**
```
## Endpoint-leltár (belső API, cycle-04)

| Endpoint | Metódus | Cél | Forrás |
|---|---|---|---|
| `/api/auth/session` | GET | Munkamenet érvényesítése (cachelve) | `src/auth.ts`, `src/api-client.ts` |
| `/backend-api/conversations` | GET | Személyes csevegéslista lekérése lapozással | `src/api-client.ts` |
| `/backend-api/conversation/<id>` | GET | Egyedi chat JSON adatok lekérése | `src/api-client.ts` |
| `/backend-api/gizmos/snorlax/sidebar` | GET | Workspace projektek listájának lekérése lapozással | `src/api-client.ts` |
| `/backend-api/gizmos/<id>/conversations` | GET | Projekt csevegéslista lekérése lapozással | `src/api-client.ts` |
```

---

**Lecserélendő (jelenlegi):**
```
## Ismert korlátok (cycle-03)

- A projektek és a hozzájuk tartozó csevegések exportálása még nem megvalósított (Cycle 04).
- A csatolmányok letöltése és beágyazása még nem támogatott (Cycle 05).
- Az inkrementális mentés (csak a változások letöltése) és az automatikus retry még nem támogatott (Cycle 06).
```
**Új szöveg:**
```
## Ismert korlátok (cycle-04)

- A csatolmányok letöltése és beágyazása még nem támogatott (tervezett).
- Az inkrementális mentés (csak a változások letöltése) még nem támogatott.
- A rate limit kezelés jelenleg fix véletlenszerű várakozáson alapul (20–35s); adaptív megoldás nem implementált.
- A `/backend-api/gizmos/snorlax/sidebar` endpoint csak Team/Workspace fióknál érhető el; személyes fióknál a projekt-export automatikusan kihagyásra kerül.
```

---

### docs-generated/architecture.md — fejléc marker bump + komponens táblázat + modulleírások + adatfolyam diagram

**Lecserélendő (jelenlegi):**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-03-ig | **Utolsó frissítés:** cycle-03
```
**Új szöveg:**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-04-ig | **Utolsó frissítés:** cycle-04 (2026-07-28)
```

---

**Lecserélendő (jelenlegi):**
```
| **API Kliens** | `src/api-client.ts` | A ChatGPT belső API végpontok (conversations page, conversation details) elérése |
```
**Új szöveg:**
```
| **API Kliens** | `src/api-client.ts` | A ChatGPT belső API végpontok elérése (conversations page, conversation details, projects page, project conversations page); session token Node.js oldali cachelése |
```

---

**Lecserélendő (jelenlegi):**
```
| **Fájlkezelő** | `src/file-manager.ts` | Biztonsági mentések időbélyeges rotálása, fájlmentés sorszámozással |
```
**Új szöveg:**
```
| **Fájlkezelő** | `src/file-manager.ts` | Biztonsági mentések időbélyeges rotálása, fájlmentés sorszámozással (személyes és projekt csevegések) |
```

---

**Lecserélendő (jelenlegi):**
```
| **Mentési Koordinátor** | `src/backup.ts` | Lapozás, várakozási idő (throttling), hibakezelés és mentési orkesztráció |
```
**Új szöveg:**
```
| **Mentési Koordinátor** | `src/backup.ts` | Projekt-export és személyes chat export orkesztrációja; rate-limit throttling (20–35s véletlenszerű), exponenciális backoff retry, session caching, duplikáció-szűrés |
```

---

**Lecserélendő (jelenlegi):**
```
### `src/index.ts`
- `loadConfig(configPath?)`: `config.json` betöltése, hiányzó fájl esetén alapértelmezett értékek visszaadása; érvénytelen JSON esetén kivétel dobása.
- `main()`: Konfiguráció betöltése, `handleAuthentication()` és `exportPersonalChats()` koordinációja, re-auth loop menedzselése.
- VITEST környezetben a `main()` nem fut le automatikusan (`process.env.VITEST` check).
```
**Új szöveg:**
```
### `src/index.ts`
- `loadConfig(configPath?)`: `config.json` betöltése, hiányzó fájl esetén alapértelmezett értékek visszaadása; érvénytelen JSON esetén kivétel dobása.
- `main()`: Konfiguráció betöltése, `handleAuthentication()` koordinációja; `exportProjects()` futtatása (workspace/Team fióknál), majd `exportPersonalChats()` futtatása a projekt-chateket kizárva; re-auth loop menedzselése.
- VITEST környezetben a `main()` nem fut le automatikusan (`process.env.VITEST` check).
```

---

**Lecserélendő (jelenlegi):**
```
### `src/api-client.ts`
- `fetchConversation(page, conversationId, workspaceId?)`: Böngésző kontextusában hívja meg a `/backend-api/conversation/<id>` végpontot.
- `saveConversationJson(backupDir, conversationId, data)`: A nyers adatokat kimenti a `chats/workdir/` könyvtárba.
- `fetchConversationsPage(page, offset, limit)`: Lekéri a beszélgetések listájának egy lapját a `/backend-api/conversations` végpontról.
```
**Új szöveg:**
```
### `src/api-client.ts`
- `fetchConversation(page, conversationId, workspaceId?)`: Böngésző kontextusában hívja meg a `/backend-api/conversation/<id>` végpontot. Session token cachelve (Node.js WeakMap).
- `saveConversationJson(backupDir, conversationId, data)`: A nyers adatokat kimenti a `chats/workdir/` könyvtárba.
- `fetchConversationsPage(page, offset, limit)`: Lekéri a személyes beszélgetések listájának egy lapját a `/backend-api/conversations` végpontról.
- `fetchProjectsPage(page, cursor?, workspaceId?)`: Lekéri a workspace projektek listájának egy lapját a `/backend-api/gizmos/snorlax/sidebar` végpontról (limit: 50, owned_only: false).
- `fetchProjectConversationsPage(page, gizmoId, cursor?, workspaceId?)`: Lekéri egy projekt csevegéseinek listájának egy lapját a `/backend-api/gizmos/<id>/conversations` végpontról.
- **Session caching:** minden API függvény a `getSession(page)` helperen keresztül szerzi be a token+accountId párt — Node.js oldali `WeakMap`-ban cachelve, lapnkénti egyszeri lekérdezéssel.
```

---

**Lecserélendő (jelenlegi):**
```
### `src/file-manager.ts`
- `backupExistingChats(backupDir)`: A chats/ mappában lévő meglévő `.md` fájlokat elmenti a `chats/backup/<timestamp>/` mappába.
- `saveMarkdownChat(backupDir, index, title, content)`: Sorszámozott, sanitizált és ékezetmentesített nevű Markdown fájlként menti a csevegést.
```
**Új szöveg:**
```
### `src/file-manager.ts`
- `backupExistingChats(backupDir)`: A chats/ mappában lévő meglévő `.md` fájlokat elmenti a `chats/backup/<timestamp>/` mappába.
- `saveMarkdownChat(backupDir, index, title, content)`: Sorszámozott, sanitizált és ékezetmentesített nevű Markdown fájlként menti a személyes csevegést.
- `backupExistingProjects(backupDir)`: A projects/ mappában lévő meglévő tartalmakat rotálja a `projects/backup/<timestamp>/` mappába.
- `saveProjectMarkdownChat(backupDir, projectFolder, index, title, content)`: Projekt-specifikus csevegést ment a `projects/<projektmappa>/` alá.
```

---

**Lecserélendő (jelenlegi):**
```
### `src/backup.ts`
- `exportPersonalChats(config, page)`: Koordinálja a mentési futást: rotálás, csevegéslista letöltése lapozással, throttle késleltetés (1s), konverzió és mentés, egyedi hibák kezelése, re-auth trigger.
```
**Új szöveg:**
```
### `src/backup.ts`
- `exportProjects(config, page)`: Workspace/Team projektek exportálása — projektek listázása, csevegéslista lekérése projektenként, letöltés és mentés throttlinggal. Visszaadja a mentett projekt-chat ID-k halmazát a duplikáció-szűréshez.
- `exportPersonalChats(config, page, excludeIds?)`: Koordinálja a személyes mentési futást; a projekt-chat ID-kat kizárja. Throttle várakozás: véletlenszerű 20/25/30/35s.
- `fetchConversationWithRetry(page, id, workspaceId?, retries?)`: Exponenciális backoff retry 429 esetén (kezdeti 30s, max 300s, 5 kísérlet); globális backoff állapot (`globalBackoffDelayMs`) session-szintű követéssel.
- `getRandomDelayMs()`: Véletlenszerű választás [20, 25, 30, 35] másodpercből.
- `delayWithCountdown(ms, prefix)`: Visszaszámlálást jelenít meg a konzolon (`Next call: Xs...`).
```

---

**Lecserélendő (jelenlegi):**
```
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
```
**Új szöveg:**
```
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
        PW->>User: böngészőablak megnyitása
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
    API-->>Backup: Személyes csevegéslista (projekt chatekat kizárva)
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
```

---

### docs-generated/CHANGELOG.md — cycle-04 bejegyzés

**Lecserélendő (jelenlegi):**
```
# CHANGELOG — ChatGPT Exporter

---

## [cycle-03]
```
**Új szöveg:**
```
# CHANGELOG — ChatGPT Exporter

---

## [cycle-04] — Workspace projektek és projekt csevegések exportálása (2026-07-28)

### Új funkciók

- **Projekt-export** (`src/backup.ts` — `exportProjects`):
  Workspace/Team projektek listázása és projekt-specifikus csevegések exportálása a személyes csevegések előtt. A mentett projekt-chat ID-k kizárásra kerülnek a személyes chat exportból (duplikáció elkerülése).
- **Projekt API végpontok** (`src/api-client.ts` — `fetchProjectsPage`, `fetchProjectConversationsPage`):
  A `/backend-api/gizmos/snorlax/sidebar` végpont lekérdezi az összes workspace projektet (lapozással, `owned_only=false`). A `/backend-api/gizmos/<id>/conversations` végpont lekérdezi egy adott projekt csevegéseit.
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

## [cycle-03]
```

---

### docs-generated/design-drift.md — fejléc marker bump

**Lecserélendő (jelenlegi):**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-03-ig | **Utolsó frissítés:** cycle-03
```
**Új szöveg:**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-04-ig | **Utolsó frissítés:** cycle-04 (2026-07-28)
```

---

### docs-generated/README.md — fejléc marker bump

**Lecserélendő (jelenlegi):**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-03-ig | **Utolsó frissítés:** cycle-03
```
**Új szöveg:**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-04-ig | **Utolsó frissítés:** cycle-04 (2026-07-28)
```

---

## Doc-sync kérdésjavaslatok

Nincs.

---

## DS22 kapu-leltár

**Átnevezések:** N/A — a cycle-04 spec nem deklarál átnevezést.  
**Ábrák:** system-overview.md állapotmodell (stateDiagram) és architecture.md adatfolyam (sequenceDiagram) frissítve. Forrásbeli mermaid ábrák: mindkét célba bekerültek.  
**Mappa-index:** `system-overview.md`, `architecture.md`, `CHANGELOG.md`, `design-drift.md`, `README.md` — mind szerepel, nem változott a lista.  
**Coverage-marker:** system-overview.md, architecture.md, CHANGELOG.md, design-drift.md, README.md — mind cycle-04-ra bumpolandó.  
**Feltételes API-check:** SKIP — a `conventions.md` `## Projekt referenciák` szekciója nem deklarál API-leírót (Nincs).

---

## Utólagos kiegészítés — 09-review Must Fix javítások szinkronja (2026-07-28)

A 09-review önjavító hurka 4 kódváltozást hozott (RV001/RV002: `owned_only=true&limit=100`; RV004: hibakezelés `exit 1`; RV005: progress indicator `0/N` kezdőérték) a `feature/cycle-04-project-chat-export` ágon (commit `725b270`). Ez a szekció ezek doc-sync szinkronját rögzíti — bounded scope (DS9), nem új terv.

- [x] docs-generated/system-overview.md — reconciliation — 116. sor: "limit: 50" → "limit: 100, owned_only: true" a projektlista lekérés leírásában (scope: Workspace/Team projektek exportálása, 9. pont)
- [x] docs-generated/architecture.md — reconciliation — `fetchProjectsPage` leírás: "limit: 50, owned_only: false" → "limit: 100, owned_only: true" (scope: `src/api-client.ts` komponens leírás)
- [x] docs-generated/CHANGELOG.md — reconciliation — cycle-04 szekció "Projekt API végpontok" bekezdés: `owned_only=false` → `owned_only=true`, `limit=100` pontosítás
- [x] docs-generated/design-drift.md — nincs teendő — a 3 kódváltozás a spec.md-hez való visszaigazítás (09-review Must Fix), nem HLD/LLD-szándék elleni új eltérés
- [x] docs-generated/README.md — nincs teendő — a mappa-index tartalma nem változik
- [x] RV004 (hibakezelés warning→throw) — nincs teendő — a docs-generated eddig sem részletezte a nem-auth hibaágat konkrétan, nincs elavult mondat
- [x] RV005 (progress indicator 0/N) — nincs teendő — a docs-generated nem specifikálja a progress indicator pontos kezdőértékét, implementációs részlet szint
- [x] DS22 konzisztencia-kapu újrafuttatása — lásd lent
