// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'Two old bugs mended. Solo: the first goal of a battle is no longer always the same. LAN: a captain who comes back under another flag leaves his old storm, boarding or dig behind: no men above the full crew, no tie to the other ship.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
