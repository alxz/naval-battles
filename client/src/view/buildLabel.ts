// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'Career: orders to your companion: CLOSE (X), ATTACK (C), AWAY (N), on a phone the button SQUAD. A press on her plate opens her card: hull, sails, shot, her captain, men from ship to ship, sell her or let her go. While you lie in a port she is mended and manned there too, for your gold. She never fires when you are on her line.';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
