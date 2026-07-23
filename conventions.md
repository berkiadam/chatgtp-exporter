# Projekt konvenciók

## Projekt áttekintés

A projekt célja a ChatGPT (különösen Team előfizetés) beszélgetések és projektek automatizált, strukturált kimentése (exportálása) egy Node.js parancssori script segítségével. Az automatizáció a Playwright hibrid/API-alapú megközelítését használja, amely a bejelentkezett böngésző munkamenetével közvetlenül a ChatGPT belső API-jához (`backend-api`) fordul a chatek letöltéséhez.

## Tech stack

- **Nyelv:** JavaScript (Node.js) / TypeScript
- **Runtime:** Node.js (v18+)
- **Framework:** Playwright (Chromium)
- **Csomagkezelő:** npm
- **Build eszköz:** Nincs (Node.js natív vagy esbuild/ts-node szükség esetén)
- **Konténerizáció:** Nincs

## Projekt referenciák

A fejlesztés és a doc-sync (08) során az alábbi globális tervezési, API és külső referencia-dokumentumok az irányadóak:

- **HLD (High Level Design):** Nincs
- **LLD (Low Level Design):** [LLD.md](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/LLD.md)
- **API Specifikáció / API-leírók:** Nincs (a belső ChatGPT `backend-api` nincs hivatalosan dokumentálva, az LLD.md írja le a megközelítést)
- **Adatbázis Séma:** Nincs
- **Külső / üzleti referencia-doksik:** Nincs

## Projekt struktúra

- `src/` — Alkalmazás forráskódja
- `test/` — Tesztfájlok (unit, integration, e2e)
- `chatGTP-backup/` — Kimentett beszélgetések alapértelmezett mentési helye (config.json szerint módosítható)
- `config.json` — A script globális beállításai
- `auth_state.json` — Playwright által mentett hitelesítési munkamenet (sütik és local storage)

## Fejlesztési módszertan

Spec-driven development. A fejlesztés ciklusokra van bontva. A workflow két egyszeri setup lépésből és egy 8 lépéses per-ciklus loop-ból áll:

**Setup (egyszer):**
- `00` — projekt inicializálás
- `01` — ciklusok kezelése (`specs/roadmap.md`)

**Per-ciklus loop:**
- `02` — spec (`specs/cycle-NN-<cycle-name>/spec.md`)
- `03` — plan (`specs/cycle-NN-<cycle-name>/plan.md`)
- `04` — tasks (`specs/cycle-NN-<cycle-name>/tasks.md`)
- `05` — analyze (kereszt-fázisos konzisztencia ellenőrzés)
- `06` — implement (kód + `tasks.md` frissítése)
- `07` — validate (tesztek futtatása és DoD ellenőrzés)
- `08` — doc-sync (`docs-generated/` frissítése és konzisztencia-kapu)
- `09` — review & merge (review + merge a conventions.md Merge stratégiája szerint)

Minden ciklus mappája: `specs/cycle-NN-<cycle-name>/`

### Flow-választás (alapértelmezett munkamód)

A projektben kétféle flow közül lehet választani **feladatonként**:

- **Teljes flow (02–09):** nagyobb, összetett feladatokhoz — külön `spec.md` / `plan.md` / `tasks.md` + analyze/validate/doc-sync/review minőségi kapuk.
- **Egyszerűsített flow (`prompts/skills/sdd-lightweight-flow.md`):** kis, jól körülhatárolt feladatokhoz (konfiguráció, egyszerűbb script, kisebb javítás) — háromfázisú `spec.md` → `task.md` → implementáció.

**Alapértelmezett flow:** `egyszerűsített`

A default csak a **kiindulópont**, feladatonként felülbírálható. Ha egy adott feladat nem illik a default flow-ba, az ágens jelzi és a másikat javasolja (lásd a `01-add-cycles` és `03-write-plan` flow-méret ellenőrzését, illetve a `sdd-lightweight-flow` túlnövés-jelzését). A flow-váltás döntése mindig a felhasználóé.

## Git és branching konvenciók

- **Fő branch:** `main`
- **Cycle branch:** `feature/cycle-<cycle-name>` — minden fejlesztési ciklus saját branch-en él
- **Branch nyitás:** a spec fázis (02) legelején, a branch tartalmazza a `specs/`, `docs/` és `src/` változásokat egyaránt
- **Merge:** a `## Merge stratégia` szekció szerint, a review & merge fázis (09) sikeres lefutása után
- **Commit granularitás:** taskonként egy commit

## Merge stratégia

A ciklus lezárásakor (09 fázis) ezt használja az ágens.

- **Szolgáltató:** GitHub
- **Repository URL:** git@github.com:berkiadam/chatgtp-exporter.git
- **Authentication:** SSH (git push / git fetch használatával, a gh CLI nem érhető el)
- **PR target branch:** `main`
- **Merge típusa:** squash
- **Branch védelem:** Nincs (egyelőre nincs beállított CI/CD vagy elvárt külső review)
- **Access teszt parancs:** `git ls-remote git@github.com:berkiadam/chatgtp-exporter.git` (Sikeresen tesztelve)

## Teszt struktúra

```
test/
  unit/          — Izolált függvénytesztek (Vitest)
  integration/   — API lekérdezések mockolása (Vitest)
  e2e/           — Teljes mentési folyamat tesztelése headless Playwright-tal és mock API válaszokkal
```

### Tesztelési elvek

- Új üzleti logikához (pl. fájlnév tisztítás, inkrementális dátum-összehasonlítás) unit test kötelező.
- Új API végponthoz vagy service integrációhoz (pl. ChatGPT backend-api hívások) integration test kötelező.
- Teljes kimentési folyamathoz e2e/szimulált teszt futtatandó mock környezetben.
- Minden tesztkör önállóan futtatható és cleanup után állapotmentes.

## Teszt keretrendszer

A tesztelési feladatok és a validáció során az alábbi eszközök használandók:

- **E2E / API Automation:** Playwright (Chromium)
- **Unit / Integration tesztek:** Vitest
- **E2E infrastruktúra:** Nincs Docker Compose igényelve (lokálisan fut a script és mock serverek)
- **Mock eszközök:** Vitest mockoló segédeszközök (vi.mock) és Playwright `route` interceptorok az API hívások szimulálására

## Naming konvenciók

- **Fájlok:** `kebab-case` (pl. `auth-helper.js`)
- **Osztályok:** `PascalCase`
- **Függvények, változók:** `camelCase`
- **Környezeti változók:** `UPPER_SNAKE_CASE`
- **Unit és Integration tesztfájlok:** `<modul>.test.js` vagy `<modul>.test.ts`
- **E2E scriptek:** `cycle-NN-<leírás>.sh`

## Portok és service-ek

CLI alkalmazásról lévén szó, nem fut folyamatos hálózati szolgáltatás vagy szerver.

| Komponens | Port |
|-----------|------|
| -         | -    |

## Környezeti változók

Nincs kötelező `.env` környezeti változó. Minden beállítás és konfiguráció a `config.json` fájlon keresztül történik.

## Kockázatok és ismert korlátok

- **Cloudflare & 2FA:** Az első bejelentkezés manuális (non-headless) közreműködést igényel. Ha a Cloudflare tokenek lejárnak, a scriptnek újra interaktív módba kell lépnie.
- **ChatGPT API változások:** Mivel a script a belső nem-publikus `backend-api`-t használja, az OpenAI bármikor megváltoztathatja az API endpointokat és a JSON struktúrát, ami a script módosítását igényelheti.
- **Rate limiting:** Túl sok gyors egymás utáni API kérés esetén az OpenAI kitilthatja az IP-t vagy fiókot, így a kérések között mesterséges késleltetéseket kell hagyni.
