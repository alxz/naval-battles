// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'the new boarding screen: two ships seen from above with their crews at the rail and in the mast tops, one choice a wave (RUSH, VOLLEY or HOLD), READY with 15 seconds to think, places for the men, an offer of gold with a choice of the sum, buttons at the edges and a closer look with two fingers on a phone';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
