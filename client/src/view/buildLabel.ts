// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'Career: a village you hold pays its guard from its own chest at every dawn: 1 gold a soldier, 5 a gun. One day of pay stays in the chest when you call for the gold. No pay: nobody joins, then men leave. The village window shows what comes in a day and what the guard eats.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
