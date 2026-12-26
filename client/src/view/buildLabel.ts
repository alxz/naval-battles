// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'MOB-1: the touch screen. Two modes: quiet sailing (few things on the screen, a tap on the sea sets the course) and a fight (guns, target). One menu button with eight big squares, one round button for PORT / LAND / BOARD, messages as an icon and two words, a big log. The digits of the speed no longer run into the sails';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
