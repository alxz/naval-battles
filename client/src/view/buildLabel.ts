// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'VB-2c: night, ambush and fire at a village. Lights or none, a bonfire on one road, half a post in the bushes (HOLD is the answer), a burning cane field and its smoke by the wind. Works in LAN; bots, bosun and elder use it';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
