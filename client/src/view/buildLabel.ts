// AUD-2: which build this is, in one short line. It stands at the top of every log (the battle, the arena, the host), so a log says which code
// it came from. With every delivery change VERSION (version.ts) and BUILD_NOTE, and add the note on top of docs/build-history.md. No old notes here:
// the game carries this text in every page.
import { VERSION } from './version';

/** What is new in this build. One sentence, no apostrophes. */
export const BUILD_NOTE = 'VB-2e: relief and siege. In a storm men of the next village or of a ship run to help, both sides see when: be faster, or send a party to block the road. Or besiege: food and courage sink, men slip away, a white flag may go up, but the chest melts, guns fire, ships come. A captain on his walls strikes back with a sortie. LAN and bots';

export const BUILD_LABEL = `${VERSION}: ${BUILD_NOTE}`;
