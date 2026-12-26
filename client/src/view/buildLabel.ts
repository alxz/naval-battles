// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'MOB-2: the phone after your test. A tap never steers: a finger held on a quiet sea sets the course, a way laid on the chart asks for a second hold, no chase near an enemy. The camera of a fight stands farther off and keeps both ships between the buttons. The map stays in a fight, a tap makes it big. Letters: a button and two fingers in the log, the menu, the pause window';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
