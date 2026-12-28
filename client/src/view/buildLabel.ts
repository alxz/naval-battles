// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'AU2-1a repairs after the second audit. A career is not lost when the browser is full: old logs make room, else you get it as a file. A save survives a clock set back. The pause shows over a siege after the phone slept. A pirate is no longer paid for hunting his friends. A sold ship starts whole. LAN: the goal to survive counts only time on board, the old village storm order is gone.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
