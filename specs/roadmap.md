# Fejlesztési Roadmap

**Státusz:** `Kész`

## Nyitott kérdések

- [x] K01 — A ChatGPT Team projektek belső backend-api végpontjainak pontos címe és struktúrája nem dokumentált. Hogyan derítsük fel ezeket? → A `docs/chatgpt.com.har` fájlban rögzített hálózati forgalomból olvassuk ki a belső API végpontok felépítését.
- [x] K02 — A Playwright interaktív belépés során a Cloudflare bot detection kikerüléséhez elegendő a standard Playwright perzisztens böngésző kontextus, vagy szükség van speciális indítási paraméterekre? → Első körben a standard Playwright `persistentContext`-et használjuk, szükség esetén finomhangoljuk (pl. user-agent, egyedi Chromium profil).

---

## Cycle 01 — Munkamenet-kezelés és interaktív bejelentkezés ✅ (kész)

**Viselkedés:** A parancssori eszköz indításakor, ha nem talál érvényes munkamenetet (`auth_state.json`), egy látható (non-headless) Chromium böngészőt nyit meg a ChatGPT bejelentkező oldalával. Miután a felhasználó sikeresen bejelentkezett, a script kimenti a sütiket és a local storage tartalmát az `auth_state.json` fájlba, majd bezárja a böngészőt. Következő futtatáskor a script headless módban tölti be ezt az állapotot.

**Érintett komponensek:** 
- `config.json` (beállítások kezelése)
- `src/auth.js` (munkamenet mentés, betöltés és validáció)
- `index.js` (CLI belépési pont és fő folyamat)

**Előfeltétel:** —

**Mock stratégia:** A tesztelés során a Playwright `route` elfogásával szimuláljuk a sikeres bejelentkezést és a ChatGPT főoldal elérését, vagy a hiányzó/lejárt munkamenet miatti 401-es hibát.

**Teszt kritérium:** 
- Ha az `auth_state.json` hiányzik, a script non-headless böngészőt indít a `https://chatgpt.com` címen.
- A sikeres belépést követően létrejön az `auth_state.json` a megfelelő cookie és local storage struktúrával.
- Ha az `auth_state.json` létezik és érvényes, a script headless módban indul el, és nem nyit meg interaktív böngészőt.

---

## Cycle 02 — API kliens és egyedi csevegés lekérdezése ✅ (kész)

**Viselkedés:** A script a betöltött munkamenet segítségével képes a háttérben közvetlenül lekérdezni egy adott csevegés részletes adatait a ChatGPT belső backend-api végpontjáról (`/backend-api/conversation/<id>`), és a visszakapott nyers JSON választ elmenti a lemezre.

**Érintett komponensek:**
- `src/api-client.js` (belső API hívások Playwright kontextuson keresztül)

**Előfeltétel:** Cycle 01

**Mock stratégia:** Egy helyi mock HTTP végpontot (vaparancssor vagy Playwright route mockot) állítunk be, amely a `/backend-api/conversation/<id>` hívásokra előre rögzített ChatGPT JSON válaszokat ad vissza.

**Teszt kritérium:** A megadott conversation ID alapján a script sikeresen letölti a nyers JSON adatot, és hiba (pl. 401 Unauthorized) esetén jelez a felhasználónak, majd felkínálja az újra-bejelentkezést.

---

## Cycle 03 — Csevegéslista lekérése és személyes chatek mentése Markdown formátumban ✅ (kész)

**Viselkedés:** A script lekéri a személyes csevegések listáját az API-ról (a `maxChats` konfigurált limitig), és mindegyikből elkészíti a formázott Markdown fájlt a `chats/` mappába. A fájlok neve sorszámozott (pl. `001-cseveges-cime.md`), a ChatGPT sidebarjában látható sorrendet (legújabb az alacsonyabb sorszám) követve. Csak az aktív üzenet-ágat menti le, YAML frontmatterrel a fájlok elején.

**Érintett komponensek:**
- `src/markdown-converter.js` (JSON-ból Markdown konvertálás, frontmatter generálás, címek tisztítása)
- `src/file-manager.js` (mappák és sorszámozott fájlok írása, deduplikáció előkészítése)
- `src/backup.js` (a mentési folyamat koordinálása)

**Előfeltétel:** Cycle 02

**Mock stratégia:** Mock API lista és conversation részletek végpontok.

**Teszt kritérium:** A futás végén a `chats/` könyvtárban létrejönnek a helyesen elnevezett Markdown fájlok. A fájlok elején ott van a YAML frontmatter a szükséges metaadatokkal, és a beszélgetés tartalma tiszta Markdownként, Felhasználó/ChatGPT blokkokra bontva olvasható.

---

## Cycle 04 — Projektek és projekt-specifikus chatek mentése ✅ (kész)

**Viselkedés:** A script lekéri a ChatGPT Team projektek listáját és a hozzájuk tartozó csevegéseket. Minden projektnek saját alkönyvtárat hoz létre a `projects/<projekt-név>/` mappában, és oda menti a hozzá tartozó chateket. A projektekhez tartozó chateket nem menti a globális `chats/` mappába (deduplikáció).

**Érintett komponensek:**
- `src/api-client.js` (projektek API hívásai)
- `src/file-manager.js` (projektek mappa-hierarchiájának kezelése)
- `src/backup.js` (projektek lekérésének integrálása és deduplikáció)

**Előfeltétel:** Cycle 03

**Mock stratégia:** Mock API a projektek listájához és a projekt chatekhez.

**Teszt kritérium:** A `projects/` mappában létrejönnek a megfelelő projekt alkönyvtárak a saját csevegéseikkel. Ezek a csevegések a YAML frontmatterükben tartalmazzák a `project` mezőt, és nem szerepelnek a `chats/` mappában.

---

## Cycle 05 — Csatolmányok letöltése és beágyazása ✅ (kész)

**Viselkedés:** A beszélgetések letöltése során a script felismeri az üzenetekhez tartozó csatolmányokat (képeket és egyéb fájlokat). Letölti őket a megfelelő `attachments/` mappába (személyes chateknél `chats/attachments/`, projekt chateknél `projects/<projekt-név>/attachments/`), és a Markdown fájlokban relatív linkekkel hivatkozik rájuk.

**Érintett komponensek:**
- `src/attachment-manager.js` (csatolmányok letöltése és elnevezése)
- `src/markdown-converter.js` (relatív hivatkozások beillesztése a Markdownba)

**Előfeltétel:** Cycle 04

**Mock stratégia:** Olyan mock API válaszok, amelyek csatolmányokat tartalmaznak, valamint egy mock fájlletöltő végpont.

**Teszt kritérium:** A csatolmányt tartalmazó csevegés mentése után az attachment fájl fizikailag is letöltődik a megfelelő mappába, és a legenerált Markdown fájlban a kép/dokumentum relatív linkkel (pl. `![kép](attachments/001-kep.png)`) szerepel.

---

## Cycle 06 — Inkrementális mentés és rate limiting

**Viselkedés:** A script a ChatGPT-ben lévő utolsó módosítás dátumát összehasonlítja a már létező helyi Markdown fájlok fejlécében lévő dátummal. Csak az új vagy módosult csevegéseket tölti le, a többit átugorja. Az API hívások közé késleltetéseket iktat be a rate limiting elkerülésére, és kezeli az átmeneti hálózati hibákat automatikus újrapróbálkozással.

**Érintett komponensek:**
- `src/backup.js` (inkrementális logika vezérlése)
- `src/api-client.js` (throttle és retry mechanizmus)

**Előfeltétel:** Cycle 05

**Mock stratégia:** Időzítések és hálózati hibák szimulálása a mock API szerverben.

**Teszt kritérium:** 
- Ha nincs változás az API oldalon, a script nem tölt le semmit a meglévő fájlok közül (ezt a konzol logok is megerősítik).
- Ha egy csevegés frissült, a helyi fájl felülíródik a legújabb verzióval.
- Az API hívások között garantáltan eltelik a konfigurált minimális várakozási idő.
