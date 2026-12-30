// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'Career: ships at peace no longer stop repairs at sea, an enemy does within 350 m, and the screen says why. Your companion lies to beside you and mends, and a port gives her a full crew. New order MEND (key comma). CLOSE at 50, 100 or 300 m: X, or hold the button on a phone.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
