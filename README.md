# ChatGPT Exporter

Egy Node.js parancssori alkalmazás, amely automatizálja a ChatGPT beszélgetéseid és projektjeid strukturált mentését. Az exporter letölti az összes privát beszélgetést és a munkaterületedhez tartozó projekteket is strukturált formában, az összes kapcsolódó csatolmánnyal, képpel és a projekt leírásával (instructions) együtt.

> [!WARNING]
> **Figyelem: Az exportálás nagyon sokáig tarthat!**
> A letöltési folyamat akár több órát is igénybe vehet, mert az API hívások között kötelező véletlenszerű várakozási időket iktatunk be, hogy elkerüljük a robot-érzékelést és a fiók kitiltását. Kérjük, hagyj elegendő időt a futásnak, és ne szakítsd meg a folyamatot, mert a letöltés jelenleg nem tudja folytatni az előző futás megszakadt pontjától.

> [!CAUTION]
> **Biztonsági figyelmeztetés: Kiemelten vigyázz az `auth_state.json` fájlra!**
> Ez a fájl tárolja a bejelentkezett böngésző-munkamenetet (sütiket és local storage-ot). **Szigorúan tilos megosztani, közzétenni vagy nyilvános helyre feltölteni**, mert a tartalmával bárki bejelentkezés nélkül beléphet a ChatGPT fiókodba! A fájl alapértelmezetten szerepel a `.gitignore` fájlban, hogy véletlenül se lehessen verziókezelőbe commitolni.

## Funkciók

- **Munkamenet-kezelés**: Észleli a meglévő bejelentkezési sessiont, újrahasználja a böngésző tokeneket és automatikusan betölti őket.
- **Interaktív bejelentkezés**: Ha lejárt vagy hiányzik a munkamenet, megnyit egy interaktív böngészőablakot a bejelentkezéshez.
- **Személyes beszélgetések mentése**: Letölti az összes aktív személyes beszélgetést, megtisztítja a fájlneveket és YAML frontmatterrel ellátott Markdown fájlokká alakítja őket.
- **Projekt export**: Letölti a Team munkaterület projektjeit, a beszélgetéseket külön projekt-könyvtárakba rendezi, letölti a csatolmányokat (képeket, PDF-eket, dokumentumokat) relatív Markdown linkekkel, és elmenti a projekt leírását `000-project-description.md` fájlként.
- **Mentések rotálása**: Automatikusan archiválja a korábbi mentéseket egy időbélyeggel ellátott biztonsági másolat mappába az adatvesztés elkerülése érdekében.

## Telepítés

1. Telepítsd a függőségeket:
   ```bash
   npm install
   ```
2. Telepítsd a Chromium böngészőt a Playwright-hoz:
   ```bash
   npx playwright install chromium
   ```

## Használat

Indítsd el a mentési folyamatot:
```bash
npm start
```

**Fontos bejelentkezési információk az induláskor:**
- Az első indításkor (vagy ha a korábbi munkamenet lejárt) megnyílik egy nem-headless (látható) böngészőablak.
- Ebben az ablakban végezd el a normál bejelentkezést, és **mindenképp válaszd ki a céges ChatGPT fiókodat/munkaterületedet (workspace)**.
- Miután sikeresen bejelentkeztél és a munkaterület betöltődött, a böngészőablak **automatikusan be fog záródni**, és a háttérben elindul a letöltés.

## Konfiguráció

A beállításokat a gyökérkönyvtárban található `config.json` fájl tartalmazza:

```json
{
  "backupDir": "./chatGTP-backup",
  "maxChats": null,
  "headless": true,
  "authStatePath": "./auth_state.json"
}
```

- `backupDir`: A mappa elérési útja, ahová a mentések kerülni fognak.
- `maxChats`: A menteni kívánt beszélgetések maximális száma (korlátlan mentéshez állítsd `null`-ra).
- `headless`: `true` esetén a böngésző a háttérben fut (az interaktív bejelentkezést kivéve).
- `authStatePath`: A mentett böngésző-munkamenet (session) állapotának elérési útja.

> [!NOTE]
> A konfigurációs beállítások **alapértelmezetten jók úgy, ahogy vannak**, nem szükséges hozzányúlni vagy módosítani őket, hacsak nem szeretnél egyedi mentési mappát vagy korlátokat beállítani.

## Tesztek Futtatása

Minden egység- és E2E teszt futtatása:
```bash
npm test
```

TypeScript típusellenőrzés futtatása:
```bash
npm run typecheck
```

## Működési sajátosságok és korlátok

- **Véletlenszerű várakozás**: A letöltések között a program véletlenszerű időközönként várakozik. Ez azért szükséges, hogy a ChatGPT szerverei ne érzékeljék a letöltést bot-tevékenységnek, ami a fiók kitiltásához vezethetne.
- **Rátalimit kezelése (429-es hiba)**: Ha a letöltés során belefutunk a ChatGPT API 429-es kvóta limitjébe, a script exponenciális visszalépést (exponential backoff) alkalmaz, azaz egyre hosszabb ideig várakozik az újabb próbálkozás előtt.
- **Nem-determinisztikus API és hibás képek**: A ChatGPT működése nem-determinisztikus. Előfordulhat, hogy bizonyos régebbi fájlokat vagy képeket maga a ChatGPT webes felülete sem képes már megjeleníteni a csevegési előzményekben (mert lejárt a letöltési linkjük vagy törlődtek az OpenAI szervereiről). Ilyen esetben az exporter sem fogja tudni letölteni ezeket a fájlokat, de a letöltési kísérlet hibáját naplózza, és átugorja az adott fájlt.
- **Best Effort alapú mentés**: Az exporter "best effort" (legjobb törekvés) jelleggel működik. A ChatGPT belső API-ja rendkívül hektikus és gyakran változik, ezért nem garantálható, hogy minden egyes történelmi csatolmány 100%-osan letölthető lesz, de a beszélgetések szöveges tartalma és a letölthető adatok nagy része sikeresen mentésre kerül.
