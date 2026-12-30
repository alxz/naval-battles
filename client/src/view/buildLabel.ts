// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'Every ship carries her own flag on the mast. Before, all pictures had the same black one painted in. You see it when she is near enough to tell; a false flag looks like the true one until you know better; a ship that has struck shows white. Farther off the staff is empty. The ships at the quays wear the flag of the port.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
