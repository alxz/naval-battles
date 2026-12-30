// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'Every bot beats to windward by the course that really brings her nearer. More merchants reach their ports. Near an enemy a ship steers exactly for her shot, so a frigate, too, gets ASTERN of her foe. With a shore ahead she takes in sail before a long turn.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
