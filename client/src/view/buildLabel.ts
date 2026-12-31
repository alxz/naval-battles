// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'THE PLUNDER IS SHARED, career only: from 100 gold of prizes, holds, ransoms and treasure on, in a quiet hour, the crew asks for its part. Like brothers: a half, two days of good cheer. By the custom: a quarter. All mine: an angry crew for a day, and the third time in a row men leave in the next port. You can have it always by the custom, unasked. A cabin boy is not asked.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
