// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'L10N-5 29 Dec: Russian and French now cover boarding, village, siege, dice, incidents on board, legends, the port gazette and the LAN lobby; each LAN captain sees his own language; the battle log, arena and tuning panel stay English';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
