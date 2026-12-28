// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'AU2-2 three tools for the developer, the game is the same: npm run baseline tells whether a change altered the play, npm run fuzz lets a program give random orders and looks whether the world stays whole, and TypeScript now asks what happens when a place in a list is empty';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
