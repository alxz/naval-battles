// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'CHANGE SHIPS: the card of your companion has a new button. Side by side, slow and with no enemy near you take her ship and her captain takes yours; crews and guns stay, your gold and your name go with you. When your ship is lost you choose: a new sloop that nobody knows, or aboard your companion, where she is, with your old enemies. Half the gold is lost either way.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
