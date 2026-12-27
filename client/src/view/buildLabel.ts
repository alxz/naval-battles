// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'VB-2f: spies and people. Your spy stays in the village and whispers their style before each round: right two times out of three, unless the captain on the walls has bought him. Men of straw make a weak road look strong. A tavern sells an informer in a village. The people of a taken or starving village may rise against the guard. LAN and bots';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
