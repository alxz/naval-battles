// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'MOB-3b: ports and battles on a touch screen. A port begins with eight big squares in place of the tabs. A storm has four buttons: QUICK, PLAN, TRICKS and back to the ship; the roads show a sign and a number, a tap tells more. An order shows the sign of the order it beats. Two fingers look closer at the field of a village and at the painting of a port';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
