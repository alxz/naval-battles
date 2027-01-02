// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'Career: one target for you and your companion. ATTACK now takes the guns of a village, the Flying Dutchman and the other monsters too, says her target by name and rings it in green. A ship at peace comes last. A companion on GUARD or HUNTER joins in by herself when you fire at such a target. Gold for a beaten legend is yours, whoever hit it. Enemy villages fire at her as well.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
