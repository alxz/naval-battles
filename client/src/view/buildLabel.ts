// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'VB-2d: guns at a village. The ship may fire first (the gate breaks, but all wake), one field gun goes with a group (a round to set up, then the gate, then grape; a RUSH keeps it silent), a gun of the village may aim at the gate. Boarders with 1.6 times the men are never thrown back';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
