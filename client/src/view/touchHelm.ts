// MOB-2 (your test 26 Dec): what a finger on the sea may do to the course. A tap never steers: a stray one broke the way laid on the chart, and in a
// fight the ship turned her bow to the target in place of the guns settling. Pure: no Phaser.
import type { ScreenMode } from './screenMode';

/** A tap: on an enemy it aims; on the sea it aims only in a fight; on a quiet sea it does nothing. */
export function tapDoes(mode: ScreenMode, onFoe: boolean): 'aim' | 'nothing' {
  return mode === 'fight' || onFoe ? 'aim' : 'nothing';
}

/** A finger held on the free sea: a course, only on a quiet sea; with a way laid on the chart it asks for a second hold within `askSeconds`. */
export function holdDoes(mode: ScreenMode, onFoe: boolean, onRoute: boolean, sinceAsked: number, askSeconds: number): 'course' | 'ask' | 'nothing' {
  if (mode === 'fight' || onFoe) return 'nothing';
  return onRoute && sinceAsked > askSeconds ? 'ask' : 'course';
}
