# ChatGPT Backup Script Specifikáció

Ez a specifikáció leírja a ChatGPT (Team előfizetés) beszélgetések és projektek automatizált, strukturált kimentését (exportálását) végző Node.js script működését és felépítését.

## 1. Technológiai Stakk és Megközelítés

- **Környezet:** Node.js (v18+)
- **Böngésző automatizáció:** Playwright (Chromium)
- **Kinyerési módszer:** Hibrid / API-alapú megközelítés. A Playwright belép a ChatGPT webes felületére, majd a meglévő böngésző munkamenetet (Auth tokent és sütiket) használva a háttérben közvetlenül a ChatGPT belső API-ját (`backend-api`) hívja le a beszélgetések és projektek listázásához, illetve a chatek részletes JSON tartalmának letöltéséhez.
- **Előnyök:** 
  - Nem függ az UI (DOM) folyamatos változásaitól.
  - Gyors és pontos (megőrzi a táblázatokat, kódblokkokat, matematikai képleteket eredeti formájukban).
  - Bypasselhető vele a Cloudflare és a 2FA az interaktív első belépésnek köszönhetően.

## 2. Hitelesítés és Munkamenet Kezelés (Session Persistence)

1. **Első futtatás (Interaktív mód):**
   - A script elindít egy látható (non-headless) Chromium böngészőt a ChatGPT oldallal (`https://chatgpt.com/`).
   - Megvárja, amíg a felhasználó manuálisan belép (pl. Google, Microsoft, vagy e-mail + jelszó + 2FA kód).
   - Miután a belépés sikeres volt (a script észleli a ChatGPT főoldalt vagy a szükséges API fejléceket), a script kimenti a munkamenet állapotát (sütik és Local Storage) egy helyi `auth_state.json` fájlba.
   - A böngésző bezáródik.

2. **További futtatások (Háttér mód):**
   - A script betölti az `auth_state.json` fájlt, és a háttérben (headless módban) indítja el a Playwright-ot.
   - Ha a munkamenet lejárt (pl. 401 Unauthorized hiba az API hívásoknál), a script figyelmeztetést küld, és újra interaktív módba vált a bejelentkezés frissítéséhez.

## 3. Konfiguráció (`config.json`)

A script a gyökérkönyvtárban lévő `config.json` fájlból olvassa a beállításokat. Példa konfiguráció:

```json
{
  "backupDir": "./chatGTP-backup",
  "maxChats": null,
  "headless": true,
  "authStatePath": "./auth_state.json"
}
```
- `backupDir`: A mentések célmappája (alapértelmezetten `./chatGTP-backup`).
- `maxChats`: Legfeljebb ennyi csevegést töltsön le (ha `null`, akkor az összes beszélgetést letölti a kezdetekig).
- `headless`: `true` esetén a böngésző a háttérben fut (kivéve az első hitelesítést).
- `authStatePath`: A bejelentkezési adatok tárolási útvonala.

## 4. Mappa- és Fájlstruktúra

A mentés helyén (`backupDir`) a következő struktúrát hozza létre a script:

```text
chatGTP-backup/
├── chats/
│   ├── attachments/
│   │   ├── 001-image.png
│   │   └── ...
│   ├── 001-elso-cseveges-neve.md
│   ├── 002-masodik-cseveges.md
│   └── ...
└── projects/
    ├── Projekt-A-Neve/
    │   ├── attachments/
    │   │   ├── 001-csatolmany.pdf
    │   │   └── ...
    │   ├── 001-projekt-chat-1.md
    │   ├── 002-projekt-chat-2.md
    │   └── ...
    └── Projekt-B-Neve/
        ├── attachments/
        └── ...
```

### Szabályok:
1. **Deduplikáció:** A `chats` mappa kizárólag a személyes, projekthez nem kapcsolódó csevegéseket tartalmazza. A projektekhez tartozó csevegések csak a `projects/<projekt-név>/` mappában szerepelnek.
2. **Sorszámozás:** A fájlok neve sorszám prefixet kap (`001-`, `002-`, stb.). A sorszámozás a ChatGPT sidebarjában látható sorrendet követi: **fentről lefelé**, azaz a legfrissebb/legújabb beszélgetés kapja a legkisebb számot (`001-`).
3. **Fájlnév tisztítás:** A csevegések és projektek címeiből a fájlrendszer által nem engedélyezett karaktereket (pl. `\`, `/`, `:`, `*`, `?`, `"`, `<`, `>`, `|`) kötőjellel (`-`) helyettesítjük.
4. **Csatolmányok (Attachments):**
   - A személyes csevegések csatolmányai (képek, dokumentumok) a `chats/attachments/` mappába töltődnek le, egyedi névvel (pl. `001-<eredeti-nev>`).
   - A projektek csevegéseinek csatolmányai az adott projekt mappáján belüli `attachments/` mappába kerülnek (pl. `projects/Projekt-A-Neve/attachments/`).
   - A Markdown fájlokban helyi relatív hivatkozással (pl. `![Kép](attachments/001-image.png)`) hivatkozunk rájuk.

## 5. Fájlformátum (Markdown)

Minden csevegést egy-egy `.md` fájlba mentünk. A fájl felépítése:

````markdown
---
conversation_id: "uuid-sorozat-helye"
created_at: "2026-07-23T13:30:00Z"
model: "gpt-4o"
project: "Projekt-A-Neve" (csak ha projekt chat)
---

# Eredeti Csevegés Címe

> **Mentés időpontja:** 2026-07-23 15:32

---

### Felhasználó
Itt szerepel a felhasználó üzenete...

### ChatGPT
Itt szerepel a ChatGPT válasza kódblokkokkal:

```javascript
console.log("Hello World");
```

---

### Felhasználó
Következő kérdés...
````

### Szabályok:
- **Aktív ág:** Csak a csevegés aktív (jelenleg látható) ágát exportáljuk. A szerkesztett üzenetek korábbi verziói vagy a regenerált válaszok elvetett változatai nem kerülnek mentésre, megőrizve a lineáris, tiszta olvashatóságot.
- **YAML Frontmatter:** Minden fájl tetején kötelezően szerepelnek a metaadatok (`conversation_id`, `created_at`, `model`, és opcionálisan `project`).


## 6. Inkrementális Mentés (Incremental Backup)

A script támogatja a többszöri futtatást anélkül, hogy mindent újra le kellene töltenie:
1. Lekéri a csevegések listáját az API-ról (frissítési időponttal együtt).
2. Összehasonlítja a ChatGPT-ben lévő utolsó módosítás dátumát a helyben már létező Markdown fájlok YAML fejlécében lévő dátummal, vagy ellenőrzi a fájl létezését.
3. Csak azokat a csevegéseket tölti le újra, amelyek:
   - még nem léteznek helyben (új csevegések),
   - vagy amelyek utolsó módosítási ideje frissebb, mint a helyi fájl mentése (új üzenet érkezett a csevegésbe).
4. Ha egy csevegést újra le kell tölteni, felülírja a helyi fájlt a legfrissebb verzióval.

## 7. Fejlesztési Lépések és Implementációs Terv

A script fejlesztése az alábbi lépésekben fog történni:
1. **Előkészületek:** Projekt inicializálás (`package.json`, függőségek: `playwright`, `dotenv`, stb. telepítése).
2. **Bejelentkezés & Auth Mentés:** Az interaktív bejelentkezést és az `auth_state.json` kimentését/visszatöltését végző modul megírása.
3. **API Felderítés és Lekérdezés:** A ChatGPT API hívások szimulálása a Playwright böngésző kontextusában (pl. `page.evaluate()` segítségével végzett `fetch` kérések a hitelesített fejlécekkel).
4. **Mentési Logika ( chats & projects ):** A csevegés- és projektlisták bejárása, mappa-hierarchia felépítése.
5. **Konvertáló Motor:** A ChatGPT JSON válaszainak lefordítása tiszta Markdown formátumra, a csatolmányok letöltésének kezelése.
6. **Inkrementális Logika:** A meglévő mentések ellenőrzése és csak a változások letöltése.
7. **Hibakezelés és Rate Limiting:** A ChatGPT API sebességkorlátainak (rate limit) tiszteletben tartása (késleltetések beépítése az API hívások közé) és a hálózati hibák kezelése.

## 8. Ciklus 03: Személyes Csevegések Exportálása (Implementált Modulok)

Ez a ciklus hozzáadta a személyes csevegések lapozott lekérdezését és a Markdown formátumban való mentésüket az alábbi új modulokkal:

### 1. Markdown Konverter (`src/markdown-converter.ts`)
- **`sanitizeFilename(title: string): string`**: Tisztítja a csevegések címét a nem engedélyezett fájlrendszer-karakterek (`\ / : * ? " < > | !`) eltávolításával, felesleges kötőjelek/szóközök összevonásával. Fallbackként `"untitled"` nevet ad vissza.
- **`convertToMarkdown(conversationJson: any, localSaveTime: string): string`**: Bejárja a csevegés gráfját a `current_node`-tól visszafelé a parent mutatókat követve, megfordítja a sorrendet időrendivé, kiszűri a `user` és `assistant` üzeneteket, behelyettesíti a nem-szöveges elemeket `[Csatolmány: <név_vagy_id>]` jelöléssel, és YAML frontmattert generál (`conversation_id`, `created_at`, `model`).

### 2. Fájlkezelő (`src/file-manager.ts`)
- **`backupExistingChats(backupDir: string): Promise<void>`**: Ha vannak korábbi `.md` fájlok a `chats/` gyökerében, átmozgatja őket a `chats/backup/<YYYY-MM-DD_HH-mm-ss>/` mappába (helyi időbélyeggel). Az `attachments/` és `backup/` mappák tartalmát érintetlenül hagyja.
- **`saveMarkdownChat(backupDir: string, index: number, title: string, content: string): Promise<string>`**: Lowercase-re és ékezetmentesre normalizálja a címet, majd menti a csevegést sorszámozva (pl. `001-<cím>.md`) UTF-8-ban.

### 3. Mentési Koordinátor (`src/backup.ts`)
- **`exportPersonalChats(config: AuthConfig, page: Page): Promise<BackupSummary>`**: Elvégzi a rotációs mentést, majd lapozva (`offset` és `limit=28` használatával) lekéri a csevegések listáját. Fixen 1000 ms késleltetést tart az egyedi csevegések lekérése előtt. Kezeli a hálózati és parsing hibákat, a 401/403 hitelesítési hibákat pedig továbbdobja a hívónak.

