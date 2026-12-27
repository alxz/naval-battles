// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'FUN-1 life on board. On a quiet sea something small happens now and then: a stowaway, a rat in the soup, a quarrel about a parrot; each answer tells what it brings. A cheerful crew loads or mends faster for some minutes. Dice: play Liar with three men of the crew for 10 gold while the ship sails on; an enemy in sight ends the game and the stake comes back. Solo, career, LAN';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
