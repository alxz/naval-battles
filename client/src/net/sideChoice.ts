/**
 * MP-6 (D107): which side the humans of a LAN game sail for. The lobby leader chooses before START; all humans are one team (the first
 * version). Pirates start from the one pirate haven far in the west corner; the navies have ports all over the map (Spain four, France two
 * next to the start, England one), so a navy is the easier start.
 * LAN-2: 'renegade' = every captain for himself: each has his own team, so people can fight, board and storm each other's villages. The Netherlands have only traders in this game (D97): no navy.
 * Pure TypeScript: no sockets, no Phaser.
 */
import type { Nation } from '../sim/nation';
import type { PlayerSide } from '../sim/sides';

export type SideChoice = 'pirate' | 'england' | 'spain' | 'france' | 'renegade';

/** In the order the button cycles. */
export const SIDE_CHOICES: readonly SideChoice[] = ['spain', 'france', 'england', 'pirate', 'renegade'];

export function isSideChoice(x: unknown): x is SideChoice {
  return typeof x === 'string' && (SIDE_CHOICES as readonly string[]).includes(x);
}

/** The side and, for a navy, its nation. */
export function sideOfChoice(choice: SideChoice): { side: PlayerSide; nation: Nation | undefined } {
  if (choice === 'pirate') return { side: 'pirate', nation: undefined };
  if (choice === 'renegade') return { side: 'renegade', nation: undefined };
  return { side: 'navy', nation: choice };
}

/** The next choice in the cycle. */
export function nextChoice(choice: SideChoice): SideChoice {
  const i = SIDE_CHOICES.indexOf(choice);
  return SIDE_CHOICES[(i + 1) % SIDE_CHOICES.length]!;
}

export function choiceLabel(choice: string): string {
  if (choice === 'pirate') return 'PIRATES';
  if (choice === 'renegade') return 'RIVALS';
  if (choice === 'spain') return 'SPANISH NAVY';
  if (choice === 'france') return 'FRENCH NAVY';
  if (choice === 'england') return 'ENGLISH NAVY';
  return choice.toUpperCase();
}
