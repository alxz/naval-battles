// LS-3 (D110): what the screen says of the weather. Pure: no Phaser.
import type { SimEvent, WeatherKind } from '../sim/types';

/** The word near the wind arrow while your ship is in a cell ('' outside). */
export function weatherWord(kind: WeatherKind | null): string {
  return kind === 'squall' ? 'SQUALL' : kind === 'rain' ? 'RAIN' : kind === 'snow' ? 'SNOW' : '';
}

/** The message when your ship comes into a cell (or out of it: null). */
export function enterMessage(kind: WeatherKind): { title: string; line: string; good: boolean } {
  if (kind === 'squall') return { title: 'SQUALL', line: 'GUSTS AND RAIN: SHORTEN SAIL BELOW 75% OR THE CANVAS SPLITS; WET SAILS AND POWDER: SLOWER SHIP, SLOWER GUNS', good: false };
  if (kind === 'snow') return { title: 'SNOW', line: 'A SNOW SQUALL: ICE ON THE WATER AND THE GUNS, SLOWER SHIP, SLOWER RELOAD; YOU SEE LITTLE, YOU ARE SEEN LITTLE', good: false };
  return { title: 'RAIN', line: 'WET SAILS AND DAMP POWDER: A LITTLE SLOWER, GUNS RELOAD SLOWER; EYES REACH LESS FAR', good: false };
}

/** A message for your MESSAGES list from a weather event about your ship, or null. */
export function weatherMessage(e: SimEvent, myId: number): { title: string; line: string; good: boolean } | null {
  if (e.type === 'sailsSplit' && e.shipId === myId) return { title: 'BOSUN', line: 'SAILS SPLIT IN THE GUST! SHORTEN SAIL', good: false };
  if (e.type === 'spoutHit' && e.shipId === myId) return { title: 'WATERSPOUT!', line: `IT TORE THROUGH US: -${e.sails} SAILS, -${e.hull} HULL, ${e.men} MEN LOST`, good: false };
  return null;
}
