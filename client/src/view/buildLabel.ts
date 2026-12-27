// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'REP-1 your name. England, Spain, France, the Dutch guild and the Brotherhood each think of you from -10 to +10: prices, pay, the best work of the yard. A dropped job costs your name and a day without work there; the price is told before. Gold mends a bad name. A letter of marque costs more, and the Crown takes 10-15% of a prize by the port of the sale. Solo, career, LAN';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
