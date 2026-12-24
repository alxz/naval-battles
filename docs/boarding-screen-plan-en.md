# The new boarding screen (BS-1)

English digest of `boarding-screen-plan-ru.md` (kept in the Project, the full text with the history of the decisions). Pictures: the canvas "Новый экран абордажа" (private): https://claude.ai/artifact/7kCXH5SLyCrVPwtTXNVYZx

## Steps
| Step | What | State |
|---|---|---|
| BS-1a Rules | the cry, posts, shooters with places and an aim, officers, pikes, wounded, axes by default, the attacker's own sum | done 24 Dec, `dev-log-bs-1a.md` |
| BS-1b Screen | wide decks, posts, styles, READY, DETAILS, phone, zoom; new files | done 24 Dec, `dev-log-bs-1b.md` |
| BS-1c Beauty | the animation of a wave, uniforms, smoke, fire, sharks, sounds | done 24 Dec, `dev-log-bs-1c.md` |
| BS-1d LAN | `nextA` / `nextD` hidden from the pages, tested against a bot | done 24 Dec, `dev-log-bs-1d.md` |
| Later | the cry duel of two living captains; needs captains on opposite sides | waits |

## The screen (BS-1b)
- Three big cards RUSH / VOLLEY / HOLD, each says whom it beats. Pick one: READY? counts 15 s; READY starts the wave at once, the end of the count starts it too. A change of style or men restarts the count. Solo: no count before a pick.
- The cry of their captain stands by him.
- Where the men go (optional, kept until the next press). Defence: PIKES + NETS / CUT ROPES / MASTS. Attack: BOARD / GUARD ROPES / MASTS. A second press on MASTS changes the aim: cutters or boarders / officer. The bosun places the men by himself until you press.
- One spirit bar a side with a mark at 25%. Small buttons: AUTO, GOLD, STRIKE or LEAVE, DETAILS (sliders and items).
- The scene: the ships face each other in pseudo-3D from `tools/render_ship.py`, no sails, decks 1.4 times wider, guns 0.6 of their size. Hooks fly, the ships close, the boarders jump; the clash with line 1, then line 2. The result stands by the ships, no card.
- Phone: six buttons: MEN, three styles, READY, MENU (in the corner of the scene). MENU opens at the edges: AUTO / STRIKE / LOG and GOLD / DETAILS / SOUND, 72% opaque. Pinch zoom up to 3x, one finger moves, a double tap returns.
- PC keys: 1 / 2 / 3 styles, Q / W / E posts, Enter or Space READY, 4 AUTO.
- Ransom: shares 50 / 75 / 100% with the sum; his own sum: PAY or FIGHT ON.
- The end: SHIP TAKEN or SHIP LOST with killed and wounded apart and a line that says why.
- Icons as in `view/boardingIcons.ts` plus six new ones; modes icon and word / icons / words.

## The look (BS-1c)
- Officers: a feather and a badge, white wig, gold epaulettes (no wig for pirates, Spaniards and Dutchmen). Spaniards in armour, English red, French blue and white, pirates in striped shirts and black jackets, Dutchmen like civilians. Your side or theirs: the colour of the rail.
- Shooters stand high in the tops. The dead fall into the sea, the wounded lie near the middle of the deck with a big bandage; behind the foot of the mast they are drawn behind it.
- Smoke drifts with the wind; a small fire where a grenade fell, until the end of the wave; one shark a side at most, only after men fell into the sea.
- Sounds: a short horn (its own tune for each style), then the words of the cry; the wounded: a short cry in four voices, at most three a wave; at most 6-8 sounds at once. In the game the words are spoken by Flite (a free licence), see `dev-log-bs-1c.md`.

## LAN duel (waits)
All LAN people are one team today, so two captains cannot board each other. When they can:

Each captain picks his cry (10 s), both are shown, then the style in secret (20 s). Both READY: the wave at once. Late: silence and AUTO. An answer to a ransom: 15 s, silence is a refusal.
