# Cycle 01: Munkamenet-kezelés és interaktív bejelentkezés — Plan

**Státusz:** `Task írásra kész`

## Cél és megközelítés

A parancssori exportáló eszköz hitelesítési folyamatának biztosítása TypeScript alapokon. A megközelítés lényege, hogy a CLI indításakor megvizsgáljuk a helyi munkamenet-fájl (`auth_state.json`) meglétét és érvényességét a Playwright segítségével. 
- Ha a munkamenet érvényes, a háttérben (headless módban) indítjuk el a Playwright-ot a mentett állapottal, és igazoljuk a sikeres belépést a ChatGPT belső `/api/auth/session` végpontjának lekérdezésével.
- Ha a munkamenet érvénytelen vagy hiányzik, a script interaktív módban (non-headless) megnyitja a böngészőt, lehetőséget adva a felhasználónak a manuális bejelentkezésre. Amint a script sikeres belépést detektál az URL és az API válaszok figyelésével, elmenti a teljes böngésző-állapotot (sütik és helyi tároló) az `auth_state.json` fájlba a későbbi automatizált futásokhoz.

## Érintett komponensek

Új projekt lévén minden fájl újonnan kerül létrehozásra:
- `package.json`: Projekt konfiguráció, scriptek és függőségek (Playwright, Vitest, TypeScript, tsx).
- `tsconfig.json`: TypeScript compiler beállítások a Node.js runtime-hoz.
- `config.json`: Alapértelmezett beállítások tárolása.
- `src/index.ts`: A parancssori script belépési pontja, amely beolvassa a `config.json`-t és indítja a hitelesítést.
- `src/auth.ts`: Munkamenet-ellenőrző, -érvényesítő és interaktív bejelentkeztető logikai modul.
- `test/unit/config.test.ts`: A `config.json` beolvasásáért és felülbírálásáért felelős egységtesztek.
- `test/e2e/auth-session.test.ts`: Playwright-alapú E2E integrációs teszt mockolt hálózati réteggel.
- `test/e2e/cycle-01-auth-session.sh`: E2E futtató script, amely meghívja a Vitest alapú tesztet a konvencióknak megfelelően.
- `README.md`: Használati útmutató a bejelentkezési folyamathoz.
- `.gitignore`: Érzékeny és generált fájlok kizárása a verziókövetésből.

## Tervezett módosítások

### `package.json` (új fájl)
- Definiálja a projekt metaadatait, függőségeit és a futtatási scripteket:
  - `npm start` -> `tsx src/index.ts`
  - `npm test` -> `vitest run`
  - `npm run typecheck` -> `tsc --noEmit`

### `.gitignore` (új fájl)
- Kizárja az érzékeny adatokat és az ideiglenes fájlokat a verziókövetésből:
  - `auth_state.json` és teszt variációi (pl. `test_auth_state.json`)
  - `node_modules/`
  - `chatGTP-backup/` (és az esetleges teszt backup mappák)

### `tsconfig.json` (új fájl)
- Beállítja a TypeScript fordítót:
  - `target`: `ES2022`
  - `module`: `NodeNext`
  - `moduleResolution`: `NodeNext`
  - `strict`: `true`
  - `esModuleInterop`: `true`

### `config.json` (új fájl)
- Alapértelmezett JSON konfigurációs struktúra:
  ```json
  {
    "backupDir": "./chatGTP-backup",
    "maxChats": null,
    "headless": true,
    "authStatePath": "./auth_state.json"
  }
  ```

### `src/index.ts` (új fájl)
- Fő futtató logika és CLI belépési pont.
- Beolvassa és validálja a `config.json`-t (érvénytelen formátum esetén hibaüzenettel és exit code 1-gyel leáll). Minden beállítás kizárólag a `config.json`-ből jön, CLI argumentumok nincsenek.
- Meghívja az `src/auth.ts` modul hitelesítési folyamatát a beolvasott konfiguráció alapján.

### `src/auth.ts` (új fájl)
- Az interfészek a "deep module" elvet követik: a hívó (`src/index.ts`) egyszerű metódusokat kap, a bonyolult Playwright és hálózati műveletek rejtve maradnak.
- **Exportált függvények:**
  - `export async function handleAuthentication(config: AuthConfig, timeoutMs?: number): Promise<void>`
    - Fő vezérlő flow. Ellenőrzi a session-t, szükség szerint elindítja az interaktív belépést.
  - `export async function validateSession(authStatePath: string, headless: boolean): Promise<boolean>`
    - Betölti a mentett állapotot (ha létezik), és elindítja a böngészőt a megadott `headless` paraméternek megfelelő módban (headless vagy non-headless).
    - Navigál a `https://chatgpt.com/` címre.
    - A lap kontextusában lekérdezi a `/api/auth/session` végpontot. Ha a válasz státusza 200 és tartalmaz érvényes felhasználót, a session érvényes. Ha 401/403 vagy átirányít a `/auth/login` címre, a session érvénytelen.
    - A böngészőt és annak kontextusát egy `finally` blokkban kötelezően be kell zárni a munkamenet validációja után, hogy elkerüljük az erőforrás-szivárgást és a zombi Playwright-folyamatok kialakulását.
  - `export async function runInteractiveLogin(authStatePath: string, timeoutMs: number = 300000): Promise<void>`
    - Non-headless Chromium-ot indít.
    - Navigál a `https://chatgpt.com/` címre.
    - Egy időkorláttal (alapértelmezés: 5 perc / 300 000 ms) rendelkező ciklusban ellenőrzi a böngésző állapotát:
      - Ha a böngészőt/lapot a felhasználó bezárja (`page.isClosed()`), azonnal hibát dob: "Bejelentkezés megszakítva a felhasználó által".
      - Ha az URL a főoldalra mutat (`https://chatgpt.com/` és nem tartalmaz `/auth/login` / `/login` részeket), ellenőrzi a `/api/auth/session` végpontot. Sikeres API válasz esetén kimenti a munkamenetet (`context.storageState({ path: authStatePath })`), bezárja a böngészőt, és visszatér.
      - Ha letelik az időkorlát sikeres belépés nélkül, hibát dob: "Bejelentkezési időtúllépés".

### `README.md` (új fájl)
- Bemutatja a projektet, a telepítés menetét és a `config.json` paramétereit.

## Új függőségek

A projekt indulásához szükséges npm csomagok:
- **Függőségek (Dependencies):**
  - `playwright`: Böngésző automatizációhoz.
  - `tsx`: TypeScript fájlok közvetlen futtatásához Node.js alatt.
- **Fejlesztési függőségek (DevDependencies):**
  - `typescript`: TypeScript nyelvi támogatáshoz.
  - `vitest`: Tesztelési keretrendszerként.
  - `@types/node`: Node.js típusdefiníciókhoz.

## Konfiguráció és build változások

A projektben nem alkalmazunk külön transpiler/build lépést a futtatáshoz (a `tsx` futtatja a TS fájlokat natívan). 
- Környezeti változók: Nincs.
- Konfigurációs változások: `config.json` létrejön alapértelmezésekkel a projekt gyökerében.

## Schema Artifaktumok

Ebben a ciklusban nem vezetünk be formális sémákat vagy API leírókat.

| Artifact | Típus | Fájl | Státusz |
|---|---|---|---|
| - | - | - | - |

## Tesztelési stratégia

Mivel a ChatGPT külső SaaS szolgáltatás, a tesztelést **teljes mock** (szint 3) stratégiával oldjuk meg. Az E2E tesztek során a CLI hitelesítési logikáját in-process (azonos Node.js folyamatban) hívjuk meg, a hálózati forgalom manipulálását pedig úgy érjük el, hogy a Vitest `vi.mock('playwright', ...)` segítségével kicseréljük a `playwright` modult. Így a kód által indított `chromium.launch()` egy olyan böngészőt kap vissza, amelyet a teszt runner hozott létre, és amiben a Playwright `page.route` funkciójával fel vannak építve a szükséges hálózati mockok (pl. `https://chatgpt.com/*`).
- **E2E szint:** teljes mock (szint 3)
- **Futó service-ek:** Nincs (a tesztek lokálisan futnak).
- **Mock indoklás:** Mivel a parancssori eszköz saját maga indítaná a böngészőt, a teszteléshez a `playwright` modul Vitest alapú mockolására van szükség. Ez lehetővé teszi a külső hálózati kérések stabil és gépfüggetlen interception-jét.
- **Frontend/E2E tesztek:** Playwright Chromium meghajtással (teszt runner által irányított mock böngészőként átadva), Vitest teszt runner alatt futtatva.
- **Backend tesztek:** Vitest a konfigurációs logika unit tesztelésére.

### Regressziós érintettség

Ez az első fejlesztési ciklus, így meglévő kód vagy teszt regressziója nem lehetséges.

| Tesztfájl / E2E script | Miért érintett |
|---|---|
| `test/e2e/cycle-01-auth-session.sh` | Új E2E futtató script a TypeScript teszthez. |

## Teszt specifikáció

A tesztek során a hálózati hívásokat szimuláljuk. A ChatGPT oldallal való kommunikációt mockoljuk.

### Lifecycle

| Szint | Mikor írjuk | Mikor futtatjuk | Mit blokkol |
|---|---|---|---|
| Unit | implementáció ELŐTT | minden commit | RED→GREEN ciklus |
| E2E | implementáció UTÁN | lokális tesztfutás | ciklus lezárás |

### Unit tesztek

#### `test/unit/config.test.ts` (új)

| TC-ID | Scenario | Input | Elvárt kimenet |
|---|---|---|---|
| TC-01-01 | A konfiguráció betöltése hiányzó `config.json` esetén | Nincs fájl | Alapértelmezett értékek használata (`backupDir: "./chatGTP-backup"`, `headless: true`, stb.) |
| TC-01-02 | A konfiguráció betöltése érvénytelen JSON tartalom esetén | Hibás szintaktikájú `config.json` | A program hibával leáll (exit code 1) |

### E2E tesztek

#### `test/e2e/cycle-01-auth-session.sh` és `test/e2e/auth-session.test.ts` (új)

A `cycle-01-auth-session.sh` shell script futtatja az E2E tesztet az `npx vitest run test/e2e/auth-session.test.ts` paranccsal, biztosítva a névadási konvenció betartását.

A tesztek beállítják a Playwright modult a `vi.mock` segítségével, majd elindítanak egy interceptorokkal ellátott Playwright kontextust, ahol minden `https://chatgpt.com/*` hívás mockolva van.

1. **TC-01-04: Happy Path — Sikeres interaktív bejelentkezés**
   - *Előkészület:* Nincs `auth_state.json`.
   - *Flow:*
     1. A tesztből in-process meghívjuk a hitelesítési logikát (`src/auth.ts`).
     2. A teszt által beállított mock böngészőben a Playwright route-oknál mockoljuk a `https://chatgpt.com/` betöltését. Kezdetben a `/api/auth/session` 401-et ad.
     3. Szimuláljuk, hogy a felhasználó rákattint egy bejelentkezési gombra, ami után a Playwright route a `/api/auth/session` végpontra sikeres JSON-t ad (`{ user: { name: "Test User" } }`), és az URL átvált a főoldalra (`https://chatgpt.com/`).
     4. A script észleli a sikeres URL-t és API választ, bezárja a böngészőt.
   - *Elvárás:* A script 0-s kóddal lép ki, az `auth_state.json` sikeresen létrejön és tartalmazza a mockolt sütiket.

2. **TC-01-05: Happy Path — Meglévő és érvényes munkamenet**
   - *Előkészület:* Létezik az `auth_state.json` (mock adatokkal).
   - *Flow:*
     1. A tesztből meghívjuk az in-process hitelesítési logikát.
     2. A script beolvassa a mentett session-t és headless böngészőt indít (melyet valójában a `vi.mock` ad vissza).
     3. A `/api/auth/session` API mockja sikeres (200 OK + érvényes felhasználó JSON).
     4. A script észleli az érvényes sessiont és sikeresen befejezi a hitelesítési fázist.
   - *Elvárás:* A script sikeresen lefut, nem indul interaktív mód, 0-s exit kód.

3. **TC-01-06: Hibaág — Lejárt munkamenetből interaktív módba lépés**
   - *Előkészület:* Létezik az `auth_state.json`, de a `/api/auth/session` API mockja 401 Unauthorized státuszt ad.
   - *Flow:*
     1. A tesztből meghívjuk a hitelesítést, betöltődik az `auth_state.json`.
     2. A headless validáció során a mock API 401-et ad.
     3. A script naplózza a figyelmeztetést ("Munkamenet lejárt"), bezárja a headless böngészőt.
     4. Elindítja a non-headless böngészőt az interaktív bejelentkezéshez (szimulálva az újbóli belépést).
   - *Elvárás:* A script észleli a lejárt munkamenetet és megpróbálja elindítani az interaktív bejelentkezést.

4. **TC-01-07: Hibaág — Felhasználó által bezárt böngésző**
   - *Előkészület:* Nincs `auth_state.json`.
   - *Flow:*
     1. Elindul az interaktív bejelentkezés.
     2. A tesztből bezárjuk a megnyílt böngésző lapot/ablakot.
   - *Elvárás:* A script "Bejelentkezés megszakítva a felhasználó által" hibaüzenettel és exit code 1-gyel leáll.

5. **TC-01-08: Hibaág — Bejelentkezési időtúllépés (Timeout)**
   - *Előkészület:* Nincs `auth_state.json`, a tesztben a timeout-ot mesterségesen rövidre (pl. 2 másodpercre) állítjuk a tesztelhetőség kedvéért.
   - *Flow:*
     1. Elindul az interaktív bejelentkezés.
     2. A teszt nem végez semmilyen műveletet a megadott timeout ideig.
   - *Elvárás:* A script "Bejelentkezési időtúllépés" hibaüzenettel és exit code 1-gyel leáll.

## Végrehajtási sorrend

1. `package.json` létrehozása a függőségekkel és teszt scriptekkel.
2. Függőségek telepítése (`npm install`).
3. `.gitignore` létrehozása a biztonsági kockázatok (pl. `auth_state.json`) elkerülése végett.
4. `tsconfig.json` és alapértelmezett `config.json` fájlok létrehozása.
5. `test/unit/config.test.ts` unit tesztek megírása (TDD alapokon).
6. `src/index.ts` argumentumkezelési és konfiguráció-beolvasási logikájának megírása, a tesztek zöldre futtatása.
7. `test/e2e/auth-session.test.ts` E2E tesztesetek megírása mockokkal, és a `test/e2e/cycle-01-auth-session.sh` futtató script létrehozása.
8. `src/auth.ts` munkamenet-kezelő modul lefejlesztése, amíg az összes E2E teszteset sikeresen le nem fut.
9. `README.md` létrehozása.

## Ellenőrzési stratégia

Minden fejlesztési lépés után az alábbi parancsok segítségével ellenőrizzük a kódot:
- **TypeScript típusellenőrzés:**
  - `npm run typecheck`
- **Unit és E2E tesztek futtatása:**
  - `npx vitest run test/unit/config.test.ts` (csak a konfigurációs tesztek)
  - `./test/e2e/cycle-01-auth-session.sh` (a hitelesítési E2E tesztek futtatása a burkoló scripttel)
  - `npx vitest run` (a teljes teszt suite futtatása)

## Kockázatok és döntési pontok

- **TypeScript compilation & execution overhead:** A `tsconfig.json` és a `tsx` modul helyes konfigurálása kritikus a tiszta ES Modules futtatásához TypeScript alatt. Az ESM támogatás a Node-ban szigorú import kiterjesztéseket igényelhet (pl. `import { auth } from './auth.js'` még TS fájlban is), ezt a `tsconfig.json` `moduleResolution: NodeNext` beállításával és a `tsx` használatával fogjuk kezelni.
- **Playwright route intercepting megbízhatósága:** A tesztben a `page.route` segítségével lefedett API-knak pontosan egyezniük kell a valós hívásokkal (pl. `/api/auth/session`). Ha az OpenAI megváltoztatja ezt a belső végpontot, a teszteket és a kódot is frissíteni kell.
- **Munkamenet-kezelés módja:** Persistent context helyett standard `.json` alapú `storageState()` mentést és betöltést használunk. Ez kiszámíthatóbb, könnyebben törölhető, és elkerüli a fájlrendszer lock-okból adódó problémákat.
