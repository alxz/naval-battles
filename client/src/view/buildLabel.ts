// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'LAN: every captain chooses his own flag in the lobby (Spain, France, England, Jolly Roger, or the red Bloody Flag of a renegade), also when he enters a running game; the same flag = allies, different flags = enemies; captains never start at one point; the renegade flag is red now';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
