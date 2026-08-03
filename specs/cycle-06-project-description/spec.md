# Ciklus 06 — Projekt leírások mentése (spec.md)

## Célkitűzés
A ChatGPT Team projektek kimentésekor (exportálásakor) a projekthez tartozó leírást (amely a ChatGPT projekt beállításai oldalon az "Instrukciók" / "Instructions" mezőben található) is elmentsük a projekt könyvtárának gyökerében egy `000-project-description.md` nevű fájlban. Például: `chatGTP-backup/projects/bmw-320/000-project-description.md`. 
Ha a projektnek nincs leírása, akkor ezt a fájlt nem kell létrehozni.

## Működési logika
1. A ChatGPT-ből a projekteket a `/backend-api/gizmos/snorlax/sidebar` API végponton keresztül kérjük le.
2. A belső API válaszában szereplő minden projekt elemhez a `gizmo.instructions` (vagy `gizmo.gizmo.instructions` / `resource.gizmo.instructions`) mező tartalmazza a projekt beállításokban megadott leírást.
3. A projektek feldolgozása során kinyerjük ezt a leírást a projekt objektumból.
4. Ha a leírás nem üres (létezik és nem csak whitespace karakterekből áll):
   - Biztosítjuk, hogy a projekt célkönyvtára létrejöjjön.
   - Elmentjük a leírás tartalmát a `000-project-description.md` fájlba.
5. Ha a leírás üres vagy nincs megadva, nem hozunk létre `000-project-description.md` fájlt.

## Konfigurációs paraméterek, változók és sémák
- Fájlnév: `000-project-description.md`
- Fájl helye: `{backupDir}/projects/{projectFolder}/000-project-description.md`

## Megközelítés / technikai vázlat

### Érintett fájlok
- `src/file-manager.ts`: Új `saveProjectDescription` függvény definiálása és exportálása, ami kiírja a leírás tartalmát a megadott projekt mappájába.
- `src/backup.ts`: A projektek lekérésének és mentésének kiegészítése. Az `exportProjects` függvényben kinyerjük az `instructions` mezőt, majd a projekt feldolgozásakor meghívjuk a `saveProjectDescription` függvényt.
- `test/backup.test.ts` (vagy a megfelelő integrációs teszt fájl): Új tesztesetek hozzáadása a leírások mentésének ellenőrzésére.

### Kulcs-elemek
- **Új függvény a fájlkezelőben:**
  ```typescript
  export async function saveProjectDescription(
    backupDir: string,
    projectFolder: string,
    content: string
  ): Promise<string>
  ```
- **Adat-kinyerés a mentés során:**
  ```typescript
  const instructions = gizmo?.instructions || '';
  ```
- **Mentési feltétel:**
  ```typescript
  if (project.instructions && project.instructions.trim()) {
    await saveProjectDescription(config.backupDir, project.folder, project.instructions);
  }
  ```

### Végrehajtási sorrend
1. `src/file-manager.ts` kiegészítése és exportálása.
2. `src/backup.ts` módosítása az `instructions` kinyerésével, tárolásával és a mentés meghívásával.
3. Tesztek írása / frissítése a helyes mentés validálására (leírással rendelkező és leírás nélküli esetekre).
4. `README.md` frissítése.

### Fő hibakezelési / határeset-döntés
- Si az `instructions` mező hiányzik vagy üres string, nem hozunk létre fájlt.
- Ha a fájlírás meghiúsul (például I/O vagy jogosultsági hiba miatt), a hibát elkapjuk, logoljuk a konzorla, de nem állítjuk le a teljes mentési folyamatot, hogy a többi projekt exportálása sikeresen befejeződhessen.

## Kötelező Tesztelési Stratégia
- **Integrációs/Unit tesztek:** A meglévő teszt-szvitben (Vitest) mockoljuk az API válaszokat. A mock projekt listában szerepeltetünk egy leírással rendelkező projektet (pl. "BMW-320", `instructions: "Ide jönnek a projekt beállítások "`) és egy leírás nélkülit (pl. `instructions: ""`).
- Ellenőrizzük, hogy:
  1. A BMW-320 projekt mappájában létrejön a `000-project-description.md` fájl a megfelelő tartalommal.
  2. A leírás nélküli projekt mappájában nem jön létre a `000-project-description.md` fájl.
- **Manuális teszt:** Futtatható a mentési script egy meglévő tesztfiókkal, és ellenőrizhető a kimenet a `chatGTP-backup/projects/` alatt.

## Valós (nem-mock) tesztkörnyezet
A tesztelés kizárólag mock / lokális környezetben fut (Vitest), nem igényel külső vagy megosztott erőforrást. A tesztek után a teszt mentési könyvtárat a teszt keretrendszer automatikusan eltakarítja (cleanup).

## README.md frissítésének terve
A fő `README.md` fájlban a projektek exportálását leíró szekciót kiegészítjük azzal, hogy ha a projektnek van megadott leírása, akkor azt a script automatikusan elmenti a projekt gyökerében `000-project-description.md` fájlként.
