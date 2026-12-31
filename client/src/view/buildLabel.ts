// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'Your companion has a temper: PEACEFUL (the usual one: answers fire, starts nothing), GUARD (helps where you fight, stays near) or HUNTER (goes for your enemies). Press her plate. A hunted captain taken by somebody else ends the job. ATTACK works against a prize too. The log tells at whom she fires and why.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
