// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'CR-3a the governor, in a career: a new door in every port. A letter of marque pays for every enemy ship you sink or take and halves the prices of your patron. Peace for gold with a side that hunts you, also through the governor of another nation. The Dutch agent speaks for his guild, the chief for the Brotherhood. Five new portraits.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
