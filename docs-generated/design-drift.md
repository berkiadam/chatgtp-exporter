**Gazdája:** doc-sync (08) | **Lefedve:** cycle-04-ig | **Utolsó frissítés:** cycle-04 (2026-07-28)


# Design Drift — ChatGPT Exporter

> Ez a dokumentum az LLD/HLD szándék és az aktuálisan megvalósult rendszer közötti **dokumentált eltéréseket** tartalmazza.  
> Forrás-hierarchia: [LLD.md](../LLD.md) (3. szint — szándék/kontextus)

---

## Aktív eltérések

### DRIFT-01 — TypeScript használata (tervezett JS-sel szemben)

| Mező | Érték |
|---|---|
| **Ciklus** | cycle-01 |
| **LLD/Roadmap szándék** | A Roadmap és az LLD Node.js + Playwright megközelítést ír le, az érintett komponenseket `.js` kiterjesztéssel nevezi meg (`src/auth.js`, `index.js`) |
| **As-built megvalósítás** | Az implementáció TypeScript-et használ (`.ts` kiterjesztésű fájlok, `tsconfig.json`, `tsx` runtime, `typescript` devDependency) |
| **Indoklás** | A conventions.md tech stack szekciója TypeScript-et ír, ez a mérvadó; az LLD/Roadmap fájlnév-hivatkozásai (`.js`) pontatlanak |
| **Státusz** | Aktív — a következő ciklusok is TypeScript-et használnak |

### DRIFT-02 — Komponens fájlnevek (.ts vs .js)

| Mező | Érték |
|---|---|
| **Ciklus** | cycle-01 |
| **LLD/Roadmap szándék** | `src/auth.js`, `index.js` fájlneveket említ |
| **As-built megvalósítás** | `src/auth.ts`, `src/index.ts` |
| **Indoklás** | DRIFT-01 következménye; TypeScript konvenciónak megfelelő |
| **Státusz** | Aktív — a konvencióhoz igazodott megnevezés |

### DRIFT-03 — Kísérleti teszt szkript a `temp/` mappában

| Mező | Érték |
|---|---|
| **Ciklus** | cycle-02 |
| **LLD/Roadmap szándék** | Csak tesztek (`test/`) és forráskód (`src/`) vannak definiálva az alapstruktúrában |
| **As-built megvalósítás** | Kísérleti és manuális tesztszkriptek a `temp/` mappában (pl. `temp/test-fetch.ts`) kaptak helyet |
| **Indoklás** | Fejlesztési kényelem és elkülönítés az éles kódtól/tesztektől a cikluson belül |
| **Státusz** | Aktív — amíg ezek a skriptek kivezetésre vagy refaktorálásra nem kerülnek |

---

## Lezárt eltérések

_(Jelenleg nincsenek lezárt eltérések.)_
