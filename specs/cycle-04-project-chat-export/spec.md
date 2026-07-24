# Cycle 04: Projektek és projekt-specifikus chatek mentése

**Státusz:** `Tervezésre kész`

## Célkitűzés

A ChatGPT Team előfizetésekhez tartozó projektek (Workspace Projects) és a bennük lévő csevegések automatizált, strukturált kimentése. A cél, hogy minden projekt a saját nevével ellátott alkönyvtárba kerüljön, a hozzájuk tartozó csevegések pedig ne szerepeljenek a személyes csevegések (`chats/`) könyvtárában (deduplikáció).

## Architektúra / folyamat leírás

Az alábbi folyamat ábrázolja a teljes mentési láncot a projektek felderítésével és a személyes csevegések deduplikálásával.

```mermaid
graph TD
    A["Mentési folyamat indítása"] --> B["① Projektek listájának lekérése<br/>GET /backend-api/gizmos/snorlax/sidebar"]
    B --> C["② Projektek bejárása (Loop)"]
    C --> D["③ Projekt csevegéseinek lekérése<br/>GET /backend-api/gizmos/{id}/conversations"]
    D --> E["④ Csevegések mentése<br/>projects/{projekt-nev}/{sorszam}-{cim}.md"]
    E --> F["⑤ Csevegés ID-k regisztrálása a deduplikációs halmazba"]
    F --> C
    C -- "Minden projekt kész" --> G["⑥ Személyes csevegések listájának lekérése<br/>GET /backend-api/conversations"]
    G --> H["⑦ Személyes csevegések bejárása (Loop)"]
    H --> I{"⑧ Csevegés ID szerepel a<br/>deduplikációs halmazban?"}
    I -- "Igen" --> J["⑨ Kihagyás (már projektként elmentve)"]
    I -- "Nem" --> K["⑩ Csevegés mentése<br/>chats/{sorszam}-{cim}.md"]
    J --> H
    K --> H
    H -- "Minden személyes chat kész" --> L["Mentés befejezése"]
```

## Komponensek és viselkedés

### 1. Projektek listázása (Project Discovery)
- **API Végpont:** `GET /backend-api/gizmos/snorlax/sidebar?owned_only=true&conversations_per_gizmo=0&limit=100&cursor={cursor}`
- **Hitelesítés:** A kérésnek tartalmaznia kell a `ChatGPT-Account-ID` fejlécet a hitelesített Workspace/Team Account ID-val (a `/api/auth/session` válaszból nyerve).
- **Adatszerkezet:** A válaszban lévő `items` tömb minden eleme egy-egy projektet reprezentál. A projekt egyedi azonosítója a `gizmo.gizmo.id` (pl. `g-p-12345`), a megjelenített neve pedig a `gizmo.gizmo.display.name`.
- **Lapozás:** Ha a válaszban visszaadott `cursor` nem null vagy undefined, a lekérdezést addig ismételjük a következő kurzor-értékkel, amíg az összes projektet le nem kérjük.

### 2. Projekt-csevegések listázása
- **API Végpont:** `GET /backend-api/gizmos/{gizmo_id}/conversations?cursor={cursor}&limit=100&owned_only=true`
- **Hitelesítés:** Szükséges a `ChatGPT-Account-ID` fejléc.
- **Működés:** Az adott projekt ID alapján lekéri a csevegések listáját.
- **Lapozás:** Hasonlóan a projekt-listához, ha a válaszban kapott `cursor` mező értéke érvényes (nem null), a csevegések lekérdezését a következő kurzorral ismételjük, amíg az összes projekt-csevegést fel nem térképezzük.

### 3. Csevegés letöltése és mentése
- **API Végpont:** `GET /backend-api/conversation/{conversation_id}`
- **Hitelesítés:** A kérésben kötelező átadni a projekthöz tartozó `workspace_id`-t a `ChatGPT-Account-ID` fejlécben.
- **Throttling (Sebességkorlátozás):** Az egymást követő csevegés-lekérdezések (mind a projekteken belüli, mind a személyes csevegések) elküldése között a scriptnek fix 1 másodperces (1000 ms) várakozási időt kell tartania az OpenAI rate limit (HTTP 429) elkerülése érdekében.
- **Fájlrendszer struktúra és Rotációs mentés:**
  - **Rotációs mentés (indításkor):** Ha a mentés indításakor a `projects/` könyvtár már létezik és nem üres, a script létrehoz benne egy `backup/` alkönyvtárat. Azon belül egy időbélyeges mappát hoz létre (`projects/backup/<YYYY-MM-DD_HH-mm-ss>/`), majd a `projects/` gyökérkönyvtárában található összes korábbi projekt-alkönyvtárat és fájlt átmozgatja ide (kivéve magát a `projects/backup/` könyvtárat).
  - Minden projekt saját alkönyvtárat kap: `projects/{projekt-nev}/` (pl. `projects/berki-science/`).
  - **Névütközés kezelése:** Ha a lekérdezett projektek között névütközés lép fel (több projektnek is megegyezik a tisztított megjelenített neve), az érintett projektek mappaneveit a projekt egyedi azonosítójával (ID) egészítjük ki (pl. `projects/berki-science-g-p-12345/`). Ha nincs ütközés, marad a tiszta név.
  - A projekt-csevegéseket sorszámozva mentjük el az alkönyvtárba: `projects/{projekt-nev}/001-{cseveges-neve}.md`.
  - A sorszámozás (pl. `001-`) a csevegések frissítési sorrendjét követi: a legfrissebb kapja a legkisebb sorszámot.
- **Markdown formátum és konverziós szabályok:**
  - A projekt-csevegések konverziója ugyanazzal a közös Markdown-konverter modullal történik, mint a személyes csevegéseké, garantálva az összes korábbi hibajavítás és formázási eredmény megőrzését és konzisztens működését.
  - A YAML frontmatter tartalmaz egy plusz `project` mezőt a projekt megjelenített nevével (pl. `project: "Berki-Science"`).
  - A beszélgetések konvertálásakor a személyes csevegésekhez korábban bevezetett összes javításnak és szabálynak érvényesnek kell lennie:
    - **Csatolmányok kezelése:** A csatolmányok hivatkozásai (helyőrzői) akkor is helyesen jelenjenek meg, ha a fájl/üzenet közvetlenül a csatolmánnyal kezdődik.
    - **Kódblokkok lezárása:** A csevegés végén lévő, lezáratlan kódblokkokat (nyitott ` ``` `) a konverternek automatikusan le kell zárnia a Markdown generálásakor.
    - **Formázások és blockquote:** A ChatGPT által használt blockquote-ok és kiemelések a megfelelő Markdown formátummal (`> `) jelenjenek meg.
    - **Duplikált címek elkerülése:** Meg kell akadályozni a duplikált `### ChatGPT` vagy `### Felhasználó` címek egymás utáni megjelenését (pl. ha az API válaszban egymást követő üzenetblokkok szerepelnek ugyanattól a szerepkörtől).
    - **Fájlhivatkozások fallback:** Ha a ChatGPT kizárólag egy fájlhivatkozással (fájl csatolmánnyal) válaszolt szöveg nélkül, a konverter akkor is generálja le a megfelelő fájlhivatkozást/helyőrzőt, hogy ne maradjon üres a válasz.

### 4. Konzol kimenet és haladás jelzése (Progress Indicator)
- A script a képernyőn (konzolon) folyamatos visszajelzést ad a mentés aktuális állásáról.
- Amikor megkezdődik egy projekt mentése, a script egy új sorba kiírja:
  `saving project: <projekt-neve> 0/<összes csevegés száma>`
- Miközben a projekt csevegéseit menti le a script, a sor végén lévő számlálót (a `/` előtti részt) folyamatosan növeli (pl. `saving project: berki-science 1/24`, majd `saving project: berki-science 2/24` stb.), a kurzor pozícióját ugyanazon a soron tartva (pl. `\r` carriage return segítségével).
- Miután az adott projekt összes csevegése lementésre került, a script lezárja a sort egy újsor (`\n`) karakterrel, és a következő projekt mentését vagy a személyes csevegések mentését új sorban kezdi meg.

### 5. Deduplikáció
- A személyes csevegések exportálása során a script ellenőrzi a csevegés ID-ját.
- Ha a csevegés ID-ja korábban már lementésre került valamelyik projekt részeként, a script átugorja (nem menti le a `chats/` mappába).

### 6. Hibakezelés
- **Projektek vagy projekt-csevegések lekérdezésének hibája:** Ha az API hívása sikertelen (pl. hálózati hiba, 5xx, vagy 4xx hibakód), a script naplózza a hibát, és leáll (exit 1), mivel a hiányos listázás sértené a deduplikáció teljességét.
- **Egyedi csevegés letöltésének hibája:** Ha egy konkrét csevegés letöltése sikertelen, a script naplózza a hibát, de nem áll le teljesen, hanem folytatja a többi csevegés mentésével.
- **Munkamenet érvénytelensége (401/403):** Ha az API hitelesítési hibát ad vissza, a script leáll, és jelzi a felhasználónak, hogy új interaktív bejelentkezésre van szükség (vissza a Cycle 01-hez).

## Out of scope

- Csatolmányok letöltése (ez a Cycle 05 feladata).
- Inkrementális mentés a fájlok YAML fejlécében lévő dátumok alapján (ez a Cycle 06 feladata).

## Hivatkozott fájlok

- [conventions.md](../../conventions.md)
- [LLD.md](../../LLD.md)
- [system-overview.md](../../docs-generated/system-overview.md)

## Teszt specifikáció

- **Mock teszt esetek:**
  - Mock API-val szimulálunk egy olyan Team fiókot, amely 2 projektet tartalmaz (pl. `Projekt-A` és `Projekt-B`), mindegyikben 2 csevegéssel.
  - A személyes csevegések listája tartalmazzon olyan csevegéseket is, amelyek a projektekhez tartoznak, valamint tisztán személyes csevegéseket is.
- **Elvárt kimenet ellenőrzése:**
  - Ha a `projects/` mappa nem volt üres, a korábbi tartalmak átkerülnek a `projects/backup/<YYYY-MM-DD_HH-mm-ss>/` könyvtárba.
  - Létrejön a `projects/Projekt-A/` és `projects/Projekt-B/` mappa az új futásból származó adatokkal.
  - A projektek mappájában ott vannak a csevegések Markdown fájljai a megfelelő sorszámozással és YAML frontmatter `project` mezővel.
  - A `chats/` mappában csak a személyes chatek jönnek létre, a projekt-chatek nem duplikálódnak ide.

## Kockázatok

- **Workspace azonosító eltérések:** Ha a `ChatGPT-Account-ID` fejléc hibás vagy hiányzik, a ChatGPT API 404 vagy 403 hibát ad vissza.
- **Speciális karakterek a projekt nevében:** Ha a projekt neve a fájlrendszer számára tiltott karaktereket tartalmaz, a mappa létrehozása sikertelen lehet sanitizáció nélkül.

## Definition of done

- [ ] A projektlista lekérdezése sikeresen lefut és bejárja az összes elérhető projektet.
- [ ] Ha a `projects/` mappa nem üres indításkor, a korábbi tartalom sikeresen archiválásra kerül a `projects/backup/<időbélyeg>/` mappába.
- [ ] A projekt-csevegések lekérdezése és mentése lefut az összes projektre a megfelelő `projects/{projekt-nev}/` mappába.
- [ ] A Markdown frontmatter tartalmazza a `project: "{projekt-nev}"` kulcsot a projekt-csevegéseknél.
- [ ] A projekt csevegések Markdown formázása megegyezik a korábban javított személyes csevegések formázási szabályaival (csatolmányok az üzenet elején, nyitott kódblokkok lezárása, blockquote-ok, duplikált ChatGPT címek kiszűrése, fallback fájlhivatkozások).
- [ ] A konzolon a haladásjelzés (Progress Indicator) megfelelően, egy sorban frissülve jelzi a projektek mentési állapotát (`saving project: név x/y`), majd tiszta új sorban záródik.
- [ ] A deduplikáció működik: egyetlen projekt-csevegés sem kerül mentésre a `chats/` mappába.
- [ ] Rendelkezésre áll egy E2E szintű elfogadási teszt, amely szimulált API-környezetben ellenőrzi a teljes projekt-alapú exportálást, a rotációs mentést, a konzol-progress kimenetet és a személyes chatek közötti deduplikációt.
