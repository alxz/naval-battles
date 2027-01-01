// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'The card of an attack on your village has an X: your orders stay, and terms with no answer are now ACCEPTED, so the men live. The plunder window has an X too: she goes to port as a prize. Solo: a goal is never the same errand as a paid job, an old goal does not come back after a reload, and EARN GOLD says it counts from now on.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
