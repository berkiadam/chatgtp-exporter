# Cycle 04: Projektek és projekt-specifikus chatek mentése — Code review

## Összefoglaló

A teljes diff átnézve (`src/api-client.ts`, `src/backup.ts`, `src/file-manager.ts`, `src/index.ts`, `src/markdown-converter.ts` + kapcsolódó tesztek). A projekt-export alapfunkciója (rotáció, mappázás, YAML `project` mező, deduplikáció) helyesen van implementálva és tesztelve, de több pont **eltér a `spec.md`-ben rögzített viselkedéstől** (API query paraméterek, throttling érték, hibakezelés a projektlistázásnál, progress indicator kezdőértéke), ezért a merge jelenleg blokkolt. Suggestion szintű DRY/kódminőségi észrevételek is vannak.

## Kritikus javítandók (Must Fix)

- [ ] src/api-client.ts:107 — A `fetchProjectsPage` a spec.md 34. sora és a plan.md 22. sora szerint `owned_only=true&...&limit=100` paraméterekkel kell hívja a `/backend-api/gizmos/snorlax/sidebar` végpontot, a kód viszont `owned_only=false&conversations_per_gizmo=0&limit=50`-t használ. A `owned_only=false` megváltoztatja a lekérdezett projektek körét (nem csak a saját projekteket), ez spec-eltérés.
- [ ] src/api-client.ts:135 — A `fetchProjectConversationsPage` a spec.md 40. sora és a plan.md 25. sora szerint `owned_only=true&limit=100`-at ír elő, a kód `limit=50&owned_only=false`-t használ. Ugyanaz a spec-eltérés mint fent.
- [x] src/backup.ts:13-19,147,157,192,304 — A spec.md 48. sora ("Throttling") és a plan.md 44. sora fix `1000ms` késleltetést ír elő, a kód 20-35s véletlen késleltetést + retry/backoff-ot használ. **Elfogadva (felhasználói döntés, 2026-07-28):** a git history (4 külön commit) igazolja, hogy ez szándékos, valóságban tesztelt 429-elhárítás; a felhasználó a cycle-04 lezárása mellett döntött a spec.md szövegének utólagos frissítése nélkül — a spec/kód eltérés dokumentált, ismert eltérésként megmarad.
- [ ] src/backup.ts:78-91 — A spec.md 77. sora szerint a projektek/projekt-csevegések lekérdezési hibája esetén (nem 401/403) a scriptnek naplóznia kell a hibát és **le kell állnia (exit 1)**, mivel a hiányos listázás sértené a deduplikáció teljességét. A kód ehelyett `fetchProjectsPage` nem-auth hibája esetén csak egy `console.warn`-t ír ki, és üres `Set`-tel visszatér, így a futás továbbmegy a személyes chatek exportálásához — ez a hibakezelés eltér a specifikációtól.
- [ ] src/backup.ts:189-199 — A spec.md 67-69. sora szerint egy projekt mentésének megkezdésekor a progress indicator `saving project: <projekt-neve> 0/<összes>`-tal kezdődik, majd a számláló nő. A kód a ciklus első iterációjában rögtön `1/total`-t ír ki (a kezdő `0/total` sor sosem jelenik meg), és ha a projektnek 0 csevegése van, egyáltalán nem íródik ki státuszsor a projekthez — eltér a specifikációtól.

## Javasolt fejlesztések (Suggestions)

- src/backup.ts:105-108 és src/file-manager.ts:565-568 — A fájlnév/mappanév normalizáló logika (`sanitizeFilename(...).toLowerCase().normalize('NFD').replace(...)`) duplikáltan szerepel a `backup.ts`-ben (projekt mappa név) és a `file-manager.ts`-ben (chat fájlnév). Érdemes egy közös segédfüggvénybe kiszervezni (pl. `markdown-converter.ts`-be vagy egy külön util modulba), hogy elkerüljük a DRY-sértést.
- src/backup.ts:162-175 — A `fetchProjectConversationsPage` hívás körüli try/catch mindkét ágon (401/403 és egyéb) `throw err;`-t hajt végre, így az `if` blokk funkcionálisan felesleges — tisztább lenne egyszerűen kivenni a feltételt, vagy explicit logolást hozzáadni a nem-auth ághoz (a spec 77. sora szerint a hibát naplózni kellene exit előtt, jelenleg csak a `main()` külső catch-e logolja).
- src/api-client.ts:38-46 (`getSession` WeakMap cache) — Hasznos optimalizáció, de nem szerepelt a `plan.md` tervezett módosításai között (a plan csak új `fetchProjectsPage`/`fetchProjectConversationsPage` függvényeket írt elő, a meglévő `fetchConversation`/`fetchConversationsPage` refaktorálását nem). Funkcionálisan helyes és jól tesztelt, de érdemes lett volna a plan-t frissíteni, vagy külön ciklusban/side-note-ban dokumentálni a scope-bővítést.
- test/e2e/project-chat-export.test.ts:883-884 — A teszt csak azt ellenőrzi, hogy a stdout tartalmazza a `'saving project: Projekt-A'` szöveget, de nem ellenőrzi a spec által előírt `0/N` kezdőértéket vagy a számláló inkrementálását (`1/N`, `2/N`, ...). Érdemes a progress indicator pontos formátumát is lefedni, hogy a fenti Must Fix javítása után regresszió-védett legyen.

# Review History
- **Run 1 (2026-07-28 00:00) - FAIL**
  - **Failed Item:** src/api-client.ts:107 owned_only/limit spec eltérés
  - **Consecutive Failures for this item:** 1
  - **Details:** 5 Must Fix a code-review.md-ben: API paraméterek, throttling, hibakezelés, progress indicator
  - **Failed Item:** src/api-client.ts:135 owned_only/limit spec eltérés
  - **Consecutive Failures for this item:** 1
  - **Details:** 5 Must Fix a code-review.md-ben: API paraméterek, throttling, hibakezelés, progress indicator
  - **Failed Item:** src/backup.ts throttling 1000ms vs 20-35s spec eltérés
  - **Consecutive Failures for this item:** 1
  - **Details:** 5 Must Fix a code-review.md-ben: API paraméterek, throttling, hibakezelés, progress indicator
  - **Failed Item:** src/backup.ts:78-91 projektlistázási hiba kezelése (exit 1)
  - **Consecutive Failures for this item:** 1
  - **Details:** 5 Must Fix a code-review.md-ben: API paraméterek, throttling, hibakezelés, progress indicator
  - **Failed Item:** src/backup.ts:189-199 progress indicator 0/N kezdőérték
  - **Consecutive Failures for this item:** 1
  - **Details:** 5 Must Fix a code-review.md-ben: API paraméterek, throttling, hibakezelés, progress indicator
- **Run 2 (2026-07-28 00:10) - FAIL**
  - **Failed Item:** src/backup.ts throttling 1000ms vs 20-35s spec eltérés
  - **Consecutive Failures for this item:** 2
  - **Details:** ESZKALÁCIÓ: review-fixer jelezte, hogy a 20-35s throttling + retry/backoff szándékos, valóságban tesztelt 429-elhárítás (4 külön commit a git history-ban) — a spec.md 48. sorát kell frissíteni, nem a kódot visszaállítani. Eszkalálva 03/02-re, a hurok nem folytatódik. A másik 4 Must Fix (RV001,RV002,RV004,RV005) javítva, re-validate zöld (33/33 teszt, typecheck clean).
- **Run 3 (2026-07-28 00:20) - PASS**
  - A felhasználó a fennmaradó RV003 findinget (spec/kód eltérés a throttling értékben) elfogadta anélkül, hogy a spec.md/plan.md szövegét frissítené — döntés: a ciklus lezárása a jelenlegi, tesztelt kóddal, a dokumentált eltérés megjegyzésével. A `spec.md` státusza visszaállítva `Kész`-re.
