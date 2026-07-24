# Cycle 03: Csevegéslista lekérése és személyes chatek mentése Markdown formátumban — Plan

**Státusz:** `Piszkozat [analyze-loop]`

## Cél és megközelítés

Ez a ciklus lehetővé teszi a személyes csevegések automatizált exportálását a ChatGPT backend API-ból Markdown formátumba. A megközelítés lényege, hogy a Playwright hitelesített böngésző-munkamenetén keresztül lekérjük a beszélgetések listáját lapozással (a `maxChats` limitig), majd minden egyes beszélgetés gráfját egyenként letöltjük. A gráf aktív ágát időrendben bejárva Markdown dokumentummá konvertáljuk, sorszámozva mentjük a konfigurált könyvtárba, miközben a korábbi futásokból származó Markdown fájlokat egy időbélyeges biztonsági mentés mappába rotáljuk.

## Érintett komponensek

A változtatások az alábbi forrás- és tesztfájlokat, valamint dokumentumokat érintik:
- `../../src/api-client.ts` (módosítás, új lista-lekérdező függvény)
- `../../src/markdown-converter.ts` (új fájl, JSON -> Markdown transzformáció és címsanitáció)
- `../../src/file-manager.ts` (új fájl, biztonsági mentések rotációja és Markdown mentés)
- `../../src/backup.ts` (új fájl, az exportálási folyamat, re-auth és hibakezelés koordinátora)
- `../../src/index.ts` (módosítás, CLI belépési pont integrációja)
- `../../test/unit/markdown-converter.test.ts` (új fájl, unit tesztek)
- `../../test/unit/file-manager.test.ts` (új fájl, unit tesztek)
- `../../test/integration/backup.test.ts` (új fájl, integrációs tesztek)
- `../../test/e2e/personal-chat-export.test.ts` (új fájl, E2E teszt)
- `../../README.md` (módosítás, dokumentáció)
- `../../LLD.md` (módosítás, dokumentáció)

## Tervezett módosítások

### 1. `../../src/api-client.ts` (Bővítés)
- **Függvény:** `fetchConversationsPage(page: Page, offset: number, limit: number): Promise<any>`
- **Interfész:**
  - Bemenet: `page` (Playwright Page), `offset` (szám), `limit` (szám)
  - Kimenet: `Promise<any>` a lapozott csevegéslista JSON válaszával.
- **Logika:** A `fetchConversation`-höz hasonlóan a böngésző kontextusában (Evaluate) hajt végre egy `fetch` hívást a `/backend-api/conversations` végpontra, átadva az `offset`, `limit` paramétereket, valamint a `order=updated`, `is_archived=false`, `is_starred=false` értékeket. Automatikusan lekéri a munkamenetet az authorization header és a ChatGPT-Account-ID beállításához. Nem `2xx` státusz esetén hibát dob (beleértve a HTTP 401/403 hibakódot).
- **Helyszín:** Új függvény a fájl végén (`../../src/api-client.ts:77`).

### 2. `../../src/markdown-converter.ts` (Új fájl)
- **Fő exportált egységek:**
  - `export function convertToMarkdown(conversationJson: any, localSaveTime: string): string`
  - `export function sanitizeFilename(title: string): string`
- **Tervezési elv (Deep Module):** Elrejti a ChatGPT bonyolult, elágazó csevegésgráf-struktúráját. A hívónak csak a nyers JSON-t és az időbélyeget kell átadnia, és visszakapja a kész Markdown stringet.
- **Logika:**
  - **Aktív ág bejárása:** A `current_node` csomóponttól indulva a `parent` mutatókat követve lépked vissza a gyökérig, majd ezt a listát megfordítja, hogy időrendi sorrendet kapjon.
  - **Szerepkör szűrés:** Csak azokat a csomópontokat tartja meg, ahol a `message.author.role` értéke `user` vagy `assistant`. A `system` és `tool` típusú üzenetek kimaradnak.
  - **Tartalom kinyerése:** Az üzenetek `content.parts` tömbjéből kinyeri a szöveges elemeket. Ha a tartalom nem szöveges (pl. kép vagy fájl csatolmány), a helyére egy `[Csatolmány: <eredeti_fájlnév_vagy_id>]` helyőrzőt szúr be.
  - **YAML Frontmatter:** Generálja a YAML fejlécet a `conversation_id` (a JSON gyökeréből), a `created_at` (a `create_time` másodperc alapú Unix timestamp ISO sémára konvertálásával) és a `model` mezőkkel (a `default_model_slug`-ból, fallbackként a legutolsó asszisztensi üzenet `model_slug`-jából, vagy `"unknown"` értékkel).
  - **Cím és időpont:** A csevegés címét `# Cím` alakban írja ki, alá szúrja a `> **Mentés időpontja:** YYYY-MM-DD HH:mm` sort (helyi idő).
  - **Címsanitáció:** A `sanitizeFilename` eltávolítja a tiltott karaktereket (`\ / : * ? " < > | !`), a whitespace-eket és felesleges kötőjeleket. Ha a tisztítás után nem marad karakter, az `"untitled"` nevet adja vissza fallbackként.

### 3. `../../src/file-manager.ts` (Új fájl)
- **Fő exportált egységek:**
  - `export async function backupExistingChats(backupDir: string): Promise<void>`
  - `export async function saveMarkdownChat(backupDir: string, index: number, title: string, content: string): Promise<string>`
- **Logika:**
  - **Rotációs biztonsági mentés:** A `backupExistingChats` megnézi, hogy a `<backupDir>/chats/` gyökerében vannak-e `.md` fájlok. Ha igen, létrehoz egy `<backupDir>/chats/backup/<YYYY-MM-DD_HH-mm-ss>/` mappát (helyi idő szerint), és átmozgatja oda az összes gyökérbeli `.md` fájlt. A `chats/attachments/` és a `chats/backup/` mappák tartalmát nem mozgatja vagy törli.
  - **Fájlírás:** A `saveMarkdownChat` kiszámítja a fájlnevet: `${String(index).padStart(3, '0')}-${sanitizeFilename(title)}.md` formátumban, majd kiírja a tartalmat UTF-8 kódolással.

### 4. `../../src/backup.ts` (Új fájl)
- **Fő exportált egységek:**
  - `export async function exportPersonalChats(config: AuthConfig, page: Page): Promise<BackupSummary>`
  - `export interface BackupSummary { listed: number; saved: number; failed: number; }`
- **Logika:**
  - **Orkesztráció:** Először meghívja a `backupExistingChats` funkciót. Ezt követően egy lapozó ciklust futtat (`offset = 0`, `limit = 28`), és lekéri a csevegéslistát.
  - **Lapozás és limit:** Minden oldalon bejárja a csevegéseket. Ha a feldolgozott csevegések száma eléri a `maxChats` limitet, leáll. Ha a `maxChats` értéke `null`, az összes csevegést feldolgozza, amíg el nem fogynak az oldalak.
  - **Késleltetés és egyedi lekérés:** Az egymást követő `fetchConversation` hívások előtt 1000 ms fix várakozást tart.
  - **Hibakezelés (Re-auth és folytatás):**
    - Ha a lista- vagy egyedi lekérés során `401 Unauthorized` vagy `403 Forbidden` hiba történik, a script leállítja a háttérböngészőt, konzolra írja a hibát, és meghívja a `handleAuthentication` funkciót interaktív böngészővel. Miután a felhasználó belépett, újraindítja a mentési folyamatot a legfrissebb munkamenettel.
    - Ha egyedi csevegésnél egyéb hiba lép fel (pl. 404, 5xx, JSON parsing hiba, fájlírási hiba), kiírja a hibát (cím + ID) a konzolra, a statisztikában a `failed` számlálót növeli, és folytatja a következő csevegéssel.
  - **Összegzés:** A vég elérésekor visszaadja a `BackupSummary` statisztikát, amit a CLI kiír a konzolra.
  - **Projekt-csevegések kiszűrése (védelmi réteg):** A `fetchConversationsPage` a lista-lekérésbe felveszi a `hide_snorlax=true` query paramétert, amiről éles ChatGPT API megfigyelés alapján feltételezhető, hogy elrejti a projekthez kötött ("Snorlax") csevegéseket. Mivel ez a viselkedés nem dokumentált, nem garantált API-szerződés, a `backup.ts` a lapozó ciklusban kliensoldalon is kiszűri azokat az elemeket, amelyeknek `conversation_template_id` mezője `g-p-` prefixű (defenzív, redundáns ellenőrzés). Ez a mechanizmus a spec.md azon követelményét szolgálja, hogy kizárólag a „Csevegések” sidebar-szekció elemei kerülhetnek az exportba, és a projekt-csevegések (Cycle 04 tárgya) semmiképp ne szivárogjanak be, még akkor sem, ha az API-szintű szűrés valamiért nem lenne hatásos.

### 5. `../../src/index.ts` (Módosítás)
- **Logika:** Frissíti a `main()` folyamatot: a sikeres hitelesítés után elindítja az authenticated böngészőt a `launchAuthenticatedBrowser(config)` segítségével, majd meghívja az `exportPersonalChats(config, page)` koordinátort. A folyamat végén lezárja a böngészőt és kiírja a statisztikát. Kezeli a re-auth hurkot.
- **Helyszín:** `main` függvény (`../../src/index.ts:29-39`).

## Új függőségek

Nincs új függőség.

## Konfiguráció és build változások

Nincs konfiguráció változás.

## Schema Artifaktumok

Nincs új séma artifaktum ebben a ciklusban.

## Tesztelési stratégia

- **E2E szint:** részleges mock. A tesztek során nem használunk valódi konténerizált stack-et, mivel a ChatGPT egy külső zárt API. A tesztelés a meglévő, bevált Playwright `route` elfogásos mockolási infrastruktúrára épül (Option 1).
- **Futó service-ek:** Nincs konténerizált szolgáltatás. A teszt futásakor a teszt keretrendszer indítja el a Playwright headless böngészőt, és lokálisan interceptálja a kéréseket.
- **Mock indoklás:** A belső ChatGPT API zárt, és csak hitelesített böngészőből érhető el. A valódi API-hoz való tesztelési kapcsolódás instabil lenne, és rate limitet, valamint Cloudflare blokkolást idézne elő. A Playwright route interceptorai garantálják a stabil, determinisztikus és gyors tesztelést.
- **Frontend/Browser E2E eszköz:** Playwright (Chromium)
- **Backend/Unit teszt eszköz:** Vitest

## Regressziós érintettség

Mivel meglévő hitelesítési és API-hívási mechanizmusokat érintünk, az alábbi tesztek regressziós futtatása szükséges:

| Tesztfájl / E2E script | Miért érintett |
|---|---|
| `../../test/unit/config.test.ts` | Alapkonfiguráció betöltésének ellenőrzése. |
| `../../test/integration/api-client.test.ts` | Az egyedi csevegéslekérés API hívásának helyes működése. |
| `../../test/e2e/auth-session.test.ts` | A hitelesítési állapot betöltése és az interaktív bejelentkezés ágai változatlanul kell működjenek. |

## Teszt specifikáció

### Lifecycle

| Szint | Mikor írjuk | Mikor futtatjuk | Mit blokkol |
|---|---|---|---|
| Unit | implementáció ELŐTT | minden commit | RED→GREEN ciklus |
| Integrációs | implementáció UTÁN | kézzel/CI-ban | ciklus lezárás |
| E2E | implementáció UTÁN | kézzel/CI-ban | ciklus lezárás |

### Unit tesztek

#### `../../test/unit/markdown-converter.test.ts` (új)

| TC-ID | Scenario | Input | Elvárt kimenet |
|---|---|---|---|
| TC-03-01 | Aktív ág kinyerése elágazásból | Csevegés gráf `current_node`-dal és parent lánccal | Csak az aktív lánc csomópontjai időrendben (megfordítva) |
| TC-03-02 | Nem támogatott üzenetek szűrése | Olyan gráf, amiben `system` és `tool` üzenet is van | Csak `user` és `assistant` szerepű üzenetek maradnak meg |
| TC-03-03 | Modell fallback keresés | 1: `default_model_slug` létezik. 2: default hiányzik, de utolsó asszisztensnél van metadata. 3: egyik sincs | 1: default modell. 2: asszisztens modell. 3: "unknown" |
| TC-03-04 | Címsanitáció és üres cím kezelése | Címek: `"Test/Chat?"`, `"咖啡"`, `"  "`, `"*?!"` | `"Test-Chat"`, `"咖啡"`, `"untitled"`, `"untitled"` |
| TC-03-05 | Nem támogatott multimodális tartalom | Üzenet nem szöveges csatolmánnyal (kép/fájl) | A Markdownban a helyőrző: `[Csatolmány: <id_vagy_nev>]` |

#### `../../test/unit/file-manager.test.ts` (új)

| TC-ID | Scenario | Input | Elvárt kimenet |
|---|---|---|---|
| TC-03-06 | Biztonsági mentés rotálása | `chats/` mappában meglévő `.md` fájlok | Létrejön a `chats/backup/<timestamp>` mappa, és a `.md` fájlok oda mozognak. Az `attachments/` mappa érintetlen marad. |
| TC-03-07 | Sorszámozott mentés | index `1`, cím `"Kávé"`, tartalom `"..."` | Létrejön a `chats/001-kave.md` fájl a helyes tartalommal |

### Integrációs tesztek

#### `../../test/integration/backup.test.ts` (új)

1. `exportPersonalChats` hívás sikeres mockolt API-val (2 oldalnyi csevegéslista, összesen 3 csevegés).
   -> Várjuk a 3 Markdown fájl létrejöttét a `chats/` mappában `001-`, `002-`, `003-` prefixszel.
2. `exportPersonalChats` hívás `maxChats = 1` limitációval.
   -> Csak az 1. csevegés kerül letöltésre, a folyamat leáll.
3. `exportPersonalChats` hívás, ahol a lista lekérdezése 401 Unauthorized hibát ad vissza.
   -> A koordinátor továbbdobja a 401 Unauthorized hibát a hívónak, hogy elindulhasson az interaktív re-auth.
4. `exportPersonalChats` hívás, ahol a 2. csevegés letöltése 500-as hibára fut, de az 1. és 3. sikeres.
   -> A script nem áll le teljesen, a 2. csevegést sikertelennek jelöli a konzolon, de az 1. és 3. Markdown fájlt elmenti, és a statisztikában `saved: 2, failed: 1` szerepel.

### E2E tesztek

#### `../../test/e2e/personal-chat-export.test.ts` (új)

1. A fő CLI program indítása szimulált API-környezetben (Playwright route interception a `/api/auth/session`, `/backend-api/conversations` és `/backend-api/conversation/<id>` végpontokra).
   -> A program hiba nélkül lefut, a konzolon megjelenik a futási összegzés (pl. `Mentett chatek száma: 3`). A `chatGTP-backup/chats/` mappában létrejön a 3 darab formázott Markdown fájl sorszámozva, érvényes YAML frontmatterrel és tartalommal.

## Végrehajtási sorrend

1. **RED Fázis (Unit tesztek):** Hozzuk létre a `../../test/unit/markdown-converter.test.ts` és `../../test/unit/file-manager.test.ts` fájlokat a specifikált tesztesetekkel. Futtassuk őket, hogy lássuk a hibákat (RED).
2. **GREEN Fázis (Segédmodulok):**
   - Implementáljuk a `../../src/markdown-converter.ts` konvertálót és címsanitálót.
   - Implementáljuk a `../../src/file-manager.ts` fájlrotációs és mentési funkcióit.
   - Futtassuk a unit teszteket, amíg mindegyik sikeres nem lesz (GREEN).
3. **API Kliens bővítés:** Adjuk hozzá a `fetchConversationsPage` függvényt a `../../src/api-client.ts` fájlhoz.
4. **Koordinátor megírása:** Implementáljuk a `../../src/backup.ts` folyamatvezérlőt a lapozással, várakozással, re-auth triggereléssel és hibakezeléssel.
5. **Integrációs és E2E tesztek:** Hozzuk létre a `../../test/integration/backup.test.ts` és `../../test/e2e/personal-chat-export.test.ts` fájlokat.
6. **CLI integráció:** Frissítsük a `../../src/index.ts` fájl `main()` metódusát az exportáló folyamat elindításához és a statisztika naplózásához.
7. **Validáció:** Futtassuk a teljes tesztcsomagot és ellenőrizzük a típusokat.
8. **Dokumentáció:** Frissítsük a `../../README.md` és `../../LLD.md` fájlokat a megvalósított struktúrának megfelelően.

## Ellenőrzési stratégia

A fázisok fejlesztése és ellenőrzése során az alábbi konkrét parancsokat futtatjuk:

```bash
# TypeScript típusellenőrzés futtatása
npm run typecheck

# Markdown konverter unit tesztjeinek futtatása
npx vitest run test/unit/markdown-converter.test.ts

# Fájlkezelő unit tesztjeinek futtatása
npx vitest run test/unit/file-manager.test.ts

# API kliens integrációs tesztjeinek futtatása (regresszió)
npx vitest run test/integration/api-client.test.ts

# Mentési koordinátor integrációs tesztjeinek futtatása
npx vitest run test/integration/backup.test.ts

# E2E tesztek futtatása (hitelesítés regresszió és teljes export folyamat)
npx vitest run test/e2e/auth-session.test.ts
npx vitest run test/e2e/personal-chat-export.test.ts
```

## Kockázatok és döntési pontok

- **Rate limit (429-es hiba):** Ha az OpenAI váratlanul szigorúbb rate limitet vezet be, a fix 1 másodperces késleltetés kevés lehet. *Kezelés:* A késleltetést paraméterezhetővé tesszük, hogy szükség esetén a `config.json`-ből állítható legyen, de alapértelmezetten 1000 ms marad.
- **Folyamat megszakadása re-auth miatt:** Ha sokáig tart a bejelentkezés a non-headless böngészőben, időtúllépés léphet fel. *Kezelés:* A `runInteractiveLogin` timeoutját megemeljük vagy konfigurálhatóvá tesszük, de az E2E tesztekben azonnal mockoljuk a sikeres belépést.
- **Fájlnév ütközés normalizálás után:** Ha két csevegés címe szinte azonos (csak a tiltott karakterekben különböznek), a normalizálás utáni fájlnevük azonos lenne. *Kezelés:* Mivel a sidebar sorrendje szerinti egyedi sorszámot (pl. `001-`, `002-`) prefixként megkapja minden fájl, ez garantálja az egyediséget, így nem írják felül egymást.
