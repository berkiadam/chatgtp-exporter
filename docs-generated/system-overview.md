**Gazdája:** doc-sync (08) | **Lefedve:** cycle-01-ig | **Utolsó frissítés:** cycle-01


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
  "cookies": [{ "name": "__Secure-next-auth.session-token", "value": "...", "domain": "chatgpt.com", "..." : "..." }],
  "origins": [{ "origin": "https://chatgpt.com", "localStorage": [{ "name": "...", "value": "..." }] }]
}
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

## Endpoint-leltár (belső API, cycle-01)

| Endpoint | Metódus | Cél | Forrás |
|---|---|---|---|
| `/api/auth/session` | GET | Munkamenet érvényesítése (session.user ellenőrzés) | `src/auth.ts` |

> A ChatGPT `backend-api` végpontok (chat-letöltés, projektek) a következő ciklusokban kerülnek bevezetésre.

---

## Ismert korlátok (cycle-01)

- A tényleges chat-exportálás (letöltés, Markdown konverzió) még nincs megvalósítva.
- A `src/index.ts` jelenleg csak a hitelesítést végzi el; a backup-koordináció a Cycle 02+ ciklusokban kerül hozzáadásra.
