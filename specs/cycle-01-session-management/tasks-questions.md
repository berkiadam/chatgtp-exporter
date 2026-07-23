# Nyitott kérdések (Tasks)

- **K01**: Mivel az E2E tesztelési stratégia módosult (in-process hívások, `vi.mock('playwright')`), ezek inkább integrációs/unit tesztek lettek. Maradjanak a `test/e2e/` mappában, vagy mozgassuk át őket `test/integration/` (vagy `test/unit/`) alá?
- **K02**: Szükség van-e a `test/e2e/cycle-01-auth-session.sh` bash scriptre a vitest futtatásához, vagy elég közvetlenül az `npm run test` / `npx vitest` parancsot hívni?
