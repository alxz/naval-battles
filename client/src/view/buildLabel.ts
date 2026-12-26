// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'FIX-1: a captain in a taken caravel or fluyt no longer breaks the step once a second (jerks, lost sounds and messages); the prize window says in red when the ship you took will sink by her leak or fire';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
