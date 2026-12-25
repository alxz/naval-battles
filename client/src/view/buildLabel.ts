// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'a new mode CAREER: a free captain with a small sloop, every port is open, nobody hunts you until you attack; your enemies stand on the ship card, another ship clears your name; a lost ship costs half the gold and the career goes on; it is saved by itself and can be written to a file';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
