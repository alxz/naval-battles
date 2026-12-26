// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'MOB-3: the fire joystick of a touch screen. The game holds the aim on the target, a finger shifts it, the shift stays until the target changes, a tap fires. NEXT takes another target. Solo runs at half speed while a finger lies on it. CONTROLS in the pause window: help FULL, AIM or MANUAL, the guns at the right or the left hand, big buttons';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
