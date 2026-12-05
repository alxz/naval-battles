# Dev log M4d-9: auction 2, M4e approved (5 Dec 2026)

Version `M4d 9`, 864 tests.

- **Auction 2 (D100):** after the sale the prize melts away in 2 s, the berth is empty for 1 s, then in Solo the same ship fades in (1.5 s) under its new flag with a second ring flash and the bell; the flag is hidden while the ship is hidden. In the arena the ship melts and stays hidden until it is given back elsewhere (respawn) or 60 s pass. Pure `view/saleFade.ts` (tests), numbers in `view.json` `sale`.
- **M4e approved** (`m4e-plan-*.md`): presets, AUTO, no fight for a struck ship, items free in port, arena code `WORD-DD`; wave style kept for now. Screen: sliders with the number above; the game's sprites half turned away from each other (mock-up `docs/art/mock-boarding.png` drawn from the real sprite sheets).
- Next: M4e-1 (splash with the new title, HOW, arena code).
