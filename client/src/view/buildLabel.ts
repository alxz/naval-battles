// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'new rules of boarding: before a wave the enemy captain shouts (true or a lie), shooters have places in the mast tops and may aim at the officer, pikes, axes ready in the first wave, a ransom may be offered before the fight and he may name his own sum; the old screen shows the shout in its log';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
