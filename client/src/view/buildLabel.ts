// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'a quick storm for a village: the bosun splits the men, answers the shouts and gives the orders; stop him or call him at any moment; the plan is still there for those who like to think';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
