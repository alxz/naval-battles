// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'Career: a taken warship can stay with you as a companion (from captain level 3, key 5 in the plunder window). She sails astern, waits and mends with you, fights whom you fight, and what she does is on your name. A plate shows her hull, her men and what she does. If she sinks, she and her men are gone.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
