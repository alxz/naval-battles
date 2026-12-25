// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'the village battle looks as in the accepted sketch (houses, church, palisade, gate, carts, mill, woods) and is acted out: men run up, fire, throw grenades, smoke and fire pots, fall, break through to the square; styles have signs and big letters';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
