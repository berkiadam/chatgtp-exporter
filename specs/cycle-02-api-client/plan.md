# Cycle 02: API kliens és egyedi csevegés lekérdezése — Plan

**Státusz:** `Kész`

## Cél és megközelítés

A ChatGPT belső `/backend-api/conversation/<id>` végpontjáról történő adatlekérdezés megvalósítása. A lekérdezést a Playwright böngésző/oldal kontextusában futtatjuk a `page.evaluate()` segítségével, így a böngésző automatikusan kezeli a hitelesítési sütiket és kikerüli a Cloudflare alapvető bot-védelmét. A sikeresen letöltött nyers JSON-t a konfigurált célmappa alatti `chats/workdir/<conversationId>.json` fájlba mentjük, biztosítva a szülőkönyvtárak létrejöttét. Nem-200-as válasz esetén hibát dobunk, és a folyamatot hibakóddal leállítjuk.

## Érintett komponensek

- `src/auth.ts` (módosítás): Új helper funkció bevezetése az authenticated böngésző/oldal elindítására és beállítására.
- `src/api-client.ts` (új): Az API lekérdező és fájlmentő függvények helye.
- `temp/test-fetch.ts` (új): Kísérleti parancssori script egy konkrét conversation ID lekérdezéséhez.
- `test/integration/api-client.test.ts` (új): Playwright route interceptorokat használó integrációs tesztfájl az `api-client.ts` különálló függvényeinek tesztelésére.
- `test/e2e/api-client.test.ts` (új): A teljes mentési és lekérdezési folyamatot (`temp/test-fetch.ts`) tesztelő E2E tesztfájl, amely a teszt-szkriptet azonos Node.js folyamatban futtatja és a `launchAuthenticatedBrowser` mockolásával regisztrál Playwright route interceptort.
- `test/e2e/cycle-02-api-client.sh` (új): E2E tesztfuttató shell script.
- `package.json` (módosítás): Typecheck és teszt scriptek ellenőrzése.

## Tervezett módosítások

### `src/auth.ts` (módosítás)

Bővítjük a modult egy `launchAuthenticatedBrowser` függvénnyel, amely elindít egy előre hitelesített Playwright munkamenetet.

- **Függvény:** `launchAuthenticatedBrowser(config: AuthConfig): Promise<{ browser: Browser, context: BrowserContext, page: Page }>`
- **Interfész:**
  - Bemenet: `config: AuthConfig`
  - Kimenet: egy objektum, ami tartalmazza a `browser`, `context`, és `page` példányokat.
- **Működés:**
  1. Elindítja a chromium böngészőt anti-bot argumentumokkal (hasonlóan a `validateSession` és `runInteractiveLogin` függvényekhez).
  2. Betölti az `authStatePath` fájlban tárolt hitelesítési állapotot.
  3. Beállítja az egyedi `userAgent`-et.
  4. Hozzáadja az init scriptet a `navigator.webdriver` felülírására.
  5. Megnyit egy új oldalt (`page`) és visszaadja a hívónak.

### `src/api-client.ts` (új)

Ebbe a modulba helyezzük a beszélgetés lekérdezésének és mentésének logikáját.

- **Függvény 1:** `fetchConversation(page: Page, conversationId: string): Promise<any>`
  - **Interfész:**
    - Bemenet: Playwright `Page` példány, `conversationId` (string)
    - Kimenet: `Promise<any>` a nyers API válasz JSON objektumával.
  - **Működés:**
    - A `page.evaluate()` segítségével meghívja a böngészőben a natív `fetch` függvényt: `GET https://chatgpt.com/backend-api/conversation/${conversationId}`.
    - Ha a státusz 200, visszaadja a válasz JSON-t.
    - Ha a státusz nem 200, dob egy részletes hibaüzenetet (pl. `ChatGPT API error: 401 Unauthorized`).
- **Függvény 2:** `saveConversationJson(backupDir: string, conversationId: string, data: any): Promise<string>`
  - **Interfész:**
    - Bemenet: `backupDir` (string), `conversationId` (string), `data` (any - a mentendő JSON objektum)
    - Kimenet: `Promise<string>` a mentett fájl abszolút útvonalával.
  - **Működés:**
    - Meghatározza a célfájl útvonalát: `${backupDir}/chats/workdir/${conversationId}.json`.
    - Ellenőrzi a célkönyvtár létezését, ha nem létezik, rekurzívan létrehozza (`fs.mkdirSync` a `{ recursive: true }` opcióval).
    - Kiírja a JSON adatokat formázottan (`JSON.stringify(data, null, 2)`).

### `temp/test-fetch.ts` (új)

Manuális parancssori ellenőrző szkript a funkció tesztelésére, amely modulként is importálható.

- **Működés:**
  1. Exportálja a moduláris belépési pontot (pl. `runFetchProcess(conversationId?: string)`), amelyet mind a parancssori végrehajtás, mind az E2E teszt meghívhat.
  2. Parancssori futtatáskor beolvassa a `conversationId`-t az argumentumokból (`process.argv[2]`). Ha hiányzik, hibát dob.
  3. Betölti a konfigurációt (`loadConfig()`).
  4. Ellenőrzi / lefuttatja a hitelesítést (`handleAuthentication()`).
  5. Elindítja az authenticated böngészőt (`launchAuthenticatedBrowser()`).
  6. Meghívja a `fetchConversation()` és `saveConversationJson()` függvényeket.
  7. Biztosítja a böngésző lezárását a `finally` blokkban.
  8. Sikeres mentés esetén kiírja a célfájl útvonalát, hiba esetén logolja és megfelelő hibakezeléssel kilép.

### `test/integration/api-client.test.ts` (új)

Integrációs tesztfájl Vitest segítségével, ami a Playwright `route` mockolást használja az `api-client.ts` különálló függvényeinek (`fetchConversation`, `saveConversationJson`) tesztelésére.

- **Működés:**
  - Létrehoz egy lokális Playwright kontextust és oldalt.
  - Interceptálja a `https://chatgpt.com/backend-api/conversation/*` API hívásokat.
  - Teszteli a 200, 401, 404, és 500-as válaszokat az `api-client.ts` szintjén.

### `test/e2e/api-client.test.ts` (új)

E2E tesztfájl Vitest segítségével, amely a teljes lekérdezési és fájlmentési folyamatot teszteli a `temp/test-fetch.ts` moduláris lefuttatásával azonos Node.js folyamatban.

- **Működés:**
  - Azonos Node.js folyamatban futtatja a `temp/test-fetch.ts` logikáját (`runFetchProcess`).
  - Mockolja a `launchAuthenticatedBrowser` függvényt (pl. `vi.spyOn` segítségével), úgy, hogy az általa létrehozott `page` objektumon automatikusan regisztrálja a `page.route()` interceptort a `https://chatgpt.com/backend-api/conversation/*` API hívásokra.
  - Ellenőrzi a kimeneti `${backupDir}/chats/workdir/${conversationId}.json` fájl létrejöttét, JSON tartalmának helyességét, és a böngésző/munkamenet tiszta lezárását.

### `test/e2e/cycle-02-api-client.sh` (új)

E2E teszt futtató script, amely az E2E Vitest tesztfájlt indítja el.

- **Működés:**
  - Elindítja a `vitest run test/e2e/api-client.test.ts` parancsot.

## Új függőségek

Nincs új függőség.

## Konfiguráció és build változások

Nincs konfiguráció változás.

## Schema Artifaktumok

Nincs új formális séma vagy API leíró ebben a ciklusban (belső nem-dokumentált API-t használunk).

## Tesztelési stratégia

### E2E infrastruktúra

- **E2E szint:** Részleges mock (Playwright `route()` interception segítségével szimuláljuk a ChatGPT belső API-ját).
- **Futó service-ek:** Nincs (nem szükséges külső konténer vagy szolgáltatás futtatása, a mockolás a böngésző futási szintjén történik).
- **Mock indoklás:** A ChatGPT belső API-ja hitelesített munkamenetet és valós hálózati elérést igényel. A tesztelhetőség és offline futtathatóság érdekében az API válaszait Playwright interceptor segítségével mockoljuk.
- **Frontend tesztek:** Nincs web frontend felületünk, amit tesztelni kellene.
- **Backend tesztek:** Vitest alapú integrációs (`test/integration/api-client.test.ts`) és E2E (`test/e2e/api-client.test.ts`) tesztek.
- **E2E compose fájl:** Nincs Docker Compose igényelve.

### Regressziós érintettség

Nincs regressziós érintettség (ez az első funkcionális ciklus).

## Teszt specifikáció

### Lifecycle

| Szint | Mikor írjuk | Mikor futtatjuk | Mit blokkol |
|---|---|---|---|
| Unit / Integrációs | implementáció ELŐTT | minden commit / PR | Ciklus lezárás |
| E2E | implementáció UTÁN | minden futtatás | Ciklus lezárás |

### Integrációs tesztek

#### `test/integration/api-client.test.ts` (új)

| TC-ID | Scenario | Input | Elvárt kimenet |
|---|---|---|---|
| TC-02-01 | Sikeres lekérés és mentés (Happy Path) | Létező conversationId, a mock API 200 OK-t ad dummy JSON-nel | A `fetchConversation` sikeresen lefut, visszatér a JSON-nel, a `saveConversationJson` pedig elmenti a `${backupDir}/chats/workdir/${conversationId}.json` fájlba. |
| TC-02-02 | Lejárt munkamenet / Auth hiba | Érvénytelen munkamenet, a mock API 401 Unauthorized-ot ad vissza | A `fetchConversation` hibát dob `ChatGPT API error: 401 Unauthorized` üzenettel. |
| TC-02-03 | Nem létező csevegés lekérése | Nem létező conversationId, a mock API 404 Not Found-ot ad | A `fetchConversation` hibát dob `ChatGPT API error: 404 Not Found` üzenettel. |
| TC-02-04 | Szerver hiba | Szerveroldali hiba, a mock API 500 Internal Server Error-t ad | A `fetchConversation` hibát dob `ChatGPT API error: 500 Internal Server Error` üzenettel. |

### E2E tesztek

#### `test/e2e/api-client.test.ts` (új)

| TC-ID | Scenario | Input | Elvárt kimenet |
|---|---|---|---|
| TC-02-05 | Teljes mentési folyamat E2E tesztelése | Létező conversationId, a `temp/test-fetch.ts` futtatása modulként azonos Node.js processzben mockolt `launchAuthenticatedBrowser` (Playwright route interceptor) mellett | A mentési folyamat sikeresen lefut, a `${backupDir}/chats/workdir/${conversationId}.json` fájl létrejön a várt JSON tartalommal, és a böngésző/munkamenet lezárul. |

#### `test/e2e/cycle-02-api-client.sh` (új)

1. Elindítja a `vitest run test/e2e/api-client.test.ts` E2E teszteket.
2. Ellenőrzi a visszatérési értéket (0 = PASS, egyéb = FAIL).

## Végrehajtási sorrend

1. `src/auth.ts` módosítása: `launchAuthenticatedBrowser` metódus interfészének deklarálása és minimális megvalósítása (stub).
2. `test/integration/api-client.test.ts` megírása: integrációs tesztek elkészítése a 4 tesztesettel (RED fázis).
3. `src/api-client.ts` létrehozása: `fetchConversation` és `saveConversationJson` függvények tényleges megvalósítása (GREEN fázis).
4. `src/auth.ts` befejezése: `launchAuthenticatedBrowser` teljes megvalósítása.
5. `temp/test-fetch.ts` létrehozása: manuális lekérdező szkript elkészítése.
6. `test/e2e/api-client.test.ts` megírása és `test/e2e/cycle-02-api-client.sh` shell szkript létrehozása, futtathatóvá tétele (`chmod +x`).
7. Lokális ellenőrzések lefuttatása: typecheck, integrációs és e2e tesztek, manuális futtatás.

## Ellenőrzési stratégia

- **TypeScript típusellenőrzés:**
  `npm run typecheck`
- **Integrációs tesztek futtatása:**
  `npx vitest run test/integration/api-client.test.ts`
- **E2E teszt futtatása:**
  `./test/e2e/cycle-02-api-client.sh`
- **Manuális teszt futtatása mock nélkül (valós auth esetén):**
  `npx tsx temp/test-fetch.ts <valós-conversation-id>`

## Kockázatok és döntési pontok

- **Playwright böngésző erőforrás szivárgás:** Ha a script futása közben váratlan hiba történik, a háttérben nyitva maradhat a Chromium processz. Ezt a tesztekben és a scriptben is `try...finally` blokkokkal kezeljük, biztosítva a `browser.close()` lefutását.
- **ChatGPT rate-limiting:** Ha túl sok kérést küldünk rövid időn belül, az OpenAI letilthatja a kéréseket. Ebben a ciklusban még nem kezelünk rate-limitinget és retry mechanizmust, de a hibakezelésnek köszönhetően a program azonnal és tisztán leáll, megelőzve az agresszív újrapróbálkozási hurkokat.
