// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'A companion keeps up: against the wind she now takes the course that really brings her nearer, and so does your own helmsman; he waits longer for one far behind and is not afraid of warships at peace. CLOSE remembers its distance. On a calm sea the shot in the guns is a small sign beside each battery. The flag of GOALS is your own.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
