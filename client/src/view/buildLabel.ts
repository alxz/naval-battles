// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'KID-1 29 Dec: a KIDS GUIDE button on the title screen and in the LAN lobby opens the children presentation in a new tab (English and French); the LAN host and the single-file test build carry it too';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
