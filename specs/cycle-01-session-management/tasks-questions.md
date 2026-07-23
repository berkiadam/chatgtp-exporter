# Nyitott kérdések (Tasks)

- [x] **K01**: Mivel az E2E tesztelési stratégia módosult (in-process hívások, `vi.mock('playwright')`), ezek inkább integrációs/unit tesztek lettek. Maradjanak a `test/e2e/` mappában, vagy mozgassuk át őket `test/integration/` (vagy `test/unit/`) alá? → Maradjanak a `test/e2e/` mappában a konvenciók szerinti E2E logikai elhelyezés miatt.
- [x] **K02**: Szükség van-e a `test/e2e/cycle-01-auth-session.sh` bash scriptre a vitest futtatásához, vagy elég közvetlenül az `npm run test` / `npx vitest` parancsot hívni? → Igen, szükséges a cycle-NN E2E indító script konvenció megtartása érdekében.
