# Doc-sync plan — Cycle 05

**Státusz:** `Kész`

## Doc-sync plan javaslat

- [x] `docs-generated/system-overview.md` — reconciliation — coverage bump és funkció frissítések beépítése (scope: attachment letöltés, caching, backoff)
- [x] `docs-generated/architecture.md` — reconciliation — coverage bump, komponensek és modul leírások frissítése az új queue és file letöltő logikával (scope: markdown converter queue, file-manager binary save, api-client download)
- [x] `docs-generated/CHANGELOG.md` — reconciliation — coverage bump és cycle-05 bejegyzés hozzáadása (scope: új funkciók és e2e tesztek)
- [x] `docs-generated/design-drift.md` — reconciliation — coverage bump (scope: meta-adat frissítés)
- [x] `docs-generated/README.md` — reconciliation — coverage bump (scope: meta-adat frissítés)

## Csereszövegek

### `docs-generated/system-overview.md` — header
**Lecserélendő (jelenlegi):**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-04-ig | **Utolsó frissítés:** cycle-04 (2026-07-28)
```
**Új szöveg:**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-05-ig | **Utolsó frissítés:** cycle-05 (2026-08-03)
```

### `docs-generated/system-overview.md` — allapot-akt
**Lecserélendő (jelenlegi):**
```
**Aktuális állapot (cycle-04):** Személyes csevegések és workspace/Team projektek automatizált exportálása Markdown formátumba, rotációs mentéssel, rate-limit kezeléssel és session cachinggel.
```
**Új szöveg:**
```
**Aktuális állapot (cycle-05):** Személyes csevegések és workspace/Team projektek automatizált exportálása Markdown formátumba rotációs mentéssel, csatolmányok (képek, fájlok) letöltésével és beágyazásával, rate-limit kezeléssel, exponenciális backoff-fal és cachinggel.
```

### `docs-generated/system-overview.md` — markdown-szekcio
**Lecserélendő (jelenlegi):**
```
### 7. Markdown konvertálás

A ChatGPT JSON gráfjából az aktív ág kerül kinyerésre (a `current_node`-tól a szülőkön visszafelé a gyökérig, majd időrendbe állítva). Csak a `user` és `assistant` üzeneteket mentjük, a csatolmányokat pedig helyőrzőkkel (`[Csatolmány: <id_vagy_nev>]`) jelöljük. A frontmatter YAML fejlécet tartalmaz: `conversation_id`, `created_at` (ISO formátumban), és `model` adatokkal.
```
**Új szöveg:**
```
### 7. Markdown konvertálás és Csatolmányok kezelése

A ChatGPT JSON gráfjából az aktív ág kerül kinyerésre (a `current_node`-tól a szülőkön visszafelé a gyökérig, majd időrendbe állítva). Csak a `user` és `assistant` üzeneteket mentjük.
A folyamat felismeri az üzenetekhez csatolt fájlokat és képeket. Ezek helyére Markdown relatív hivatkozásokat generál (beágyazott képek vagy fájllinkek), és összeállít egy letöltési sort (queue).

**Csatolmányok letöltése:**
A letöltési sor alapján a script lekéri a csatolmányok letöltési URL-jét, majd base64 formátumban letölti a fájlokat a hitelesített böngésző kontextusában, végül binárisként lemezre menti őket az `attachments/` alkönyvtárakba. A folyamat tartalmaz:
- **Rate-limiting (jitter):** 1-2 másodperces véletlenszerű várakozás a csatolmány letöltések között.
- **Retry logika (exponenciális backoff):** Hiba esetén max 3-szori újrapróbálkozás.
- **Caching (Skip):** Ha a csatolmány már létezik a lemezen, kihagyja az API hívást.
```

### `docs-generated/system-overview.md` — endpointok
**Lecserélendő (jelenlegi):**
```
| `/backend-api/gizmos/<id>/conversations` | GET | Projekt csevegéslista lekérése lapozással | `src/api-client.ts` |
```
**Új szöveg:**
```
| `/backend-api/gizmos/<id>/conversations` | GET | Projekt csevegéslista lekérése lapozással | `src/api-client.ts` |
| `/backend-api/files/download/{file_id}` | GET | Egyedi csatolmány letöltési URL lekérése | `src/api-client.ts` |
```

### `docs-generated/system-overview.md` — korlatok
**Lecserélendő (jelenlegi):**
```
## Ismert korlátok (cycle-04)

- A csatolmányok letöltése és beágyazása még nem támogatott (tervezett).
- Az inkrementális mentés (csak a változások letöltése) még nem támogatott.
- A rate limit kezelés jelenleg fix véletlenszerű várakozáson alapul (20–35s); adaptív megoldás nem implementált.
- A `/backend-api/gizmos/snorlax/sidebar` endpoint csak Team/Workspace fióknál érhető el; személyes fióknál a projekt-export automatikusan kihagyásra kerül.
```
**Új szöveg:**
```
## Ismert korlátok (cycle-05)

- Az inkrementális mentés (csak a változások letöltése) még nem támogatott.
- A rate limit kezelés jelenleg fix véletlenszerű várakozáson alapul a chateknél (20–35s); adaptív megoldás nem implementált.
- A `/backend-api/gizmos/snorlax/sidebar` endpoint csak Team/Workspace fióknál érhető el; személyes fióknál a projekt-export automatikusan kihagyásra kerül.
- Történeti, korábban kimentett chatek utólagos, regresszív csatolmány-letöltése nem támogatott (csak az aktuálisan futó export során töltődnek le).
```

### `docs-generated/architecture.md` — header
**Lecserélendő (jelenlegi):**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-04-ig | **Utolsó frissítés:** cycle-04 (2026-07-28)
```
**Új szöveg:**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-05-ig | **Utolsó frissítés:** cycle-05 (2026-08-03)
```

### `docs-generated/architecture.md` — komponensek
**Lecserélendő (jelenlegi):**
```
| **API Kliens** | `src/api-client.ts` | A ChatGPT belső API végpontok elérése (conversations page, conversation details, projects page, project conversations page); session token Node.js oldali cachelve |
| **Markdown Konverter** | `src/markdown-converter.ts` | JSON csevegések Markdown formátumba fordítása és címsanitáció |
| **Fájlkezelő** | `src/file-manager.ts` | Biztonsági mentések időbélyeges rotálása, fájlmentés sorszámozással (személyes és projekt csevegések) |
| **Mentési Koordinátor** | `src/backup.ts` | Projekt-export és személyes chat export orkesztrációja; rate-limit throttling (20–35s véletlenszerű), exponenciális backoff retry, session caching, duplikáció-szűrés |
```
**Új szöveg:**
```
| **API Kliens** | `src/api-client.ts` | A ChatGPT belső API végpontok elérése (conversations, projects, file downloads); session token Node.js oldali cachelve, bináris base64 konverzió böngészőből |
| **Markdown Konverter** | `src/markdown-converter.ts` | JSON csevegések Markdown formátumba fordítása, relatív hivatkozások csatolmányokhoz, download queue összeállítása, címsanitáció |
| **Fájlkezelő** | `src/file-manager.ts` | Biztonsági mentések rotálása, fájlmentés sorszámozással, csatolmány bináris mentése és sanitizálása, caching ellenőrzés (skip) |
| **Mentési Koordinátor** | `src/backup.ts` | Projekt-export és chat export orkesztrációja, csatolmány-letöltési sor feldolgozása, rate-limit throttling, exponenciális backoff retry, duplikáció-szűrés |
```

### `docs-generated/architecture.md` — api-client-resz
**Lecserélendő (jelenlegi):**
```
### `src/api-client.ts`
- `fetchConversation(page, conversationId, workspaceId?)`: Böngésző kontextusában hívja meg a `/backend-api/conversation/<id>` végpontot. Session token cachelve (Node.js WeakMap).
- `saveConversationJson(backupDir, conversationId, data)`: A nyers adatokat kimenti a `chats/workdir/` könyvtárba.
- `fetchConversationsPage(page, offset, limit)`: Lekéri a személyes beszélgetések listájának egy lapját a `/backend-api/conversations` végpontról.
- `fetchProjectsPage(page, cursor?, workspaceId?)`: Lekéri a workspace projektek listájának egy lapját a `/backend-api/gizmos/snorlax/sidebar` végpontról (limit: 100, owned_only: true).
- `fetchProjectConversationsPage(page, gizmoId, cursor?, workspaceId?)`: Lekéri egy projekt csevegéseinek listájának egy lapját a `/backend-api/gizmos/<id>/conversations` végpontról.
- **Session caching:** minden API függvény a `getSession(page)` helperen keresztül szerzi be a token+accountId párt — Node.js oldali `WeakMap`-ban cachelve, lapnkénti egyszeri lekérdezéssel.
```
**Új szöveg:**
```
### `src/api-client.ts`
- `fetchConversation(page, conversationId, workspaceId?)`: Böngésző kontextusában hívja meg a `/backend-api/conversation/<id>` végpontot. Session token cachelve (Node.js WeakMap).
- `fetchAttachmentDownloadUrl(page, fileId, workspaceId?)`: Lekéri egy csatolmány letöltési URL-jét a `/backend-api/files/download/{file_id}` végpontról.
- `downloadAttachmentAsBase64(page, downloadUrl)`: Letölti a bináris fájlt a böngésző kontextusából, és base64 formátumban átadja a Node-nak.
- `saveConversationJson(backupDir, conversationId, data)`: A nyers adatokat kimenti a `chats/workdir/` könyvtárba.
- `fetchConversationsPage(page, offset, limit)`: Lekéri a személyes beszélgetések listájának egy lapját a `/backend-api/conversations` végpontról.
- `fetchProjectsPage(page, cursor?, workspaceId?)`: Lekéri a workspace projektek listájának egy lapját a `/backend-api/gizmos/snorlax/sidebar` végpontról (limit: 100, owned_only: true).
- `fetchProjectConversationsPage(page, gizmoId, cursor?, workspaceId?)`: Lekéri egy projekt csevegéseinek listájának egy lapját a `/backend-api/gizmos/<id>/conversations` végpontról.
- **Session caching:** minden API függvény a `getSession(page)` helperen keresztül szerzi be a token+accountId párt — Node.js oldali `WeakMap`-ban cachelve, lapnkénti egyszeri lekérdezéssel.
```

### `docs-generated/architecture.md` — markdown-converter-resz
**Lecserélendő (jelenlegi):**
```
### `src/markdown-converter.ts`
- `convertToMarkdown(conversationJson, localSaveTime)`: Kinyeri az aktív ágat a gráfból, kiszűri a user/assistant szerepköröket, lefordítja a tartalmat Markdown-ra (frontmatter, csatolmány-helyőrzők).
- `sanitizeFilename(title)`: Eltávolítja a tiltott karaktereket a címből, fallbackként "untitled" nevet ad.
```
**Új szöveg:**
```
### `src/markdown-converter.ts`
- `convertToMarkdown(conversation, chatNumber, existingFilenames)`: Kinyeri az aktív ágat a gráfból, Markdown-ra fordít. Felismeri a csatolmányokat, relatív hivatkozásokat (`![]()`, `[]()`) illeszt be egyedi fájlnevekkel, és visszaadja a kigenerált formátumot a letöltendő fájlok listájával (`attachments` queue).
- `sanitizeFilename(title)`: Eltávolítja a tiltott karaktereket a címből, fallbackként "untitled" nevet ad.
```

### `docs-generated/architecture.md` — file-manager-resz
**Lecserélendő (jelenlegi):**
```
### `src/file-manager.ts`
- `backupExistingChats(backupDir)`: A chats/ mappában lévő meglévő `.md` fájlokat elmenti a `chats/backup/<timestamp>/` mappába.
- `saveMarkdownChat(backupDir, index, title, content)`: Sorszámozott, sanitizált és ékezetmentesített nevű Markdown fájlként menti a személyes csevegést.
- `backupExistingProjects(backupDir)`: A projects/ mappában lévő meglévő tartalmakat rotálja a `projects/backup/<timestamp>/` mappába.
- `saveProjectMarkdownChat(backupDir, projectFolder, index, title, content)`: Projekt-specifikus csevegést ment a `projects/<projektmappa>/` alá.
```
**Új szöveg:**
```
### `src/file-manager.ts`
- `backupExistingChats(backupDir)`: A chats/ mappában lévő meglévő `.md` fájlokat elmenti a `chats/backup/<timestamp>/` mappába.
- `saveMarkdownChat(backupDir, index, title, content)`: Sorszámozott, sanitizált és ékezetmentesített nevű Markdown fájlként menti a személyes csevegést.
- `backupExistingProjects(backupDir)`: A projects/ mappában lévő meglévő tartalmakat rotálja a `projects/backup/<timestamp>/` mappába.
- `saveProjectMarkdownChat(backupDir, projectFolder, index, title, content)`: Projekt-specifikus csevegést ment a `projects/<projektmappa>/` alá.
- `saveAttachmentBinary(targetPath, base64Data)`: Csatolmány fájl base64-ből történő bináris lemezre mentése, `attachments/` mappa létrehozása.
- `checkFileExists(filePath)`: Fájl meglétének (cache skip) ellenőrzése.
- `sanitizeAttachmentFilename(name)`: Csatolmány fájlnév tisztítása és ékezetmentesítése.
```

### `docs-generated/architecture.md` — backup-resz
**Lecserélendő (jelenlegi):**
```
### `src/backup.ts`
- `exportProjects(config, page)`: Workspace/Team projektek exportálása — projektek listázása, csevegéslista lekérése projektenként, letöltés és mentés throttlinggal. Visszaadja a mentett projekt-chat ID-k halmazát a duplikáció-szűréshez.
- `exportPersonalChats(config, page, excludeIds?)`: Koordinálja a személyes mentési futást; a projekt-chat ID-kat kizárja. Throttle várakozás: véletlenszerű 20/25/30/35s.
- `fetchConversationWithRetry(page, id, workspaceId?, retries?)`: Exponenciális backoff retry 429 esetén (kezdeti 30s, max 300s, 5 kísérlet); globális backoff állapot (`globalBackoffDelayMs`) session-szintű követéssel.
- `getRandomDelayMs()`: Véletlenszerű választás [20, 25, 30, 35] másodpercből.
- `delayWithCountdown(ms, prefix)`: Visszaszámlálást jelenít meg a konzolon (`Next call: Xs...`).
```
**Új szöveg:**
```
### `src/backup.ts`
- `exportProjects(config, page)`: Workspace/Team projektek exportálása — projektek listázása, csevegéslista lekérése projektenként, letöltés és mentés throttlinggal. Visszaadja a mentett projekt-chat ID-k halmazát a duplikáció-szűréshez. Letölti a csatolmányokat cache check (skip), jitter (1-2s) és exponenciális retry backoff bevetésével.
- `exportPersonalChats(config, page, excludeIds?)`: Koordinálja a személyes mentési futást; a projekt-chat ID-kat kizárja. Throttle várakozás: véletlenszerű 20/25/30/35s. Csatolmányok sorba rendezett letöltése szintén itt zajlik.
- `fetchConversationWithRetry(page, id, workspaceId?, retries?)`: Exponenciális backoff retry 429 esetén (kezdeti 30s, max 300s, 5 kísérlet); globális backoff állapot (`globalBackoffDelayMs`) session-szintű követéssel.
- `getRandomDelayMs()`: Véletlenszerű választás [20, 25, 30, 35] másodpercből.
- `delayWithCountdown(ms, prefix)`: Visszaszámlálást jelenít meg a konzolon (`Next call: Xs...`).
```


### `docs-generated/CHANGELOG.md` — header
**Lecserélendő (jelenlegi):**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-04-ig | **Utolsó frissítés:** cycle-04 (2026-07-28)
```
**Új szöveg:**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-05-ig | **Utolsó frissítés:** cycle-05 (2026-08-03)
```

### `docs-generated/CHANGELOG.md` — bejegyzes
**Lecserélendő (jelenlegi):**
```
## [cycle-04] — Workspace projektek és projekt csevegések exportálása (2026-07-28)
```
**Új szöveg:**
```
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
```

### `docs-generated/design-drift.md` — header
**Lecserélendő (jelenlegi):**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-04-ig | **Utolsó frissítés:** cycle-04 (2026-07-28)
```
**Új szöveg:**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-05-ig | **Utolsó frissítés:** cycle-05 (2026-08-03)
```

### `docs-generated/README.md` — header
**Lecserélendő (jelenlegi):**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-04-ig | **Utolsó frissítés:** cycle-04 (2026-07-28)
```
**Új szöveg:**
```
**Gazdája:** doc-sync (08) | **Lefedve:** cycle-05-ig | **Utolsó frissítés:** cycle-05 (2026-08-03)
```

## Doc-sync kérdésjavaslatok

Nincs.

## DS22 kapu-leltár

**Átnevezések:** N/A
**Ábrák:** N/A
**Mappa-index:** system-overview.md, architecture.md, CHANGELOG.md, design-drift.md, README.md
**Coverage-marker:** docs-generated/system-overview.md, docs-generated/architecture.md, docs-generated/CHANGELOG.md, docs-generated/design-drift.md, docs-generated/README.md
**Feltételes API-check:** skip (Nincs API leíró deklarálva a projekt konvenciókban)
