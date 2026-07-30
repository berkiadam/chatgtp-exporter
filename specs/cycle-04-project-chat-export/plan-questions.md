# Cycle 04: Projektek és projekt-specifikus chatek mentése — Plan kérdések

- [x] K01 — E2E lefedettség megközelítése. A projekt meglévő tesztelési infrastruktúrája nem használ konténereket (Docker/Podman); a Playwright E2E tesztek a böngésző hálózati szintjén interceptelik és mockolják a ChatGPT belső API-jait (lásd: [personal-chat-export.test.ts](file:///home/adam/repositories/Other/berkiadam-github/chatgtp-exporter/test/e2e/personal-chat-export.test.ts)).
  A "Szigorú konténerizációs szabállyal" szemben javasoljuk:
  1. A meglévő hibrid/interceptált Playwright tesztelési mintát használjuk tovább a Cycle 04-ben is, hogy megőrizzük a tesztkörnyezet konzisztenciáját és elkerüljük a Docker bevezetését egy tisztán CLI eszköznél. (Ajánlott)
  2. Alakítsuk át a teljes tesztelési infrastruktúrát Docker-alapúvá egy mock API server konténer futtatásával.
  → Döntés: 1. opció, a meglévő Playwright interceptoros mintát használjuk Docker nélkül.
- [x] K02 — Projekt mappa nevének sanitizációja. Alkalmazzuk-e a projektek nevéből képzett mappanevekre ugyanazt a normalizálási és ékezetmentesítési logikát, mint a csevegések fájlneveire (kisbetűssé alakítás, ékezetek eltávolítása, nem-kebab karakterek törlése)?
  → Döntés: 1. opció, ugyanazt a normalizálást és sanitizációt alkalmazzuk a projekt mappák nevére is.
