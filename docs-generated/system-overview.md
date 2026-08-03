**Gazdája:** doc-sync (08) | **Lefedve:** cycle-05-ig | **Utolsó frissítés:** cycle-05 (2026-08-03)


# Rendszer-áttekintés — ChatGPT Exporter

> Ez a dokumentum az **aktuálisan megvalósult** rendszer működési áttekintése.  
> Technikai build/ops részletek → [architecture.md](./architecture.md)  
> Változásnapló → [CHANGELOG.md](./CHANGELOG.md)  
> Terv ↔ megvalósítás eltérések → [design-drift.md](./design-drift.md)

---

## Mi ez a rendszer?

A **ChatGPT Exporter** egy Node.js parancssori eszköz, amely a ChatGPT (személyes és Team előfizetés) beszélgetések és projektek automatizált, strukturált kimentésére (exportálására) szolgál. A Playwright Chromium böngésző-automatizálást használ hibrid/API-alapú megközelítéssel: a bejelentkezett böngésző-munkamenetet felhasználva közvetlenül a ChatGPT belső `backend-api` végpontjait hívja a chatek letöltéséhez.

**Aktuális állapot (cycle-05):** Személyes csevegések és workspace/Team projektek automatizált exportálása Markdown formátumba rotációs mentéssel, csatolmányok (képek, fájlok) letöltésével és beágyazásával, rate-limit kezeléssel, exponenciális backoff-fal és cachinggel.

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
  "cookies": [{ "name": "__Secure-next-auth.session-token", "value": "...", "domain": "chatgpt.com", "..." : "..." }],
  "origins": [{ "origin": "https://chatgpt.com", "localStorage": [{ "name": "...", "value": "..." }] }]
}
```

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

### 7. Markdown konvertálás és Csatolmányok kezelése

A ChatGPT JSON gráfjából az aktív ág kerül kinyerésre (a `current_node`-tól a szülőkön visszafelé a gyökérig, majd időrendbe állítva). Csak a `user` és `assistant` üzeneteket mentjük.
A folyamat felismeri az üzenetekhez csatolt fájlokat és képeket. Ezek helyére Markdown relatív hivatkozásokat generál (beágyazott képek vagy fájllinkek), és összeállít egy letöltési sort (queue).

**Csatolmányok letöltése:**
A letöltési sor alapján a script lekéri a csatolmányok letöltési URL-jét, majd base64 formátumban letölti a fájlokat a hitelesített böngésző kontextusában, végül binárisként lemezre menti őket az `attachments/` alkönyvtárakba. A folyamat tartalmaz:
- **Rate-limiting (jitter):** 1-2 másodperces véletlenszerű várakozás a csatolmány letöltések között.
- **Retry logika (exponenciális backoff):** Hiba esetén max 3-szori újrapróbálkozás.
- **Caching (Skip):** Ha a csatolmány már létezik a lemezen, kihagyja az API hívást.

### 8. Rotációs biztonsági mentés és fájlmentés

A folyamat indításakor a korábbi mentéseket a `chats/` gyökeréből átmozgatjuk a `chats/backup/<YYYY-MM-DD_HH-mm-ss>/` helyi időbélyeges mappába. Az új exportok sorszámozva (pl. `001-vilagos-porkolesu-kavek.md`) kerülnek mentésre, a fájlneveket sanitizálva (tiltott karakterek kiszűrése, lowercase és ékezetmentesítés).

A projektek csevegései a `projects/<projekt-mappa>/` alá kerülnek, szintén sorszámozva. Névütközés esetén a projekt mappaneve `<név>-<id>` formátumba egészül ki.

### 9. Workspace/Team projektek exportálása

A script automatikusan exportálja a ChatGPT workspace projektek összes csevegését, megelőzve a személyes csevegések mentését. A projekt-exportálás folyamata:

1. A projektek listája a `/backend-api/gizmos/snorlax/sidebar` végpontról kerül lekérésre (lapozással, limit: 100, owned_only: true).
2. Minden projekthez a csevegések listája a `/backend-api/gizmos/<id>/conversations` végpontról kerül lekérésre.
3. Az egyes csevegések letöltése a személyes chateknél megismert `fetchConversationWithRetry()` mechanizmussal történik, exponenciális backoff-fal (kezdeti 30s, max 300s, 5 kísérlet).
4. A projekt csevegések ID-jai kizárásra kerülnek a személyes chat exportból (duplikáció elkerülése).

**Rate-limit kezelés (cycle-04):**
- Véletlenszerű várakozás minden API hívás előtt: 20, 25, 30 vagy 35 másodperc (egyenletes elosztásból véletlenszerűen).
- Projektek közötti várakozás és lapozások között is throttling aktív.
- Visszaszámlálás a konzolon (`Next call: Xs...`).
- Session token caching: a `/api/auth/session` hívás eredménye Node.js oldali `WeakMap`-ban cachelve — csak az első híváskor kerül lekérdezésre.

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

---

## Endpoint-leltár (belső API, cycle-04)

| Endpoint | Metódus | Cél | Forrás |
|---|---|---|---|
| `/api/auth/session` | GET | Munkamenet érvényesítése (cachelve) | `src/auth.ts`, `src/api-client.ts` |
| `/backend-api/conversations` | GET | Személyes csevegéslista lekérése lapozással | `src/api-client.ts` |
| `/backend-api/conversation/<id>` | GET | Egyedi chat JSON adatok lekérése | `src/api-client.ts` |
| `/backend-api/gizmos/snorlax/sidebar` | GET | Workspace projektek listájának lekérése lapozással | `src/api-client.ts` |
| `/backend-api/gizmos/<id>/conversations` | GET | Projekt csevegéslista lekérése lapozással | `src/api-client.ts` |
| `/backend-api/files/download/{file_id}` | GET | Egyedi csatolmány letöltési URL lekérése | `src/api-client.ts` |

---

## Ismert korlátok (cycle-05)

- Az inkrementális mentés (csak a változások letöltése) még nem támogatott.
- A rate limit kezelés jelenleg fix véletlenszerű várakozáson alapul a chateknél (20–35s); adaptív megoldás nem implementált.
- A `/backend-api/gizmos/snorlax/sidebar` endpoint csak Team/Workspace fióknál érhető el; személyes fióknál a projekt-export automatikusan kihagyásra kerül.
- Történeti, korábban kimentett chatek utólagos, regresszív csatolmány-letöltése nem támogatott (csak az aktuálisan futó export során töltődnek le).
