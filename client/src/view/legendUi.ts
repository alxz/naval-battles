// LS-5 (D110): what the screen says of the light legends. Pure: no Phaser.
import { GHOST_CRIES } from '../sim/legends';
import type { SimEvent } from '../sim/types';

export interface LegendToast {
  title: string;
  line: string;
  good: boolean;
}

/** A message for your MESSAGES list from a legend event that concerns your ship, or null. */
export function legendMessage(e: SimEvent, myId: number): LegendToast | null {
  switch (e.type) {
    case 'whirlpoolBorn':
      return { title: 'THE SEA TURNS!', line: `A WHIRLPOOL OPENS IN ${e.activeInSeconds} SECONDS NEAR (${e.x}, ${e.y}): KEEP AWAY!`, good: false };
    case 'whirlpoolHit':
      return e.shipId === myId && e.men > 0 ? { title: 'WHIRLPOOL!', line: 'THE SEA TEARS AT THE HULL! PULL AWAY FROM THE CORE! A MAN IS LOST', good: false } : null;
    case 'ghostBorn':
      return { title: 'A GREEN LIGHT AT SEA', line: 'THE LOOKOUT CRIES: A SHIP WITHOUT A WAKE, ON FIRE WITH A PALE LIGHT. THE DUTCHMAN!', good: false };
    case 'ghostCry':
      return e.shipId === myId ? { title: 'CREW', line: GHOST_CRIES[e.line % GHOST_CRIES.length] ?? GHOST_CRIES[0]!, good: false } : null;
    case 'ghostSalvo':
      return e.shipId === myId ? { title: 'GHOSTLY SALVO!', line: `COLD BALLS OUT OF NOWHERE: -${e.hull} HULL, ${e.men} MEN LOST`, good: false } : null;
    case 'ghostLeap':
      return e.shipId === myId ? { title: 'MAN OVERBOARD', line: 'A SAILOR LEAPS INTO THE SEA, SCREAMING THAT HE IS CALLED', good: false } : null;
    case 'ghostFaded':
      return e.shipId !== undefined ? { title: 'THE OMEN FADES', line: e.clue ? 'SHE MELTS INTO THE MIST, AND A SEALED MAP LIES ON THE DECK' : 'SHE MELTS INTO THE MIST', good: true } : null;
    case 'ghostDestroyed':
      return e.shipId === myId ? { title: 'THE DUTCHMAN SINKS!', line: `A CHEST OF ${e.gold} GOLD FLOATS UP${e.clue ? ', AND A MAP' : ''}. THE CREW CHEERS AND CROSSES ITSELF`, good: true } : { title: 'THE DUTCHMAN SINKS', line: 'HER GREEN LIGHT GOES OUT', good: true };
    case 'krakenBorn':
      return { title: 'THE SEA BOILS...', line: `SOMETHING HUGE RISES IN ${e.activeInSeconds} SECONDS NEAR (${e.x}, ${e.y}): THE KRAKEN!`, good: false };
    case 'krakenGrab':
      return e.shipId === myId ? { title: 'KRAKEN!', line: 'A TENTACLE HAS US! SHOOT IT AND LET THE MEN FETCH AXES', good: false } : null;
    case 'krakenSlain':
      return e.shipId === myId ? { title: 'THE KRAKEN DIVES!', line: `THREE ARMS CUT: ${e.gold} GOLD IN THE SHARE OF THE BEAST`, good: true } : null;
    default:
      return null;
  }
}
