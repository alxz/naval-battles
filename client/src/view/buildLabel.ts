// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'MOB-5: friends from the internet through a tunnel: an invite code, a secret key behind every name, no admin page for guests. Every player has a snapshot line of his own: ten times less traffic through a tunnel, and a narrow line no longer falls seconds behind. Three signs for captains of one side: HIT HER, HELP, FOLLOW ME';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
