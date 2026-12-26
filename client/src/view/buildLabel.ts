// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'VB-2b: the land round the 27 villages: open roads, bushes that hide men, a forest path for a small party that strikes in the back, cliffs, a lake; riches and more gold';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
