// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'on a LAN the style a bot has already chosen stays on the host, the browsers get only what its captain cries, and the LAN button no longer lies on the boarding screen';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
