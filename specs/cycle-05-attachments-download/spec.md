# Cycle 05: Csatolmányok letöltése és beágyazása

**Státusz:** `Tervezésre kész`

## Célkitűzés

A beszélgetések exportálása során a script felismeri az üzenetekhez csatolt fájlokat és képeket, letölti azokat a megfelelő helyi alkönyvtárba, és a generált Markdown fájlokban relatív linkekkel hivatkozik rájuk. Ezzel biztosítjuk, hogy a lementett chatek offline is tartalmazzák a képeket és csatolt dokumentumokat.

## Architektúra / folyamat leírás

```mermaid
graph TD
    A["Backup indítása"] --> B["Beszélgetés JSON letöltése"]
    B --> C["Aktív ág bejárása és csatolmányok azonosítása ①"]
    C --> D["Markdown generálás relatív hivatkozásokkal ②"]
    D --> E["Csatolmányok letöltési sorának összeállítása ③"]
    E --> F["Várakozás a rate-limit elkerülésére ④"]
    F --> G["Csatolmány letöltési url lekérése\nGET /backend-api/files/download/{id} ⑤"]
    G --> H["Fájl bináris letöltése a download_url-ről ⑥"]
    H --> I["Mentés a célkönyvtárba\n(chats/attachments/ vagy projects/.../attachments/) ⑦"]
    I --> J{"Van még letöltendő csatolmány?"}
    J -- "Igen" --> F
    J -- "Nem" --> K["Markdown mentése lemezre ⑧"]
```

## Komponensek és viselkedés

### 1. Markdown konvertáló bővítése
A konvertálási folyamat során a script végigmegy az aktív ág üzenet-nódjain (időrendben).
- **Csatolmányok felismerése**: A nódok `message.content.parts` tömbjében keresi azokat az objektumokat, amelyeknek a típusa `image_asset_pointer` vagy `file_asset_pointer` (vagy tartalmaznak `asset_pointer` illetve `id` mezőt).
- **Metaadatok párosítása**: A megtalált asset pointerek alapján kikeresi az üzenet `message.metadata.attachments` tömbjéből a csatolmány részletes adatait (fájlnév, méret, MIME-típus).
- **Helyettesítés a Markdownban**:
  - Kép típusú csatolmány esetén (MIME-típus `image/`-vel kezdődik, vagy a part típusa `image_asset_pointer`):
    `![<eredeti_név>](attachments/<mentett-fájlnév>)`
  - Nem kép típusú csatolmány esetén (PDF, irodai dokumentumok stb.):
    `[<eredeti_név>](attachments/<mentett-fájlnév>)`
  - Ha az eredeti fájlnév nem határozható meg, a fallback név: `attachment-<file_id>.<kiterjesztés>`.
- **Download Queue (letöltési sor)**: A konverter a Markdown szöveg mellett visszaadja a letöltendő csatolmányok listáját is (fájl ID, kiterjesztés, mentési fájlnév).

### 2. Csatolmány-kezelő (attachment-manager)
Új komponensként jön létre a csatolmányok letöltésének és mentésének kezelésére.
- **Letöltési mechanizmus**: A hitelesített böngésző kontextusában (Playwright `page.evaluate` hívásokkal) valósul meg, a következő két lépésben:
  1. Meghívja a `/backend-api/files/download/{file_id}` belső API-t, amely sikeres válasz (200 OK) esetén visszaadja a letöltési URL-t tartalmazó JSON-t.
  2. Letölti a bináris tartalmat a kapott `download_url` címről, amit Base64 kódolással ad át a Node.js futtatókörnyezetnek.
- **Fájlmentés**: A Node.js oldalon a Base64-es tartalmat bináris pufferré alakítja, és a megfelelő mappába menti.
- **Létező fájlok átugrása (Download Cache / Skip)**: Letöltés megkezdése előtt a script ellenőrzi, hogy a célfájl (a meghatározott fájlnévvel) már létezik-e a lemezen. Ha a fájl létezik, nem kezdeményezi a letöltési folyamatot az API felé (átugorja azt), ezzel kímélve a sávszélességet és elkerülve a felesleges API hívásokat.
- **Könyvtárszerkezet**:
  - Személyes chateknél: `chats/attachments/`
  - Projekt chateknél: `projects/<projekt-mappa>/attachments/`
- **Fájlelnevezési konvenció**: `<chat-sorszám>-<sanitizált-eredeti-név>` (pl. `001-kep.png`). A `<chat-sorszám>` a kimentett Markdown fájl 3 jegyű sorszáma (pl. `001`, `002`), így biztosítva a csatolmányok egyediségét a különböző beszélgetések között.

### 3. API Végpontok és Válaszok

#### GET `/backend-api/files/download/{file_id}`
- **Leírás**: Lekéri az egyedi csatolmány letöltési URL-jét.
- **Válasz formátum (200 OK)**:
```json
{
  "status": "success",
  "download_url": "https://chatgpt.com/backend-api/estuary/content?id=file_000000005cdc8246afedf2daa4e0c55c&ts=495780&p=fs&cid=1&sig=7addd0f47d1b9c0a77b7e7e4ad7af6406e2c84d5b911ab6ff2b318a7f0708e1f&v=0",
  "metadata": null,
  "file_name": "image-1784727841382.jpg",
  "creation_time": null,
  "no_auth_user_upload": null,
  "mime_type": null,
  "file_size_bytes": 226463
}
```

#### GET (a kapott `download_url`-ről)
- **Leírás**: Letölti a tényleges bináris fájltartalmat.
- **Válasz**: Bináris stream / fájl tartalom.

### 4. Hibakezelés és Retry Logika
- **Letöltési hibák**: Ha egy csatolmány letöltése meghiúsul (pl. 404 hiba, timeout vagy hálózati probléma), a script figyelmeztetést (warning) ír a konzolra, de a csevegés mentését nem szakítja meg. A Markdown fájlban a relatív hivatkozás megmarad.
- **Retry mechanizmus**: Sikertelen letöltés esetén a script maximum 3-szor újrapróbálkozik exponenciális várakozási idővel (pl. 2s, 4s, 8s).
- **Rate limiting**: Az egymást követő csatolmány-letöltések között fix 1-2 másodperces véletlenszerű várakozási időt (jitter) tartunk, hogy minimalizáljuk a belső API túlterhelésének kockázatát.

## Out of scope

- Avatarok és külső (nem ChatGPT-ben feltöltött) linkek képeinek letöltése.
- A korábbi ciklusokban már lementett, történeti csevegések csatolmányainak utólagos, regresszív letöltése (csak az aktuálisan exportált chateknél fut le).
- Hangüzenetek (voice mode) hangfájljainak letöltése, ha azok nem szerepelnek a standard metadata csatolmányok között.

## Hivatkozott fájlok

- Gyökér LLD leírás: `../../LLD.md`
- Generált Rendszer-áttekintés: `../../docs-generated/system-overview.md`

## Teszt specifikáció

### Happy Path Tesztelések
- **TS-05-01: Személyes chat egyetlen képpel**
  - Bemenet: Csatolt JPG képet tartalmazó csevegés JSON.
  - Elvárt kimenet: A `chats/attachments/` mappában létrejön a `001-<tisztított-név>.jpg` fájl. A Markdown fájlban `![kép](attachments/001-<tisztított-név>.jpg)` formátumú hivatkozás szerepel.
- **TS-05-02: Projekt chat PDF dokumentummal**
  - Bemenet: Csatolt PDF fájlt tartalmazó projekt csevegés JSON.
  - Elvárt kimenet: A `projects/<projekt-név>/attachments/` mappában létrejön a `001-<tisztított-név>.pdf` fájl. A Markdown fájlban `[dokumentum](attachments/001-<tisztított-név>.pdf)` formátumú hivatkozás szerepel.
- **TS-05-03: Speciális karakterek a fájlnévben**
  - Bemenet: Csatolmány, aminek a neve tiltott karaktereket tartalmaz (pl. `kép:2026/07?szép.png`).
  - Elvárt kimenet: A mentett csatolmány neve sanitizálva lesz (pl. `001-kep-2026-07-szep.png`) és a Markdown link is erre fog mutatni.

### Hibakezelési Tesztelések
- **TS-05-04: Csatolmány letöltés sikertelensége**
  - Bemenet: Olyan csevegés JSON, ahol a csatolmány letöltési URL lekérése 404-es hibát ad.
  - Elvárt kimenet: A script figyelmeztetést ír a konzolra, nem szakad meg a futás. A Markdown fájl sikeresen elmentődik a hivatkozással együtt, de a bináris fájl nem jön létre a lemezen.
- **TS-05-05: Névtelen csatolmány fallback**
  - Bemenet: Csatolmány üres fájlnévvel a metaadatokban.
  - Elvárt kimenet: A script az `attachment-<file_id>` nevet használja, és a MIME típus alapján határozza meg a kiterjesztést.

### Regressziós Ellenőrzések
- **TS-05-06: Csatolmány nélküli csevegések mentése**
  - Ellenőrizni kell, hogy a csatolmánnyal nem rendelkező személyes és projekt chatek továbbra is hibátlanul lefutnak, nem próbálkoznak letöltéssel, és a Markdown kimenetük változatlan marad a korábbi ciklusokhoz képest.

### Éles munkamenet / Valós E2E Tesztelés
- **TS-05-07: Valós/Éles E2E teszt futtatása (Real session check)**
  - Cél: A meglévő, éles `auth_state.json` munkamenettel elindítani az export folyamatot és ellenőrizni a csatolmányok letöltését.
  - Működés: 
    1. A teszt megkísérli betölteni a meglévő `auth_state.json` munkamenetet, és headless módban lekérdezni az API-t.
    2. Ha a munkamenet lejárt (401/403 hitelesítési hiba), a teszt nem omlik össze csendben, hanem kiír egy egyértelmű hibaüzenetet: *"A munkamenet lejárt vagy érvénytelen. Kérjük, indítsd el a scriptet interaktív módban a bejelentkezéshez (npm run dev), majd futtasd újra a tesztet!"*, és sikertelen státusszal kilép.
    3. Ha a munkamenet érvényes, a teszt lekér egy csatolmányt tartalmazó valós chatet (vagy a legfrissebb chatek egyikét), letölti annak a csatolmányait, és ellenőrzi, hogy a bináris fájl fizikailag létrejön-e a megfelelő lemezmappában, a Markdown fájlban pedig a relatív link helyes.
- **TS-05-08: Már letöltött csatolmányok átugrása (Caching check)**
  - Cél: Igazolni, hogy ha a csatolmány már létezik a célmappában, a script nem tölti le újra.
  - Működés: A teszt elindítja a mentési folyamatot úgy, hogy a lemezre előre elhelyezi a csatolmányt. A scriptnek észlelnie kell a meglévő fájlt, át kell ugrania a letöltését (nem kezdeményezve API hívást), és ezt jeleznie kell a konzolon (pl. `[Skipped]`), miközben a Markdown linket megfelelően generálja.

## Kockázatok

- **Rate limit**: A sok csatolmányt tartalmazó csevegések letöltésekor az OpenAI rate-limitelheti a `/files/download` API hívásokat. Ezt throttlinggal (1-2s várakozás) kezeljük.
- **Munkamenet lejárat**: A bináris fájl letöltése során az auth token lejárhat. Ha a `/files/download` 401-et vagy 403-at ad vissza, a scriptnek ezt továbbítania kell a CLI felé az újraautentikáció elindításához.

## Definition of done

- [ ] A script felismeri a beszélgetésekben lévő csatolmányokat (képeket és egyéb fájlokat) az aktív üzenet-ágakban.
- [ ] A csatolmányok letöltődnek a megfelelő alkönyvtárba (`chats/attachments/` vagy `projects/<projekt-név>/attachments/`).
- [ ] A mentett fájlok neve a `<chat-sorszám>-<eredeti-név>` konvenciót követi, megfelelően tisztított és ékezetmentesített fájlnevekkel.
- [ ] A Markdown fájlok relatív hivatkozásokkal hivatkoznak a csatolmányokra (képeknél `![]()` beágyazással, más fájloknál `[]()` linkkel).
- [ ] A csatolmány letöltési hiba esetén a script nem áll le, hanem figyelmeztetést ír ki, és folytatja a többi csevegés mentését.
- [ ] Ha a csatolmány fájl már létezik a megfelelő helyi lemezmappában, a script nem hívja meg újra a letöltési API-kat, hanem átugorja a letöltést.
- [ ] A Vitest tesztek (unit és integration) lefedik az új csatolmány-felismerési és letöltési funkciókat (mock API és letöltő végpontokkal).
- [ ] Az E2E teszt szimulált környezetben igazolja, hogy a csatolmányt tartalmazó chat futtatása után a bináris fájl létrejön a célkönyvtárban, és a Markdown fájl a helyes relatív linket tartalmazza.
- [ ] Létrejött egy valós munkamenetet használó E2E teszt/szanitás script (pl. `test/e2e/cycle-05-real-session.test.ts`), amely sikeresen lefut érvényes session esetén, lejáró session esetén pedig érthető hibaüzenettel és cselekvési útmutatóval tér vissza.

