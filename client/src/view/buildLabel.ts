// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'CR-3b work from the governor, in a career: every day he names a pirate captain to sink or take, and his spies send word where he was seen. The Dutch agent gives a merchant into your care: keep by her to the next port, raiders lie on her way. While you are within 700 m nobody can board her and she holds her course. More pay for a privateer.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
