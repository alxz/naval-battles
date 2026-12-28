// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'HYD-1 the hydra. In the warm south dark patches boil ahead of you, and 20 seconds later nine dragon heads come up and spit fire: a red ring shows where it falls, keep moving and it falls astern. Chain shot cuts a neck at one blow, round shot needs two. A cut neck grows a new head once, in 75 seconds: get all nine down and share 1200 gold, or sail away. Solo, career, LAN';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
