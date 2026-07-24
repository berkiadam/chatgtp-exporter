# Cycle 03: Csevegéslista lekérése és személyes chatek mentése Markdown formátumban

**Státusz:** `Piszkozat [analyze-loop]`


## Célkitűzés

A felhasználó egyetlen mentési futással exportálhassa a ChatGPT bal oldali sávjának „Csevegések” szekciójában látható beszélgetéseket a konfigurált mentési könyvtárba, sidebar-sorrendű, olvasható Markdown fájlokként. Az export a már működő hitelesített munkamenetre és az egyedi csevegéslekérésre épül.

## Architektúra / folyamat leírás

```mermaid
graph LR
    U["Felhasználó<br/>CLI futtatás"] -->|"① mentés indítása"| B["Mentési folyamat"]
    B -->|"② csevegéslista lekérése"| A["ChatGPT backend-api"]
    A -->|"③ lista sidebar-sorrendben"| B
    B -->|"④ egyedi csevegések lekérése"| A
    A -->|"⑤ csevegésgráfok"| B
    B -->|"⑥ aktív ág konvertálása"| M["Markdown export"]
    M -->|"⑦ fájlok mentése"| F["backupDir/chats/"]
```

```mermaid
sequenceDiagram
    actor U as Felhasználó
    participant CLI as CLI
    participant API as ChatGPT backend-api
    participant FS as Fájlrendszer
    U->>CLI: ① Mentési futás indítása
    CLI->>API: ② GET /backend-api/conversations
    API-->>CLI: ③ Rendezett csevegéslista
    loop Minden kiválasztott csevegés
        CLI->>API: ④ GET /backend-api/conversation/{conversationId}
        API-->>CLI: ⑤ Csevegés részletes gráfja
        CLI->>FS: ⑥ Aktív ág Markdown fájljának mentése
    end
    CLI-->>U: ⑦ Futási összegzés
```

## Komponensek és viselkedés

### Csevegéslista

- A mentési futás hitelesített `GET /backend-api/conversations` kéréssel kéri le a csevegéslistát.
- A kérés kiinduló paraméterei:
  - `offset=0`
  - `limit=<pozitív egész lapméret>`
  - `order=updated`
  - `is_archived=false`
  - `is_starred=false`
- A sikeres válasz HTTP `200`, `application/json` tartalommal.
- A válasz felső szintű alakja:

```json
{
  "items": [
    {
      "id": "6a60c90c-e918-83eb-a0f2-96c537597fbd",
      "title": "Világos pörkölésű kávék",
      "create_time": "2026-07-22T13:44:54.922121Z",
      "update_time": "2026-07-22T13:45:05.012343Z",
      "is_archived": false
    }
  ],
  "total": 29,
  "limit": 28,
  "offset": 0
}
```

- Az export sorrendje a válasz `items` sorrendje. Az `order=updated` kérés mellett az első elem a sidebar legfelső, legutóbb frissített csevegése.
- A `maxChats` a futás során exportálandó csevegések felső korlátja. Pozitív egész N esetén a script az első legfeljebb N listaelemet kéri le, szükség szerint több oldalon (`offset` növelésével), amíg el nem éri N-et vagy elfogynak az elemek. `null` esetén a `total` eléréséig minden oldalt lekér.
- Kizárólag azok a beszélgetések exportálandók, amelyek a ChatGPT bal oldali sávjában a „Csevegések” cím alatt jelennek meg. Más sidebar-szekciók elemei nem tartoznak ebbe az exportba.
- A listában szereplő minden csevegést exportálunk, beleértve az üres (üzenet nélküli) vagy el nem nevezett (pl. `"New chat"`) beszélgetéseket is; a script nem végez szűrést a tartalom megléte alapján.


### Egyedi csevegések lekérése

- Minden kiválasztott listaelem `id` értékével `GET /backend-api/conversation/{conversationId}` kérés készül.
- Az egymást követő csevegéslekérdezések elküldése között a script tartson egy fix, 1 másodperces (1000 ms) várakozási időt a rate limit (429-es hiba) elkerülése érdekében.
- A sikeres válasz HTTP `200`, és legalább az alábbi adatokat biztosítja:


```json
{
  "title": "Világos pörkölésű kávék",
  "create_time": 1784727894.922121,
  "conversation_id": "6a60c90c-e918-83eb-a0f2-96c537597fbd",
  "default_model_slug": "gpt-5-5",
  "mapping": {
    "root-node": {
      "id": "root-node",
      "message": null,
      "parent": null,
      "children": ["user-node"]
    }
  },
  "current_node": "assistant-node"
}
```

- Az aktív ág a `current_node` csomóponttól a `parent` kapcsolatokon visszafelé a gyökérig vezető út, időrendi sorrendbe fordítva. A nem ezen az útvonalon lévő korábbi szerkesztések és regenerált válaszok kimaradnak.
- Csak a `user` (felhasználó) és `assistant` (ChatGPT) szerepkörű üzeneteket exportáljuk. A `system` és `tool` szerepkörű üzeneteket figyelmen kívül hagyjuk.
- Az üzenetek tartalmából csak a szöveges (`text`) típusú részeket exportáljuk. Ha egy üzenet nem támogatott elemet (pl. képet, feltöltött fájlt, vagy egyéb multimodális részt) tartalmaz, annak a helyén a Markdown fájlban egy `[Csatolmány: <eredeti_fájlnév_vagy_id>]` alakú helyőrzőt helyezünk el.

- Az egyedi lekérés hibaágainak futásszintű hatása K05-ben tisztázandó.

### Markdown export

- Minden sikeresen feldolgozott csevegés egy UTF-8 kódolású Markdown fájlba kerül.
- A fájl törzsének alakja:

````markdown
---
conversation_id: "6a60c90c-e918-83eb-a0f2-96c537597fbd"
created_at: "2026-07-22T13:44:54.922Z"
model: "gpt-5-5"
---

# Világos pörkölésű kávék

> **Mentés időpontja:** 2026-07-24 12:51

---

### Felhasználó
Milyen ízjegyek jellemzők?

### ChatGPT
Gyakoriak a gyümölcsös és virágos ízjegyek.
````

- A `conversation_id` a részletes válasz azonosítója.
- A `created_at` UTC ISO 8601 időpont.
- A `model` értéke elsődlegesen a csevegés részletes JSON válaszának gyökerében található `default_model_slug` mezőből származik. Ha ez a mező hiányzik vagy `null`, fallback-ként az aktív ág legutolsó asszisztensi (ChatGPT) üzenetéből próbáljuk meg kinyerni a `model_slug` értéket. Ha így sem határozható meg, az érték `"unknown"` lesz.

- A cím az eredeti csevegéscím.
- A mentés időpontja a futás helyi ideje `YYYY-MM-DD HH:mm` formátumban.
- Az aktív ág felhasználói és asszisztensi üzenetei időrendi sorrendben jelennek meg `### Felhasználó`, illetve `### ChatGPT` címkével.
- A szöveges tartalom Markdown formázása — beleértve a kódblokkokat, táblázatokat és képleteket — tartalmilag változatlan marad.
- Projektmező nem kerül a személyes chat frontmatterébe.

### Fájlmentés és futási eredmény

- A célkönyvtár `<backupDir>/chats/`.
- A fájlok háromjegyű, egytől induló sorszámot kapnak az export sorrendjében: `001-`, `002-`, …; 999 fölött a sorszám a szükséges számú jegyre bővül.
- Példa: `001-vilagos-porkolesu-kavek.md`.
- A tiltott `\ / : * ? " < > | !` karakterek helyére `-` kerül. Ha a címtisztítás után a fájlnév teljesen üres maradna (pl. ha a csevegés címe csak emoji, vagy kizárólag tiltott karakterekből állt), akkor az `untitled` nevet kapja (pl. `001-untitled.md`). A fájlok egyediségét a sorszámozás garantálja, így az azonos nevű csevegések sem ütköznek.

- A mentési folyamat elindításakor a script ellenőrzi, hogy a `<backupDir>/chats/` mappában találhatók-e korábbi mentésből származó Markdown fájlok. Ha igen, a script létrehoz egy biztonsági mentés alkönyvtárat a `chats/backup/<YYYY-MM-DD_HH-mm-ss>/` (helyi idő szerinti dátum-idő formátummal) útvonalon, és a `chats/` gyökerében lévő összes korábbi `.md` fájlt átmozgatja ide. Az `attachments/` és `backup/` mappák tartalmát nem mozgatja el, így azok érintetlenül maradnak.

- Sikeres futáskor a felhasználó összegzést kap legalább a listázott, sikeresen mentett és sikertelen csevegések darabszámáról.

### API-hibák

- A lista- és részletkérések nem `2xx` válaszai hibának számítanak.
- Ha a csevegéslista lekérése sikertelen, vagy ha a futás során bárhol `401 Unauthorized` vagy `403 Forbidden` hitelesítési hiba lép fel, a script azonnal leáll, hibaüzenetet ír a konzolra, és elindítja az interaktív bejelentkezési folyamatot (non-headless böngésző a `https://chatgpt.com/` oldallal). Sikeres hitelesítés után az állapotot elmenti, és a mentési folyamat újraindul.
- Ha egy egyedi csevegés letöltése vagy lemezre írása hibára fut (pl. `404 Not Found`, `5xx` szerverhiba, hibás JSON vagy fájlírási hiba), a script nem áll le teljesen: kiírja a hibát a konzolra (tartalmazva az érintett csevegés címét és ID-jét), a statisztikában sikertelennek jelöli, és folytatja a következő csevegés feldolgozásával.

- Hibaválasz-példa:

```json
{
  "status": 401,
  "statusText": "Unauthorized"
}
```

## Out of scope

- A „Csevegések” sidebar-szekción kívüli elemek exportálása.
- Projektek és projekthez tartozó csevegések exportálása; ez a Cycle 04 tárgya.
- Csatolmányok letöltése és Markdownba ágyazása; ez a Cycle 05 tárgya.
- Inkrementális mentés, módosításidő-alapú átugrás és automatikus retry; ezek a Cycle 06 tárgyai (a fix 1 másodperces késleltetés viszont beépítésre kerül ebben a ciklusban).

- Archivált csevegések exportálása.
- Csillagozott csevegések külön exportálási módja.
- Az API által visszaadott Markdown tartalom stilisztikai átformázása.
- Formális API-séma létrehozása; jelenleg a rögzített hálózati forgalom a viselkedési referencia.

## Hivatkozott fájlok

- [Projekt LLD](../../LLD.md)
- [Fejlesztési roadmap](../roadmap.md)
- [Cycle 02 specifikáció](../cycle-02-api-client/spec.md)
- [Aktuális rendszer-áttekintés](../../docs-generated/system-overview.md)
- [Rögzített ChatGPT hálózati forgalom](../../docs/chatgpt.com.har)

## Teszt specifikáció

- Lista happy path: rendezett lista érkezik, és a mentés ugyanebben a sorrendben dolgozza fel az elemeket.
- Limit: a mentett csevegések száma nem lépi túl a pozitív `maxChats` értéket.
- Korlátlan lista: `maxChats=null` mellett a specifikált kör összes elérhető csevegése feldolgozásra kerül.
- Üres lista: nulla Markdown fájl készül, a futás sikeresen, nulla mentéssel zárul.
- Aktív ág: elágazó csevegésből kizárólag a `current_node` ősei kerülnek a Markdownba; az alternatív ág üzenetei nem.
- Markdown: a frontmatter mezői, a cím, a mentési idő, a szerepcímkék, az üzenetsorrend, a kódblokk, a táblázat és a képlet megőrzése ellenőrzendő.
- Fájlnév: tiltott karaktereket, ékezeteket, üres vagy ütköző címeket tartalmazó esetek a K07 döntése szerint ellenőrzendők.
- Hibák: `401`, `403`, `404`, `429` és `5xx`, továbbá hibás JSON és hiányzó kötelező mező viselkedése a K05 döntése szerint ellenőrzendő.
- Regresszió: a meglévő munkamenet-kezelés és egyedi csevegéslekérés korábbi sikeres és hibás útjai változatlanul működnek.
- E2E: szimulált API-válaszokkal egy teljes mentési futás a listázástól a több, sorrendhelyes Markdown fájl létrejöttéig igazolja az elfogadási feltételeket.

## Kockázatok

- A nem publikus ChatGPT API végpontjai és válaszstruktúrái előzetes értesítés nélkül változhatnak.
- A rögzített lista 28 elemű lapot és `total` értéket mutat, de a következő lap viselkedése nincs mintával igazolva.
- A csevegésgráf sok, nem egyszerű szöveges tartalomtípust tartalmazhat; ezek támogatási köre döntés nélkül tartalomvesztéshez vezethet.
- A címnormalizálás különböző címeket azonos fájlnévre alakíthat.
- A mentés közbeni részleges API-hiba hiányos exportot eredményezhet; a kívánt folytatási viselkedés még nyitott.

## Definition of done

- [x] Kizárólag a bal oldali sáv „Csevegések” szekciójában megjelenő beszélgetések kerülnek az exportlistába.
- [x] A `maxChats` korlát minden támogatott értékénél a specifikált számú csevegés kerül feldolgozásra.
- [x] A fájlok sorszáma a sidebar felülről lefelé vett sorrendjét követi, a legfrissebb csevegés `001-` prefixet kap.
- [x] Minden sikeresen feldolgozott csevegés a véglegesített címnormalizálási szabály szerinti, egyedi Markdown fájlban jelenik meg.
- [x] Minden Markdown fájl érvényes YAML frontmattert tartalmaz `conversation_id`, `created_at` és `model` mezővel.
- [x] Kizárólag az aktív üzenetág támogatott üzenetei jelennek meg, időrendi sorrendben.
- [x] A támogatott kódblokkok, táblázatok és képletek tartalma megmarad.
- [x] Az API-, adatformátum- és fájlmentési hibaágak a véglegesített szabály szerint, ellenőrizhető felhasználói eredménnyel zárulnak.
- [x] A futási összegzés darabszámai megfelelnek a tényleges listázási és mentési eredménynek.
- [x] A Cycle 01–02 meglévő viselkedése regressziós ellenőrzéssel változatlannak bizonyul.
- [x] Egy E2E elfogadási ellenőrzés igazolja a teljes listázás–részletlekérés–Markdown-mentés folyamatot.
- [x] Ha a `chats/` mappában korábbi mentésből származó `.md` fájlok vannak, a script létrehozza a `chats/backup/<timestamp>/` mappát, és oda mozgatja a korábbi `.md` fájlokat, miközben az `attachments/` mappa érintetlen marad.
