// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'LAN: the logs, a restart and a new sea are only for the owner of the host: his own computer, or a browser where the key was typed once on the admin page. A guest in the same Wi-Fi plays as before. The admin page, dead since MOB-5, opens again.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
