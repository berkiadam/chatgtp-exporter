# Cycle 01: Munkamenet-kezelés és interaktív bejelentkezés

**Státusz:** `Tervezésre kész [analyze-loop]`

## Célkitűzés

A parancssori exportáló eszköz hitelesítési folyamatának biztosítása. Ha nem áll rendelkezésre érvényes ChatGPT munkamenet, a script egy látható böngészőablakban lehetőséget biztosít a manuális bejelentkezésre, majd a sikeres bejelentkezés után kimenti a munkamenet állapotát (sütiket és helyi tárolót) egy fájlba, hogy a későbbi futások során teljesen automatikusan (háttérben) működhessen.

## Architektúra / folyamat leírás

A CLI eszköz indításakor ellenőrzi az `auth_state.json` meglétét és érvényességét.

```mermaid
graph TD
    Start["① Indítás"] --> CheckConfig["② config.json beolvasása"]
    CheckConfig --> CheckAuth["③ auth_state.json ellenőrzése"]
    CheckAuth -- "Nincs meg / Lejárt" --> LaunchNonHeadless["④ Non-headless böngésző indítása (chatgpt.com)"]
    LaunchNonHeadless --> UserLogin["⑤ Manuális bejelentkezés (User)"]
    UserLogin --> DetectSuccess["⑥ Sikeres bejelentkezés detektálása"]
    DetectSuccess --> SaveAuth["⑦ auth_state.json mentése"]
    SaveAuth --> CloseBrowser["⑧ Böngésző bezárása"]
    CloseBrowser --> End["Kész"]
    CheckAuth -- "Létezik és érvényes" --> LaunchHeadless["⑨ Headless böngésző indítása mentett állapottal"]
    LaunchHeadless --> End
```

## Komponensek és viselkedés

### 1. Konfiguráció (`config.json`)
A parancssori script a gyökérben található `config.json` fájlból olvassa be a működési paramétereket.
- Ha a fájl nem létezik, az alábbi alapértelmezett értékekkel fut:
  - `backupDir`: `"./chatGTP-backup"`
  - `maxChats`: `null`
  - `headless`: `true`
  - `authStatePath`: `"./auth_state.json"`
- Ha a fájl létezik, de érvénytelen JSON formátumú, a script hibaüzenetet ír ki a konzolra, és hibakóddal leáll (exit code 1).
- A `headless` paraméter határozza meg, hogy a normál futás során (amikor van érvényes munkamenet) a böngésző a háttérben fusson-e. Az interaktív bejelentkezés során ez a beállítás figyelmen kívül marad, és a böngésző mindenképpen látható (non-headless) módban indul el.

**Példa konfigurációs fájl (`config.json`):**
```json
{
  "backupDir": "./chatGTP-backup",
  "maxChats": null,
  "headless": true,
  "authStatePath": "./auth_state.json"
}
```

### 2. Parancssori Belépési Pont (`src/index.ts`)
- Beolvassa a `config.json` beállításait.
- Meghívja a munkamenet-ellenőrző és -kezelő modult (`src/auth.ts`).
- Ha a munkamenet érvényes, elindítja a Playwright-ot a konfiguráció szerinti `headless` módban, betöltve a mentett session állapotot.
- Ha a munkamenet hiányzik vagy érvénytelen, elindítja az interaktív bejelentkezést.

### 3. Munkamenet-kezelő Modul (`src/auth.ts`)
- Felelős a session betöltéséért, validálásáért és mentéséért.
- **Validáció:**
  - Ha az `authStatePath` útvonalon nem létezik fájl, a munkamenet érvénytelen (hiányzik).
  - Ha létezik a fájl, a script betölti, majd a háttérben megnyitja a ChatGPT-t a mentett állapottal.
  - Ha a betöltés után a ChatGPT átirányít a `/auth/login` vagy hasonló bejelentkező oldalra, vagy ha a belső API hívások (pl. egy egyszerű ping vagy backend-api lekérdezés) 401 Unauthorized hibát adnak vissza, a munkamenet lejárt/érvénytelen.
- **Interaktív Bejelentkezés:**
  - Megnyit egy nem-headless Chromium böngészőt a `https://chatgpt.com/` címen.
  - Várakozik, amíg a felhasználó elvégzi a bejelentkezést (beleértve a 2FA-t vagy Cloudflare ellenőrzést), legfeljebb 5 percig. Ha a bejelentkezés 5 percen belül nem sikeres, a script hibát jelez a konzolon, bezárja a böngészőt, és nem-nulla exit kóddal leáll.
  - **Sikeres bejelentkezés észlelése:** A script folyamatosan figyeli a böngésző URL címét. A bejelentkezés akkor sikeres, ha a URL a ChatGPT főoldalára mutat (pl. megegyezik a `https://chatgpt.com/` értékkel, vagy azzal kezdődik és nem tartalmaz bejelentkezési útvonalakat). Ekkor a script kimenti a teljes böngésző állapotot (sütik és local storage a Playwright `storageState()` API-jával) a `config.json`-ban megadott `authStatePath` helyre.
  - Bezárja a böngészőt.
  - *Megjegyzés:* Ha a felhasználó bezárja a böngésző ablakot a sikeres bejelentkezés előtt, a folyamat megszakad és azonnal hibával lép ki.

**Példa `auth_state.json` formátumra (Playwright `storageState()` kimenet):**
```json
{
  "cookies": [
    {
      "name": "__Secure-next-auth.session-token",
      "value": "minta-token-ertek...",
      "domain": "chatgpt.com",
      "path": "/",
      "expires": 1784818220,
      "httpOnly": true,
      "secure": true,
      "sameSite": "Lax"
    }
  ],
  "origins": [
    {
      "origin": "https://chatgpt.com",
      "localStorage": [
        {
          "name": "some-key",
          "value": "some-value"
        }
      ]
    }
  ]
}
```

## Out of scope

- A csevegések tényleges letöltése, konvertálása Markdown formátumba, és mentése a lemezre (ez a Cycle 02 és Cycle 03 feladata).
- A projektek és csevegéseik kezelése (Cycle 04).
- Csatolmányok kezelése (Cycle 05).
- Inkrementális mentés és rate-limiting (Cycle 06).
- Hálózati proxy-k és egyedi hálózati beállítások kezelése.

## Hivatkozott fájlok

- [LLD.md](../../LLD.md)
- [conventions.md](../../conventions.md)

## Teszt specifikáció

Mivel a ciklus az interaktív és háttérben futó böngésző folyamatokat kezeli, a tesztelést mockolt hálózati válaszokkal hajtjuk végre a Playwright route interceptorai segítségével.

### 1. Happy Path — Hiányzó munkamenet
- **Környezet:** Nincs `auth_state.json` fájl.
- **Folyamat:**
  1. A script elindul.
  2. Észleli a munkamenet hiányát.
  3. Elindít egy non-headless böngészőt.
  4. A mockolt bejelentkezési folyamat sikeresen lefut (szimulálva a cookie-k és local storage feltöltését).
  5. A script elmenti az `auth_state.json` fájlt.
  6. A böngésző bezárul.
- **Elvárt eredmény:** Az `auth_state.json` létrejön és helyes struktúrájú adatot tartalmaz.

### 2. Happy Path — Meglévő és érvényes munkamenet
- **Környezet:** Létezik egy érvényes `auth_state.json` fájl.
- **Folyamat:**
  1. A script elindul.
  2. Beolvassa a konfigurációból a `headless: true` értéket és az `auth_state.json`-t.
  3. Headless böngészőt indít a mentett sessionnel.
  4. Sikeresen eléri a ChatGPT főoldalát mockolt érvényes válaszokkal.
- **Elvárt eredmény:** Nem nyílik meg látható böngészőablak, és a folyamat sikeresen lefut anélkül, hogy bejelentkezést kérne.

### 3. Hibaág — Lejárt munkamenet
- **Környezet:** Létezik az `auth_state.json` fájl, de a benne lévő munkamenet lejárt (pl. a mock API 401-es kódot ad vissza).
- **Folyamat:**
  1. A script headless módban indul el a mentett sessionnel.
  2. Az API lekérdezés 401 Unauthorized hibát kap.
  3. A script figyelmeztető üzenetet ír ki a konzolra.
  4. Bezárja a headless böngészőt, és elindít egy non-headless böngészőt a manuális bejelentkezéshez.
- **Elvárt eredmény:** Figyelmeztetés a konzolon, majd az interaktív bejelentkezési ablak megnyílása.

### 4. Hibaág — Felhasználó által bezárt böngésző
- **Környezet:** Hiányzó munkamenet miatt interaktív mód indul.
- **Folyamat:**
  1. A script megnyitja a non-headless böngészőt.
  2. A felhasználó bezárja a böngészőablakot a sikeres bejelentkezés előtt.
- **Elvárt eredmény:** A script hibát jelez a konzolon (pl. "Bejelentkezés megszakítva a felhasználó által") és nem-nulla hibakóddal (pl. exit code 1) kilép.

### 5. Hibaág — Bejelentkezési időtúllépés (Timeout)
- **Környezet:** Hiányzó munkamenet miatt interaktív mód indul.
- **Folyamat:**
  1. A script megnyitja a non-headless böngészőt.
  2. A felhasználó nem jelentkezik be 5 percen belül.
- **Elvárt eredmény:** A script hibát jelez a konzolon (pl. "Bejelentkezési időtúllépés"), bezárja a böngészőt, és nem-nulla hibakóddal (pl. exit code 1) leáll.

## Kockázatok

- **Cloudflare Bot Detection:** A Playwright indítási paraméterei miatt a Cloudflare blokkolhatja a böngészőt.
  - *Kezelés:* Az interaktív bejelentkezésnél a felhasználó maga oldja meg a captcha-t, a .json alapú storageState() mentése és visszatöltése pedig megőrzi a munkamenet állapotát.
- **Munkamenet mentési formátum változása:** Ha a Playwright frissül és megváltozik a `storageState()` kimeneti formátuma.
  - *Kezelés:* Fix Playwright verzió rögzítése a `package.json`-ban.

## Definition of done

- [ ] A parancssor indításakor a `config.json` beállításai helyesen beolvasásra kerülnek.
- [ ] Ha nincs `auth_state.json`, a böngésző non-headless módban nyílik meg a `https://chatgpt.com/` címen.
- [ ] Sikeres bejelentkezés után a munkamenet adatai (sütik és local storage) a megadott `authStatePath` útvonalra mentésre kerülnek.
- [ ] Ha van érvényes `auth_state.json`, a böngésző headless módban indul el, és a ChatGPT főoldala hitelesítve töltődik be.
- [ ] Ha a munkamenet lejárt (401-es hiba lép fel), a script figyelmeztet, majd automatikusan átvált interaktív bejelentkezésre.
- [ ] Ha a felhasználó megszakítja a bejelentkezést a böngésző bezárásával, a script tisztán bezáródik és nem-nulla exit kóddal lép ki.
- [ ] Ha a bejelentkezés nem sikeres 5 percen belül, a script bezárja a böngészőt, hibaüzenettel és nem-nulla exit kóddal leáll.
- [ ] Legalább egy E2E szintű elfogadási teszt sikeresen lefut, amely szimulálja az interaktív bejelentkezési flow-t és a headless indítást.
- [ ] Mivel ez a projekt első fejlesztési ciklusa, regressziós tesztek futtatása nem szükséges (nincs meglévő kódbázis, amit regresszió érinthetne).
