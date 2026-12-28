// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'FUN-2 legends to meet. Sirens sing by a small island at night: the helmsman steers for the rocks, take the wheel or fire a gun and find something by the shore. St Elmo fire in a squall: two lights are a good sign, one means lightning in 30 seconds, furl the sails. Peaceful ships hail you and ask for water, a letter carried or a lost brother found. Solo, career, LAN';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
