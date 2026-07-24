# Cycle 02: API kliens és egyedi csevegés lekérdezése

**Státusz:** `Kész`

## Célkitűzés

A ChatGPT belső `backend-api` végpontjairól való közvetlen adatlekérés megalapozása. Ebben a ciklusban egy olyan API kliens modult építünk ki, amely a meglévő Playwright munkamenet segítségével képes egy konkrét conversation ID alapján lekérdezni a csevegés részletes adatait nyers JSON formátumban, és azt a lemezre menteni.

## Architektúra / folyamat leírás

```mermaid
graph TD
    A["Munkamenet betöltése"] --> B["api-client.ts: fetchConversation"]
    B --> C{"Sikeres lekérés?\nGET /backend-api/conversation/<id>"}
    C -- "① Igen (200 OK)" --> D["Nyers JSON mentése lemezre\nchats/workdir/<id>.json"]
    C -- "② Nem (401/403/404/5xx)" --> E["Hiba logolása és leállás\n(nincs végtelen retry hurok)"]
```

## Komponensek és viselkedés

### API Kliens (`src/api-client.ts`)
- Felelős a ChatGPT backend API hívások lebonyolításáért.
- A Playwright böngésző/oldal kontextusában futtatja a lekérdezést, hogy kihasználja a meglévő sütiket és elkerülje a Cloudflare blokkolást.
- Elérhető funkció: `fetchConversation(page: Page, conversationId: string): Promise<any>`
  - Belső végpont: `https://chatgpt.com/backend-api/conversation/${conversationId}`
  - A lekérdezést a `page.evaluate()` kontextusában hajtja végre, natív `fetch`-et használva.
  - Ha a válasz státusza 200, visszatér a nyers JSON struktúrával.
  - Ha a válasz státusza nem 200 (különösen 401, 403, 404 vagy 5xx), a függvény egyértelmű hibaüzenettel ellátott `Error`-t dob, amelyet a program kilogol, majd leáll (megakadályozva a végtelen bejelentkezési hurkot).

### Mentési Logika és Tesztelés
- Nincs új CLI parancssori argumentum a fő scriptben ebben a ciklusban.
- A kinyert nyers JSON adat a `config.json`-ban konfigurált `backupDir` célkönyvtár alatti `chats/workdir/` (vagy projektek esetén `projects/<projekt-név>/workdir/`) mappába kerül elmentésre, a fájl neve a csevegés ID-ja lesz `.json` kiterjesztéssel (pl. `${backupDir}/chats/workdir/${conversationId}.json`). Ez biztosítja, hogy a nyers adatok ne keveredjenek a végleges Markdown fájlokkal a célmappa gyökerében.
- A funkció manuális ellenőrizhetőségéhez egy különálló teszt/kísérleti szkriptet használunk (pl. a `temp/test-fetch.ts` segítségével).

## Out of scope

- Csevegések listájának lekérése (ez a Cycle 03 feladata).
- Projektek és projekt chatek lekérése (ez a Cycle 04 feladata).
- Markdown konvertálás és frontmatter előállítás (ez a Cycle 03 feladata).
- Inkrementális mentés és rate limiting (ez a Cycle 06 feladata).
- Automatikus interaktív bejelentkezés újrapróbálása API hiba esetén (a végtelen ciklusok elkerülése miatt).

## Hivatkozott fájlok

- [conventions.md](../../conventions.md)
- [LLD.md](../../LLD.md)
- [docs-generated/system-overview.md](../../docs-generated/system-overview.md)

## Teszt specifikáció

- **Integration test (Vitest + Playwright route mock):**
  - Playwright `route` elfogással szimuláljuk a `/backend-api/conversation/<id>` végpontot.
  - **Teszt eset 1 (Happy Path):** 200 OK válasszal a kliens sikeresen visszakapja a JSON adatot, és elmenti a `${backupDir}/chats/workdir/${conversationId}.json` útvonalra.
  - **Teszt eset 2 (Auth/Session hiba):** 401 Unauthorized válasszal a kliens hibát dob, a program kilogolja az elutasítás okát és leáll.
  - **Teszt eset 3 (Egyéb hiba):** 404 (nem létező chat) vagy 500 (szerverhiba) esetén a kliens hibát dob, jelezve a HTTP státuszt.

## Kockázatok

- **Playwright kontextus overhead:** Minden API híváshoz el kell indítani egy Chromium példányt a háttérben. Ez erőforrás-igényes, de elengedhetetlen a Cloudflare bot-detection bypass és az automatikus cookie-kezelés miatt.
- **Belső API struktúra változás:** Mivel a backend-api belső OpenAI API, változhat a JSON sémája. Ezt a későbbi konverter modulnak rugalmasan kell kezelnie.

## Definition of done

- [x] Létrejött az `src/api-client.ts` az API lekérdező függvénnyel.
- [x] Sikeres lekérdezés esetén a lekérdezett nyers JSON a `${backupDir}/chats/workdir/${conversationId}.json` fájlba mentődik (a szülőmappák automatikus létrehozásával).
- [x] Bármilyen nem-200 API válasz esetén a program egyértelműen naplózza a hibát, és leáll (nem próbálkozik végtelen ciklusban).
- [x] A Vitest tesztek lefedik a sikeres letöltést (200), az auth hibát (401) és egyéb hibákat (404/500).
- [x] Minden teszt hiba nélkül lefut, a `npm run typecheck` tiszta.
