// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'AI-1: one brain for the bots, the bosun and the elder: it fights every plan in its head with what a captain can see, has a nature (brave, cunning, careful) and tells in the report what it weighed; a believed shout is less often true next time';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
