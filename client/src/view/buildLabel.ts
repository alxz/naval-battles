// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'your settings are kept for the next session (sound, volume, auto zoom, Christmas look, how you post your men in a storm, a guard and a boarding); LAN: a village belongs to the captain who took it, he alone gets the alarm and answers the terms, and when he is at his village he commands the defence from the walls himself';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
