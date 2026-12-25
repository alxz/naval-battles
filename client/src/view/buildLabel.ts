// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'a report of every fight at the end of the log: what each side knew and what was true, who chose what and why, the dice, the end, in words and as JSON (tools/fights.py counts them); three new villages on the north coast of Hispaniola: Monte Cristi, Puerto Plata, Samana';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
