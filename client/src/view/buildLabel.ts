// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'A quiet screen: the buttons of a fight come at 250 m, on a computer too. On a calm sea one frame of shot and a small plate of your companion: name and what she does; the rest when she is hurt, fights or falls behind. Large letters on a phone. The ship card stays live while the crew mends at sea, with the time that is left.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
