// VB-2f: the words of the man inside, the men of straw and the villagers who rise. Pure (scenes/AssaultScreen.ts, WallsScreen.ts draw them).
import type { SimEvent, VillageTrick, WaveStyle } from '../sim/types';

const ROADS = ['LEFT', 'CENTRE', 'RIGHT'] as const;

/** Under the shout: what the man inside says. `onWalls`: their captain has not ordered yet, so there is nothing to hear. */
export function whisperWords(whisper: WaveStyle | null, onWalls: boolean, wrong = 0): string[] {
  if (whisper && wrong > 0) return [`YOUR MAN: "${whisper.toUpperCase()}", WRONG ${wrong}X`, `HE: "${whisper.toUpperCase()}", WRONG ${wrong}X`, `"${whisper.toUpperCase()}"?`];
  if (whisper) return [`YOUR MAN: "${whisper.toUpperCase()}"`, `HE: "${whisper.toUpperCase()}"`];
  return onWalls ? ['YOUR MAN LISTENS AT THE DOOR', 'YOUR MAN LISTENS'] : ['YOUR MAN HEARD NOTHING'];
}

/** After round 1: what was straw and what the villagers did, for each side (null: nothing). */
export function peopleNews(e: Pick<Extract<SimEvent, { type: 'villageRound' }>, 'straw' | 'revolt'>, mine: boolean): { text: string; good: boolean } | null {
  if (e.revolt !== undefined) return { text: mine ? `THE VILLAGERS RISE! ${e.revolt} OF THE GUARD HOLD THEM` : `THE VILLAGERS RISE! ${e.revolt} MEN HOLD THE SQUARE`, good: mine };
  if (e.straw) return { text: mine ? `STRAW! ${e.straw.men} "MEN" ON THE ${ROADS[e.straw.road]} WERE DUMMIES` : `THEY SEE IT NOW: ${e.straw.men} WERE STRAW`, good: false };
  return null;
}

export type SpyWatch = 'off' | 'watch' | 'found';

/** The button of the captain on the walls. */
export function spyWatchWords(state: SpyWatch, gold: number): [string, string] {
  if (state === 'found') return ['SPY FOUND AND BOUGHT', 'HE LIES TO THEM NOW'];
  if (state === 'watch') return ['NO SPY FOUND YET', 'WE KEEP WATCHING'];
  return ['WATCH FOR SPIES', `${gold} GOLD: HE WILL LIE`];
}

/** The things to prepare that get a button: six do not fit, then NONE goes (a second press on the chosen one takes it back). */
export const trickButtons = (tricks: readonly VillageTrick[]): VillageTrick[] => (tricks.length > 5 ? tricks.filter((t) => t !== 'none') : [...tricks]);
