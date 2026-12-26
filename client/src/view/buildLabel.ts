// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'MOB-4: a phone may sleep. In a LAN game the crew takes the helm 5 s after the screen goes dark, and the phone comes back to its own ship by itself, without loading the page again; a dead line is noticed after 4 s. Solo waits in the pause. The game starts from the Home Screen with an icon of its own';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
