// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'A companion no longer circles off a port while you lie in it: she waits just outside and the port serves her from there. A sound ship with few men runs from a stronger enemy and goes on running: before, she fled, made for a port and turned to fight again every few seconds. The battle log tells each wound of yours and of your companion, with the guns that are left.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
