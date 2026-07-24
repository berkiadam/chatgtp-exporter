# Cycle 02: API kliens és egyedi csevegés lekérdezése — Plan kérdések

- [x] K01 — **E2E és integrációs tesztelési stratégia.** A projekt jelenlegi tesztelési infrastruktúrája a `conventions.md` alapján hibrid/native gazdagépes folyamatokra épül (Playwright route mock interceptorok, local Vitest, nincs Docker/container stack). Ez eltér a "Szigorú konténerizációs szabállyal". Hogyan járjunk el? → Opció 1: Meglévő hibrid/native tesztinfrastruktúra (Playwright route mock) használata, részleges mock szinttel.
  - **Opció 1:** Használjuk a meglévő hibrid/native tesztinfrastruktúrát ebben a ciklusban is (Playwright `route()` interception használatával Vitest-ben a belső API válaszok mockolására), hogy minimalizáljuk a meglévő tesztfájlok átírásának kockázatát és illeszkedjünk a `conventions.md`-hez. (Ajánlott, mivel a ChatGPT backend-api nem érhető el élesben teszt-tokenek nélkül).
  - **Opció 2:** Alakítsuk át a teljes tesztelési infrastruktúrát teljesen konténerizálttá (Docker Compose alapon mock server konténer futtatása).
  - *Ajánlás:* Opció 1, részleges mock szinttel (Playwright `route` interceptor a `/backend-api` hívásokhoz, natív futtatás).
- [x] K02 — **temp/test-fetch.ts működése.** A manuális ellenőrzésre szolgáló `temp/test-fetch.ts` szkript honnan vegye a lekérdezni kívánt `conversationId`-t? → Opció 1: Első parancssori argumentumként vegye át.
  - **Opció 1:** Első parancssori argumentumként vegye át (pl. `npx tsx temp/test-fetch.ts <id>`).
  - **Opció 2:** Olvassa be egy `TEST_CONVERSATION_ID` környezeti változóból vagy a `config.json`-ból.
  - *Ajánlás:* Opció 1, parancssori argumentumként, mert ez a legrugalmasabb a manuális teszteléshez.
- [x] K03 — **API Kliens hiba-kezelés és leállás.** A specifikáció szerint: *"Ha a válasz státusza nem 200, a függvény egyértelmű hibaüzenettel ellátott `Error`-t dob, amelyet a program kilogol, majd leáll."* Az `api-client.ts`-ben lévő `fetchConversation` dobja a hibát, és az azt meghívó fő program (pl. `src/index.ts` vagy tesztek) felelőssége a `process.exit(1)` hívásával leállni, vagy az `api-client.ts` maga hívjon `process.exit(1)`-et? → Opció 1: A fetchConversation csak dobja a hibát, a hívó pedig leállítja a folyamatot.
  - **Opció 1:** Az `fetchConversation` csak dobja a hibát, és a hívó (`src/index.ts`) kezeli és lép ki (`process.exit(1)`). Ez tisztább, mert így a függvény tesztelhető marad Vitest-ben anélkül, hogy a teszt futó Node folyamata leállna.
  - **Opció 2:** Az `fetchConversation` közvetlenül leállítja a folyamatot.
  - *Ajánlás:* Opció 1, mert tesztelhetőségi szempontból jobb, ha a modul nem hív közvetlenül `process.exit()`, csak hibát dob, amit a CLI belépési pont (`index.ts`) elkap és leállít.
