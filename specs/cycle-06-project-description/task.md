# Ciklus 06 — Projekt leírások mentése (task.md)

## Megvalósítási lépések

### 1. Fájlkezelő kiterjesztése
- [x] Implementáld a `saveProjectDescription` függvényt a [`src/file-manager.ts`](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/src/file-manager.ts) fájlban, és exportáld azt.
  - DoD: A függvény megkapja a `backupDir`, `projectFolder` és `content` paramétereket, létrehozza a projekt mappáját (ha az nem létezik), majd kiírja a `content` tartalmát a `000-project-description.md` fájlba utf8 kódolással.

### 2. Exportálási logika módosítása
- [x] Módosítsd az `exportProjects` függvényt a [`src/backup.ts`](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/src/backup.ts) fájlban:
  - [x] Kérd le az `instructions` mezőt a `fetchProjectsPage` által visszaadott listában szereplő projektekből (a `gizmo` objektumból), és tárold el a `projects` tömbben.
  - [x] A projektmentés kezdetekor ellenőrizd, hogy a projekt rendelkezik-e leírással (`project.instructions && project.instructions.trim()`).
  - [x] Ha igen, hívd meg a `saveProjectDescription` függvényt a leírás elmentésére a projekt gyökerében.
- [x] Támogasd a tesztelési célú limitált futtatást:
  - [x] A [`src/backup.ts`](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/src/backup.ts) fájlban, ha a `process.env.EXPORT_TEST_LIMIT === 'true'` környezeti változó be van állítva:
    - [x] Csak a `RangeRoverL320` projektet dolgozd fel (szűrd le a projektek listáját erre az egyre).
    - [x] Ezen a projekten belül csak a "Projekt indító dokumentumok" címet tartalmazó csevegést mentsd le (vagy ha az nem található, az elsőt).
  - [x] A [`src/index.ts`](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/src/index.ts) fájlban, ha a `process.env.EXPORT_TEST_LIMIT === 'true'`, ugrold át a személyes csevegések (`exportPersonalChats`) mentését.

### 3. Tesztelés (Integrációs és valós tesztek)
- [x] Módosítsd a teszteket a [`test/integration/backup.test.ts`](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/test/integration/backup.test.ts) fájlban:
  - [x] Szimulálj egy olyan projektet a mock API válaszban, amely rendelkezik `instructions` értékkel (pl. "BMW-320", `instructions: "Ide jönnek a projekt beállítások "`).
  - [x] Szimulálj egy másikat, amelynek az `instructions` értéke üres vagy hiányzik.
  - [x] Ellenőrizd a tesztek futtatásával (`npm test`), hogy a leírást tartalmazó projekthez létrejött-e a `000-project-description.md` a megfelelő tartalommal, és a másikhoz nem.
- [x] Futtass le egy preparált valós exportálást az `EXPORT_TEST_LIMIT=true npm start` paranccsal:
  - [x] Ellenőrizd, hogy a program sikeresen lefut és leáll a RangeRoverL320 projekt és az első chat mentése után.
  - [x] Validáld, hogy a `chatGTP-backup/projects/rangeroverl320/000-project-description.md` fájl létrejött és a tartalma megegyezik a RangeRoverL320 projekt beállított leírásával.
  - [x] Validáld, hogy a `chatGTP-backup/projects/rangeroverl320/` könyvtárban a "Projekt indító dokumentumok" chat lementésre került, és a benne lévő kép/csatolmány sikeresen letöltődött az `attachments/` mappába.

### 4. Dokumentáció frissítése
- [x] Egészítsd ki a [`README.md`](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/README.md) fájlt a projekt leírások kimentésének leírásával.
