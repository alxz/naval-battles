// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'AU2-1b two repairs of the second audit. In a boarding by the shore nobody is pushed onto the beach any more: the two ships stop where they float and fight on. Gold that comes before the first look into the purse is added to the gold the ship was born with and does not replace it. Solo, career, LAN, arena';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
