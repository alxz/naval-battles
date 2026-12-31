// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'TWO SETS OF RULES: before a new Solo battle or career choose CABIN BOY or CAPTAIN. A cabin boy pays for nothing in a port: entry, repair, powder, men. No wages, no food; a dropped job and a lost ship cost no gold. A captain plays as before. In a game that runs you can go over to the cabin boy once (pause window, RULES), never back.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
