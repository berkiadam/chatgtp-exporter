# Cycle 01: Munkamenet-kezelés és interaktív bejelentkezés — Spec kérdések

- [x] K01 — Hogyan detektálja a script a sikeres bejelentkezést az interaktív módban? → A (A script automatikusan figyeli a URL változását, és sikeresnek tekinti a bejelentkezést, ha a böngésző URL-je a ChatGPT főoldalára mutat: https://chatgpt.com/)
- [x] K02 — Mi történjen, ha a `config.json` fájl hibás (pl. érvénytelen JSON struktúra)? → A (A script írjon ki hibát a konzolra és álljon le hibakóddal - exit code 1)
- [x] K03 — Mit tegyen a script, ha az interaktív bejelentkezés során egy bizonyos ideig nem történik meg a sikeres belépés (timeout)? → A (Zárja be a böngészőt és lépjen ki hibával 5 perc után)
