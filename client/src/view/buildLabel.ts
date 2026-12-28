// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'AU2-1c a bot with a treasure map takes in the sails, lies still while its men dig and brings the chest home. Before it sailed on in the same second, lost the dig and began again, hundreds of times. Arena, Solo, career, LAN';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
