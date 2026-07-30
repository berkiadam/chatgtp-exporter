# Cycle 05: Csatolmányok letöltése és beágyazása — Plan

**Státusz:** Task írásra kész [analyze-loop]

## Cél és megközelítés

A beszélgetések exportálása során a script felismeri az üzenetekhez csatolt fájlokat és képeket (asset pointerek és csatolmány metaadatok alapján), letölti azokat a hitelesített böngésző munkameneten keresztül base64 formátumban, majd helyben bináris fájlként menti őket. A generált Markdown fájlokban a csatolmányokra relatív hivatkozásokat helyezünk el (a képeket beágyazva, más fájlokat linkelve). A letöltéseket egy sorba (queue) szervezzük, és rate-limit védelemmel (jitter), valamint exponenciális visszalépéses (exponential backoff) retry mechanizmussal hajtjuk végre. Ha egy fájl már korábban letöltésre került, a letöltést kihagyjuk (caching).

## Érintett komponensek

- `src/markdown-converter.ts`: Bővítés a csatolmányok felismerésére, a Markdown szövegben a csatolmány-hivatkozások relatív lecserélésére, valamint a letöltendő fájlok listájának (download queue) összeállítására és visszaadására.
- `src/file-manager.ts`: Bővítés fájlnév sanitizálással (accents eltávolítása, tiltott karakterek cseréje), az `attachments/` alkönyvtárak ellenőrzésével/létrehozásával, a bináris fájlok lemezre írásával, és a fájl létezésének ellenőrzésével.
- `src/api-client.ts`: Új API hívások implementálása a Playwright kontextuson belül: a letöltési URL lekérdezése (`GET /backend-api/files/download/{id}`) és a bináris tartalom base64 kódolású letöltése a kapott URL-ről.
- `src/backup.ts`: Az exportálási folyamat bővítése a letöltési sor feldolgozásával, a letöltési és mentési logika meghívásával, a cache check (skip) végrehajtásával, a retry (exponential backoff) és a rate-limiting (delay + jitter) logikák vezérlésével.

## Tervezett módosítások

### `src/markdown-converter.ts`
- **Függvény**: `convertToMarkdown` módosítása
  - *Interfész változás*: `convertToMarkdown(conversation: Conversation, chatNumber: string, existingFilenames: Set<string>)` formára változik. Visszatérési értéke `string`-ről `{ markdown: string; attachments: Array<{ id: string; originalName: string; mimeType: string }> }` típusra változik.
  - *Viselkedés*:
    - Végigmegy az aktív ág üzenet-nódjain.
    - Ha a `message.content.parts` tömbben `image_asset_pointer` vagy `file_asset_pointer` típusú objektumot talál, vagy olyan objektumot, amely tartalmaz `asset_pointer` illetve `id` mezőt (fallback), akkor kinyeri az asset `id`-ját.
    - Megkeresi a `message.metadata.attachments` tömbben a megfelelő ID-val rendelkező csatolmányt a fájlnév, méret és MIME-típus kinyeréséhez.
    - Generál egy tisztított, egyedi relatív elnevezést a fájlnak: `attachments/<chat-sorszám>-<sanitizált-név>` (ha a fájl már létezik és az ID eltér, az attachment ID utolsó 6 karakterét fűzzük hozzá a fájlnévhez a kiterjesztés előtt, pl. `001-image-e0c55c.png` a mintaként szereplő `file_000000005cdc8246afedf2daa4e0c55c` ID esetén, elkerülve a névütközéseket és a hibás cache-találatokat). A névütközés és lemez-létezés ellenőrzése az `existingFilenames` halmaz segítségével történik (minden újonnan generált fájlnevet a `convertToMarkdown` szintén hozzáad a halmazhoz a feldolgozás során).
    - Ha kép (MIME-típus `image/` vagy `image_asset_pointer`), akkor `![név](attachments/fájlnév)` formátumot illeszt be, egyébként `[név](attachments/fájlnév)` linket.
    - Ha nincs megadott név, fallback: `attachment-<file_id>.<kiterjesztés>` (a kiterjesztést a MIME típus alapján határozzuk meg).
    - Összegyűjti és visszaadja az egyedi letöltendő fájlok listáját.

### `src/file-manager.ts`
- **Új függvények**:
  - `saveAttachmentBinary(targetPath: string, base64Data: string): void`: Létrehozza a szülőkönyvtárat, ha nem létezik, dekódolja a base64-et pufferre és kiírja a lemezre.
  - `checkFileExists(filePath: string): boolean`: Megvizsgálja, hogy a fájl létezik-e a lemezen (caching / skip céljából).
  - `getAttachmentPath(backupDir: string, projectFolder: string | undefined, filename: string): string`: Visszaadja az abszolút elérési utat (`chats/attachments/<filename>` vagy `projects/<projectFolder>/attachments/<filename>`).
  - `sanitizeAttachmentFilename(name: string): string`: Eltávolítja az ékezeteket, a tiltott írásjeleket és sanitizálja a fájlnevet.

### `src/api-client.ts`
- **Új függvények**:
  - `fetchAttachmentDownloadUrl(page: Page, fileId: string, workspaceId?: string): Promise<{ download_url: string; file_name?: string; mime_type?: string }>`: Végrehajtja a belső `/backend-api/files/download/{fileId}` kérést a Playwright `page.evaluate` segítségével, visszaadva a válasz JSON-t.
  - `downloadAttachmentAsBase64(page: Page, downloadUrl: string): Promise<string>`: Letölti a bináris fájlt a böngésző kontextusában, base64-re alakítja és visszaadja.

### `src/backup.ts`
- **Függvények**: `exportProjects` és `exportPersonalChats` módosítása
  - *Viselkedés*:
    - A hívó fél az exportálás megkezdése előtt beolvassa a lemezről a már meglévő fájlneveket egy `existingFilenames: Set<string>` halmazba.
    - Miután megvan a Markdown és az `attachments` tömb a konvertertől (melynek hívása során átadjuk az `existingFilenames` halmazt):
      - Végigmegyünk a letöltendő csatolmányokon.
      - Ellenőrizzük, hogy a csatolmány létezik-e a lemezen (caching). Ha igen, kiírjuk a konzolra, hogy `[Skipped]` és kihagyjuk az API hívásokat.
      - Ha nem létezik, letöltési kérést indítunk:
        1. Lekérjük a letöltési URL-t (`fetchAttachmentDownloadUrl`).
        2. Letöltjük base64 formátumban (`downloadAttachmentAsBase64`).
        3. Mentjük a lemezre (`saveAttachmentBinary`).
      - Minden sikeres letöltés után 1-2 másodperces késleltetést (jitter) tartunk.
      - Ha hiba történik (pl. 404, hálózati timeout), a script maximum 3-szor próbálkozik exponenciális backoff-fal (2s, 4s, 8s). A retry során újra lekérjük a letöltési URL-t a belső API-tól (`fetchAttachmentDownloadUrl`), így ha a korábbi URL időközben lejárt vagy hibás volt, friss URL-lel próbálkozunk.
      - Ha a hiba továbbra is fennáll, warning üzenetet írunk a konzolra és folytatjuk a többi letöltést/csevegést. Ha 401/403 hitelesítési hiba lép fel, azt továbbdobjuk a CLI felé az újraautentikációhoz.

## Új függőségek

Nincs új függőség. (A Playwright és a Vitest már a projekt része).

## Konfiguráció és build változások

Nincs konfiguráció változás.

## Schema Artifaktumok

Nincs bevezetett vagy módosított formális séma vagy API leíró ebben a ciklusban.

## Tesztelési stratégia

### E2E infrastruktúra

- **E2E szint:** Vegyes: a meglévő szimulált E2E teszteknél teljes mock, de kiegészítjük egy valódi, éles munkamenetet (auth_state.json) használó E2E teszttel (TS-05-07) a valós működés ellenőrzéséhez.
- **Futó service-ek:** Nincs konténeres service.
- **Mock indoklás:** A ChatGPT belső API-ja nem érhető el nyilvánosan, ezért a tesztek a Playwright `page.route` funkciójával teljesen lefedett API mockolást használnak.
- **Frontend tesztek:** Playwright (Chromium) headless módban mockolt hálózattal.
- **Backend tesztek:** Vitest a unit és integrációs tesztek futtatásához.

### Regressziós érintettség

Mivel a meglévő export folyamatokat módosítjuk (a markdown konvertálót és a mentési orchestratort), az alábbi meglévő tesztfájlokat ellenőrizni kell:

| Tesztfájl / E2E script | Miért érintett |
|---|---|
| `test/unit/markdown-converter.test.ts` | A konverter visszatérési értéke megváltozik (objektumot ad vissza a korábbi string helyett). A meglévő teszteket frissíteni kell. |
| `test/integration/backup.test.ts` | A backup folyamat mostantól meghívja a letöltési metódusokat is. A mockokat ki kell egészíteni. |
| `test/e2e/personal-chat-export.test.ts` | Az E2E tesztnek le kell fednie, hogy csatolmány nélküli chatek továbbra is hibátlanul exportálódnak (regressziós teszt). |
| `test/e2e/project-chat-export.test.ts` | Ugyanaz, mint a személyes chateknél, de a projekt chatek kontextusában. |

## Teszt specifikáció

A tesztek három szinten fognak futni:
1. **Unit tesztek (Vitest):** A `markdown-converter.ts` csatolmány-felismerési és formázási logikájának, valamint a `file-manager.ts` fájlnév-sanitizálásának és mentési segédfüggvényeinek a tesztelése.
2. **Integrációs tesztek (Vitest):** A `backup.ts` orchestrator és az `api-client.ts` közötti együttműködés tesztelése mockolt Playwright oldallal.
3. **E2E tesztek (Playwright / Vitest):** A teljes CLI folyamat szimulációja mock API-val, csatolmányokkal rendelkező chatekre és éles munkamenetet ellenőrző teszt script.

### Unit tesztek

#### `test/unit/markdown-converter.test.ts` (Bővítés)

| TC-ID | Scenario | Input | Elvárt kimenet |
|---|---|---|---|
| TC-05-01 | Személyes chat egyetlen képpel | Csevegés JSON egy `image_asset_pointer` part-tal és a hozzátartozó `metadata.attachments` bejegyzéssel. Sorszám: 1. | Visszaadja a Markdown-t, benne a `![image-name](attachments/001-image-name.jpg)` linkkel és a download queue-ban 1 elemmel (ID, név, MIME). |
| TC-05-02 | Projekt chat PDF dokumentummal | Csevegés JSON egy `file_asset_pointer` part-tal és a hozzátartozó PDF metaadattal. Sorszám: 2. | Visszaadja a Markdown-t, benne a `[doc-name](attachments/002-doc-name.pdf)` linkkel és a download queue-ban 1 elemmel. |
| TC-05-03 | Speciális karakterek a fájlnévben | Csatolmány fájlnév: `kép:2026/07?szép.png`. | A sanitizált fájlnév `kep-2026-07-szep.png` lesz, az ékezetek eltűnnek, a tiltott karakterek kötőjellé alakulnak. |
| TC-05-04 | Névtelen csatolmány fallback | Csatolmány név nélkül, ID: `file_12345`, MIME: `application/pdf`. | A generált név `attachment-file_12345.pdf` lesz. |

#### `test/unit/file-manager.test.ts` (Bővítés)

| TC-ID | Scenario | Input | Elvárt kimenet |
|---|---|---|---|
| TC-05-05 | Fájl létezés ellenőrzése és mentés | Cél elérési út és base64 string. | Mentés után a fájl létezik, tartománya helyes, a `checkFileExists` igazat ad vissza. |

### Integrációs tesztek

#### `test/integration/api-client.test.ts` (Bővítés)

| TC-ID | Scenario | Input | Elvárt kimenet |
|---|---|---|---|
| TC-05-06 | Letöltési URL sikeres lekérése | Valid file ID. | A mockolt API válaszként visszaadja a `download_url`-t és metaadatokat. |
| TC-05-07 | Bináris tartalom base64 letöltése | Valid download URL. | A mockolt fetch lefut a böngészőben, és base64 stringet kapunk vissza a Node-ban. |

### E2E tesztek

#### `test/e2e/attachments-export.test.ts` (Új)

1. **Szimulált E2E teszt futtatása (Vitest / Playwright mock):**
   - Playwright route-ok beállítása:
     - `GET /backend-api/conversations` visszaad egy csatolmányos chatet.
     - `GET /backend-api/conversation/{id}` visszaadja a chat JSON-jét csatolmánnyal.
     - `GET /backend-api/files/download/{file_id}` visszaadja a mock letöltési URL-t.
     - `GET /backend-api/estuary/content?...` visszaad egy mock bináris képet.
   - CLI futtatása a teszt konfigurációval.
   - Ellenőrzés: A `chats/` mappában létrejön a `.md` fájl relatív hivatkozással, az `attachments/` mappában pedig a letöltött fájl.
2. **Duplikált letöltés ellenőrzés (Caching):**
   - Előre elhelyezünk egy fájlt az `attachments/` mappában.
   - Futtatjuk a CLI-t.
   - Ellenőrzés: A logokban megjelenik a kihagyás (skip) jelzés, és az API hívások nem futnak le a meglévő fájlra.
3. Valós munkamenet E2E tesztfájl (`test/e2e/real-session.test.ts`) és futtató script (`test/e2e/cycle-05-real-session.sh`):
   - A `cycle-05-real-session.sh` script futtatja a `real-session.test.ts` tesztet a konvencióknak megfelelően.
   - Megpróbálja betölteni a valós `auth_state.json` állományt.
   - Ha a session lejárt (401/403), tiszta hibaüzenettel tér vissza: *"A munkamenet lejárt..."*.
   - Ha érvényes, letölti a legutolsó chatet, és ellenőrzi a csatolmányok fizikai létrejöttét.

## Végrehajtási sorrend

1. `plan-questions.md` megválaszolása és jóváhagyása a felhasználóval.
2. `plan.md` státuszának átállítása `Task írásra kész`-re a jóváhagyás után.
3. Feladatlista (`tasks.md`) kidolgozása a 04-es fázisban.
4. `src/markdown-converter.ts` és unit tesztek implementálása.
5. `src/file-manager.ts` bővítése és unit tesztek implementálása.
6. `src/api-client.ts` bővítése és integrációs tesztek implementálása.
7. `src/backup.ts` bővítése a letöltő sor feldolgozásával, jitter és backoff retry megvalósításával.
8. Szimulált E2E teszt megírása és futtatása.
9. Valós session E2E tesztfájl (`real-session.test.ts`) és futtató script (`cycle-05-real-session.sh`) megírása.
10. Validációs tesztek futtatása (07 fázis).
11. Rendszerdokumentáció szinkronizálása (08 fázis).

## Ellenőrzési stratégia

Minden lépés végén parancssori ellenőrzést hajtunk végre:
- Típusellenőrzés: `npm run typecheck` (ellenőrizzük, hogy a package.json-ben létezik-e)
- Unit tesztek futtatása: `npx vitest run test/unit/markdown-converter.test.ts` és `npx vitest run test/unit/file-manager.test.ts`
- Integrációs tesztek futtatása: `npx vitest run test/integration/`
- E2E tesztek futtatása: `npx vitest run test/e2e/attachments-export.test.ts`

## Kockázatok és döntési pontok

- **Rate limit (429) és IP blokkolás:** A ChatGPT backend API nagyon szigorú rate limitet alkalmaz. Ezt a letöltések közötti 1-2 másodperces jitter delay-jel és exponenciális backoff retry logikával kezeljük.
- **Hálózati / Letöltési hibák:** Nem szakítjuk meg az egész mentést, ha egy csatolmány nem tölthető le. Ez biztosítja a robusztus működést. A hibát a konzolra naplózzuk warningként.
