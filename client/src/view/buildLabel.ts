// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'A ship has parts now: a ball at the waterline makes a leak, a ball into the gun deck breaks a gun of that side, the bow costs the fore sail. Broken guns are silent until the crew mends them, one after another; the last gun of a side never breaks. Your ship from above beside the compass shows it all: press a part to mend it first. Bots turn their better side to you.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
