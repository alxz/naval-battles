// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'the gun rings and the shot frames show only while guns load, you aim or a foe is near, and fade 4 s later; the computer has the rings too, the key stands above each shot frame, the number is inside it, round shot shows the infinity sign (GH-1); the helmsman and the bots look where both ships WILL be and keep clear of each other (NAV-1); a new portrait of the captain and a new shipyard, painted by code; points are spent in a port or a village of yours, the star stands in the column; the hint of the key G goes over a message; letters of three sizes, the wheel and two fingers in the windows';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
