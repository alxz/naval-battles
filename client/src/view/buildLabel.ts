// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'L10N-3 29 Dec: the shore in Russian and French: port card, jobs, tavern with its talk and rumours, shipyard, governor, captain and his name; villages have translated names; boarding, village and dice come next';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
