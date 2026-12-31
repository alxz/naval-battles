// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'WAGES AND FOOD, career only: at every dawn each man of your ships wants 1 gold and a meal. A port fills the store up to 3, 5 or 10 days (port card, REPAIR), your own village does it free. No gold: the crew is angry, then some leave in a port. No food: men are lost and the guns load slower. You choose how full a crew a port signs on. The first dawn is free.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
