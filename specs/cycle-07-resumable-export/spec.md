# Cycle 07: Megszakítható és folytatható exportálás

**Státusz:** `Piszkozat`

## Célkitűzés

A letöltési folyamat megszakíthatóságának és folytathatóságának biztosítása. Ha a mentési folyamat megszakad (pl. hálózati hiba, rate limit korlátokba ütközés, manuális megszakítás vagy áramszünet miatt), a script a legközelebbi indításkor ne kezdje elölről a teljes letöltést, hanem ott folytassa, ahol abbahagyta. Ehhez a folyamat kezdetén egy letöltési tervet (plan) készít, és a folyamat előrehaladtával folyamatosan menti az állapotot.

## Architektúra / folyamat leírás

Az alábbi folyamatábra szemlélteti az exportálási folyamat indítását és a letöltési terv kezelését:

```mermaid
flowchart TD
    A["Indítás"] --> B{"Létezik korábbi tervfájl?"}
    
    B -- "① Igen" --> C["Felhasználó megkérdezése (Folytatás / Újrakezdés)"]
    B -- "② Nem" --> F["Biztonsági mentés rotáció futtatása\n(Meglévő fájlok archiválása)"]
    
    C -- "Folytatás" --> D["Tervfájl betöltése"]
    D --> E["Rotáció kihagyása\n(Meglévő fájlok megtartása)"]
    E --> H["Letöltési folyamat indítása a terv alapján\n(Csak a nem completed elemek letöltése)"]
    
    C -- "Újrakezdés" --> G["Régi tervfájl törlése"]
    G --> F
    
    F --> I["API lekérdezések a teljes lista összeállításához\n(Projektek, projekt chatek, privát chatek)"]
    I --> J["Új tervfájl létrehozása és mentése\n(Minden elem 'pending' státusszal)"]
    J --> H
    
    H --> K{"Van még letöltendő elem?"}
    K -- "Igen" --> L["Következő csevegés letöltése és mentése"]
    L --> M{"Sikeres letöltés?"}
    M -- "Igen" --> N["Állapot frissítése: 'completed'\nTervfájl mentése lemezre"]
    M -- "Nem" --> O["Állapot frissítése: 'failed'\nTervfájl mentése lemezre"]
    N --> K
    O --> K
    
    K -- "Nem" --> P["Tervfájl törlése (vagy 'done' státusz)\nFutási összegzés megjelenítése"]
    P --> Q["Befejezés"]
```

## Komponensek és viselkedés

### 1. Letöltési terv (Plan) fájl és állapotmodell

A letöltési folyamat követésére egy strukturált JSON fájlt használunk, melynek neve **`download-plan.json`**. 
Ez a tervfájl a megadott mentési könyvtáron belül (`backupDir`) jön létre.

A tervfájl az alábbi adatokat tartalmazza:
- Globális metaadatok (létrehozás dátuma, célkönyvtár, globális állapot).
- A letöltendő csevegések lapos, strukturált listája, ahol minden csevegésnél szerepelnek az azonosításhoz és mentéshez szükséges adatok:
  - Csevegés egyedi azonosítója (`id`).
  - Típusa (`personal_chat` vagy `project_chat`).
  - Projekt-specifikus adatok (ha `project_chat`): projekt azonosító (`projectId`), név (`projectName`), célmappa (`projectFolder`).
  - Letöltési állapot (`status`): `pending` | `completed` | `failed`.
  - Hibaüzenet sikertelenség esetén (`error`).

#### Tervfájl JSON séma példa:

```json
{
  "version": "1.0",
  "created": "2026-08-03T17:40:45+02:00",
  "status": "in_progress",
  "backupDir": "./chatGTP-backup",
  "items": [
    {
      "id": "c-1111",
      "type": "project_chat",
      "title": "Projekt indító dokumentumok",
      "projectId": "g-p-123456",
      "projectName": "Project Alpha",
      "projectFolder": "project-alpha",
      "status": "pending",
      "error": null
    },
    {
      "id": "c-2222",
      "type": "personal_chat",
      "title": "Kávépörkölési receptek",
      "status": "completed",
      "error": null
    }
  ]
}
```

### 2. CLI Belépési Pont viselkedése indításkor

A parancssori alkalmazás indításakor a következő parancssori argumentumok (kapcsolók) adhatók meg a konfigurációs fájl elérési útja mellett:
- `--resume`: Kényszeríti a meglévő letöltési terv folytatását (ha létezik), megkerülve az interaktív kérdést.
- `--fresh`: Kényszeríti az új letöltési terv létrehozását (újrakezdés), törölve a meglévő tervfájlt és elindítva az archiválási rotációt, megkerülve az interaktív kérdést.

A belépési pont logikája a következő lépések szerint ellenőrzi a futási állapotot:
- Ha a parancssorban megadták a `--fresh` kapcsolót és létezik korábbi tervfájl, a script törli azt, lefuttatja a rotációt, lekéri a teljes listát és új tervfájlt generál.
- Ha a parancssorban megadták a `--resume` kapcsolót és létezik korábbi tervfájl, a script betölti azt, figyelmeztető üzenetet jelenít meg a felhasználónak, és folytatja a letöltést rotáció nélkül.
- Ha nincs megadva kapcsoló, de létezik korábbi tervfájl:
  - **Interaktív környezetben (van TTY):** Interaktív prompt segítségével megkérdezi a felhasználót a folytatásról:
    *"Megszakított letöltési terv található. Szeretné folytatni a korábbi mentést? (Igen / Nem, újrakezdés)"*
    - Ha a felhasználó a **Folytatást** választja: a script betölti a tervet, figyelmeztető üzenetet jelenít meg, és a rotációt kihagyva folytatja a letöltést.
    - Ha az **Újrakezdést** választja: a script törli a régi tervet, lefuttatja a rotációt, és új tervet hoz létre.
  - **Nem-interaktív környezetben (nincs TTY, pl. CI vagy háttérben futó script):** A script automatikusan a **folytatás** (`--resume`) mellett dönt, betölti a tervfájlt, figyelmeztető üzenetet jelenít meg a konzolon, és rotáció nélkül folytatja a letöltést.
- Ha nem létezik korábbi tervfájl, a folyamat kapcsolóktól függetlenül az új letöltés logikáját követi (rotáció + teljes lista lekérése + új tervfájl generálása).

**Folytatáskor megjelenő figyelmeztetés:**
Bármelyik ágon is történik meg a terv folytatása (interaktív vagy nem-interaktív), a scriptnek az alábbi figyelmeztetést kötelező kiírnia a konzolra az indításkor:
> *„Figyelem: A korábbi letöltési terv folytatódik. A terv elkészítése óta a ChatGPT-ben létrejött új csevegések és projektek ebben a futamban nem kerülnek letöltésre! Az új csevegések letöltéséhez futtasson egy tiszta mentést a `--fresh` kapcsolóval.”*

### 3. Mentési folyamat (Letöltés és frissítés)

- A letöltés során a script a tervfájlban szereplő listát dolgozza fel.
- Csak azokat az elemeket kísérli meg letölteni, amelyek állapota `pending` vagy `failed`. A `completed` állapotú elemeket átugorja.
- Minden egyes csevegés (valamint a hozzá tartozó csatolmányok) sikeres letöltése és lemezre mentése után az adott elem állapota `completed`-re frissül, és a tervfájl azonnal mentésre kerül a lemezre.
- Ha egy csevegés letöltése meghiúsul (és az összes engedélyezett retry kísérlet kimerült), az elem állapota `failed`-re módosul a hibaüzenet rögzítésével, és a tervfájl mentésre kerül.
- Miután a tervben szereplő összes elem feldolgozása befejeződött:
  - Ha minden elem állapota `completed` lett, a tervfájl törlésre kerül a lemezről (vagy státusza `done`-ra változik és archiválódik).
  - Ha maradtak `failed` státuszú elemek, a tervfájl megmarad a lemezen a hibák elemzéséhez és a későbbi újrapróbálkozáshoz.

### 4. Hibakezelés és sarokpontok

- **Munkamenet lejárat (401/403):** Ha a letöltés közben a munkamenet lejár, a script a meglévő hurok szerint törli az `auth_state.json` fájlt és re-auth-ot indít. A tervfájl megmarad, így a sikeres újrahitelesítés után a letöltés pontosan az utolsó félbeszakadt elemtől folytatódik.
- **Tervfájl korrupció:** Ha a tervfájl sérült vagy érvénytelen JSON, a script hibaüzenetet jelenít meg, és felkínálja az új terv létrehozását (újrakezdést).
- **Csatolmány letöltési hiba:** Egy csevegés csak akkor tekinthető `completed` állapotúnak, ha maga a csevegés Markdown fájlja és az összes felismert csatolmánya sikeresen lementésre került. Ha bármelyik csatolmány letöltése véglegesen meghiúsul (retry-k után), az adott csevegés állapota `failed` lesz.

## Out of scope

- Új csevegések automatikus hozzáadása a tervhez a folytatási fázis alatt. A letöltési terv statikus: az indításkori állapotot rögzíti, és a folytatás kizárólag a tervben rögzített elemeket dolgozza fel.
- A tervfájl felhőbe történő szinkronizációja vagy megosztása gépek között.
- A tervfájl manuális szerkesztésének támogatása CLI felületen keresztül.

## Hivatkozott fájlok

- `../../conventions.md` — Projekt konvenciók és módszertan.
- `../../specs/roadmap.md` — A projekt fejlesztési roadmapje.
- `../../docs-generated/system-overview.md` — A rendszer as-built működési leírása.
- `../../docs-generated/architecture.md` — A rendszer futtatási és komponens architektúrája.

## Teszt specifikáció

### Manuális és Automatikus tesztesetek

1. **Első futtatás (Tiszta lap):**
   - **Bemenet:** Nincs korábbi tervfájl a mentési mappában.
   - **Elvárt működés:** Létrejön a tervfájl minden elemmel `pending` státuszban. A letöltés lefut, és a végén a tervfájl törlődik. Minden fájl sikeresen létrejön a helyén.

2. **Megszakítás és folytatás:**
   - **Bemenet:** A letöltés elindul, de a 3. csevegés után a folyamat leáll (pl. `process.exit()` vagy szimulált hiba).
   - **Elvárt működés:** A tervfájlban az első 3 elem státusza `completed`, a többié `pending`.
   - **Újraindítás folytatással:** A script észleli a tervfájlt, a felhasználó a folytatást választja. A korábban letöltött fájlok nem kerülnek archiválásra (nincs rotáció). A script a 4. elemtől folytatja a letöltést.

3. **Újrakezdés választása:**
   - **Bemenet:** Félbeszakadt tervfájl létezik. A felhasználó az újrakezdést választja.
   - **Elvárt működés:** A régi tervfájl törlődik. A korábbi részleges letöltések archiválásra kerülnek a `backup/` mappába. Új tervfájl jön létre, és a letöltés teljesen elölről kezdődik.

4. **Regressziós ellenőrzés:**
   - Mivel a letöltési és mentési koordináció logikája változik, ellenőrizni kell, hogy a normál (nem megszakított) letöltési folyamat során a csevegések és projektek sorszámozása, a csatolmányok elhelyezkedése és a markdown konverzió pontosan megegyezik a korábbi ciklusokban megszokott működéssel.

## Kockázatok

- **Félbeszakadt csatolmány mentés:** Ha a script pontosan a csatolmány bináris írása közben szakad meg, a fájl sérült lehet. A Fájlkezelőnek ellenőriznie kell, hogy a skip caching során a meglévő csatolmány fájl mérete és integritása megfelelő-e (vagy egyszerűen felülírja azt a csevegés újrapróbálásakor).

## Definition of done

- [ ] Létrejött a letöltési terv állapotmodelljét kezelő logika.
- [ ] A CLI Belépési Pont indításakor észleli a meglévő tervfájlt, és interaktívan bekéri a felhasználó döntését.
- [ ] A Folytatás opció sikeresen betölti az állapotot, kihagyja a rotációt, és csak a nem lementett elemeket tölti le.
- [ ] Az Újrakezdés opció törli a tervet, lefuttatja a rotációt, és újrakezdi a folyamatot.
- [ ] Sikeres futás végén a tervfájl automatikusan törlődik vagy lezárt státuszba kerül.
- [ ] **E2E elfogadási teszt:** Létrejött egy olyan E2E teszt, amely szimulált hálózati hibával megszakít egy futást a chatek felénél, majd újraindítva és a Folytatást választva ellenőrzi, hogy a folyamat sikeresen befejeződik, és az összes chat lementésre kerül a megfelelő helyre anélkül, hogy a korábban letöltött chateket újra lekérné az API-ról.
- [ ] Minden egységteszt és integrációs teszt sikeresen lefut.
