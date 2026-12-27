// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'ST-3 the helm obeys: 80, 140 or 250 metres off her with the broadside on, HER STERN, RUN, STOP (keys 5 to 9 and 0, a square HELM on a touch screen). Two bots against one: the farther goes for her stern. UI-11 one letter size for the whole game, SMALL, NORMAL, LARGE: windows, boarding, village fight; the switch a:A is on every fight screen.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
