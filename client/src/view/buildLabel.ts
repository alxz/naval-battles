// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'Ships give way. After a touch the one whose bow is in the other waits, the other sails clear: no more rubbing for minutes. In a crowd a ship eases her sails and takes the course with the most room. Off a foreign harbour she turns to the side with more water, not into a pocket beside the quay.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
