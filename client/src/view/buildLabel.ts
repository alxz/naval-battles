// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'LAN: the page of a captain gets only what his lookout sees; far ships, true flags and the dice stay at the host. The host counts the settling of the guns. About three times less data on the line. The battle log tells what you saw; the whole story of the sea is at /logs/sea of the host.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
