// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'three special jobs on the port boards: run a blockade past two warships, take a captain alive, save a village from a raider (at sea or from the walls, with men of your ship); also in Solo and LAN';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
