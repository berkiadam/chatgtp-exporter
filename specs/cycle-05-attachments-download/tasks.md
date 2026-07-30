# Cycle 05: Csatolmányok letöltése és beágyazása — Tasks

**Státusz:** Implementálásra kész [analyze-loop]

## Prerequisite dokumentumok

_Az implementáló agent ezeket olvassa be a végrehajtás előtt._

- [plan.md](./plan.md)

> `[RED]` = teszt írása (bukni fog) · `[GREEN]` = implementáció (teszt zöldítése) · `[CHECK]` = ellenőrzés futtatása

## 1. Markdown konverter bővítése

- [ ] T001 [RED]   Frissítsd a Markdown Converter tesztjeit az új `convertToMarkdown` interfészhez — `../../test/unit/markdown-converter.test.ts` — plan.md § `src/markdown-converter.ts`
- [ ] T002 [GREEN] Módosítsd a `convertToMarkdown` függvényt az új paraméterekkel és visszatérési értékkel — `../../src/markdown-converter.ts` — plan.md § `src/markdown-converter.ts`
- [ ] T003 [CHECK] Futtasd: `npx vitest run test/unit/markdown-converter.test.ts`

## 2. Fájlkezelő bővítése

- [ ] T004 [RED]   Írj unit tesztet a csatolmány-sanitizálásra, létezésellenőrzésre és mentési segédfüggvényekre — `../../test/unit/file-manager.test.ts`
- [ ] T005 [GREEN] Implementáld a `saveAttachmentBinary`, `checkFileExists`, `getAttachmentPath` és `sanitizeAttachmentFilename` függvényeket — `../../src/file-manager.ts`
- [ ] T006 [CHECK] Futtasd: `npx vitest run test/unit/file-manager.test.ts`

## 3. API kliens bővítése

- [ ] T007 [RED]   Írj teszteket a csatolmány URL-lekérésére és base64 letöltésére — `../../test/integration/api-client.test.ts`
- [ ] T008 [GREEN] Implementáld a `fetchAttachmentDownloadUrl` és `downloadAttachmentAsBase64` függvényeket — `../../src/api-client.ts`
- [ ] T009 [CHECK] Futtasd: `npx vitest run test/integration/api-client.test.ts`

## 4. Backup orchestrator letöltési sorral és rate-limittel

- [ ] T010 [RED]   Írj integrációs teszteket a backup orchestrator csatolmány-letöltési, retry és rate-limiting viselkedésére — `../../test/integration/backup.test.ts`
- [ ] T011 [GREEN] Módosítsd az `exportProjects` és `exportPersonalChats` metódusokat a letöltési sor, retry, és rate-limit logika kezelésére — `../../src/backup.ts`
- [ ] T012 [CHECK] Futtasd: `npx vitest run test/integration/backup.test.ts`

## 5. E2E és valós session tesztek

> A valós session E2E teszt futtatásához egy érvényes `auth_state.json` állománynak kell szerepelnie a projekt gyökérkönyvtárában.

- [ ] T013 [RED]   Hozd létre a szimulált E2E tesztet a csatolmányos chatek exportálására és cache/skip működésére — `../../test/e2e/attachments-export.test.ts`
- [ ] T014 [GREEN] Futtasd a szimulált E2E tesztet és hibakeresést, amíg le nem fut sikeresen — `../../test/e2e/attachments-export.test.ts`
- [ ] T015         Hozd létre és tedd futtathatóvá a szimulált E2E tesztet futtató shell scriptet — `../../test/e2e/cycle-05-attachments-export.sh`
- [ ] T016 [RED]   Hozd létre a valós munkamenetet ellenőrző E2E tesztet — `../../test/e2e/real-session.test.ts`
- [ ] T017 [GREEN] Futtasd és hibakeresd a valós munkamenetet ellenőrző E2E tesztet — `../../test/e2e/real-session.test.ts`
- [ ] T018         Hozd létre és tedd futtathatóvá a valós munkamenetet futtató shell scriptet — `../../test/e2e/cycle-05-real-session.sh`
- [ ] T019 [CHECK] Futtasd a szimulált E2E tesztet a shell scripttel: `test/e2e/cycle-05-attachments-export.sh`
- [ ] T020 [CHECK] Futtasd a valós session E2E tesztet a shell scripttel: `test/e2e/cycle-05-real-session.sh`
- [ ] T021 [CHECK] Futtasd a teljes típusellenőrzést: `npm run typecheck`

## Regressziós tesztek felülvizsgálata

- [ ] TREG1 Ellenőrizd / frissítsd: `../../test/e2e/personal-chat-export.test.ts` — érintett, mert a markdown-converter visszatérési értéke és a backup flow megváltozott
- [ ] TREG2 Ellenőrizd / frissítsd: `../../test/e2e/project-chat-export.test.ts` — érintett, mert a markdown-converter visszatérési értéke és a backup flow megváltozott
