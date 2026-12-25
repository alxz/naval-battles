// GH-1 (your design 25 Dec): the gun readiness (the arcs round the ship, the dots in the computer strip, the shot frames) shows only
// while it is needed: a gun loads, you aim or fire, a foe is near; it fades 4 s after the last reason. Pure: no Phaser.
import { gunReloadLeft } from '../sim/aim';
import { crewOf, menPerGun } from '../sim/condition';
import { gunsOn } from '../sim/guns';
import type { ShipParams, ShipState } from '../sim/types';

export interface GunHudConfig {
  /** Seconds the indicators stay after the last reason (a gun loading, an aim, a foe near). */
  hideAfterSeconds: number;
  /** Seconds a fade in or out takes. */
  fadeSeconds: number;
  /** How see-through the shot frames and the numbers are on a quiet sea (1 = solid). */
  restAmmoAlpha: number;
  /** The same for the dots in the computer's strip. */
  restStripAlpha: number;
}

export interface GunHudState {
  /** Until when (scene seconds) the indicators stay. */
  holdUntilS: number;
  /** 0 = hidden .. 1 = fully shown. */
  alpha: number;
}

export function newGunHud(): GunHudState {
  return { holdUntilS: -Infinity, alpha: 0 };
}

/** Does a gun that has a gunner still load? A gun with no gunner never counts: it would hold the indicators forever. */
export function gunsLoading(ship: ShipState, params: ShipParams): boolean {
  const manned = Math.floor(crewOf(ship) / menPerGun(ship));
  for (const side of ['port', 'starboard', 'bow', 'stern'] as const) {
    const n = Math.min(gunsOn(params, side), manned);
    for (let i = 0; i < n; i++) if (gunReloadLeft(ship, side, i) > 0) return true;
  }
  return false;
}

export interface GunHudInput {
  /** Scene time in seconds. */
  nowS: number;
  /** Seconds since the last step. */
  seconds: number;
  /** A reason to show now: a gun loads, you aim or fire, a foe is near. */
  busy: boolean;
  /** Never show now (a port's safe water, a window that covers the sea, a sunk ship). */
  blocked: boolean;
}

/** One step: returns the alpha (0..1) of the indicators. */
export function stepGunHud(st: GunHudState, input: GunHudInput, cfg: GunHudConfig): number {
  if (!input.blocked && input.busy) st.holdUntilS = input.nowS + cfg.hideAfterSeconds;
  const want = !input.blocked && input.nowS <= st.holdUntilS ? 1 : 0;
  const step = input.seconds / Math.max(0.01, cfg.fadeSeconds);
  st.alpha = want > st.alpha ? Math.min(want, st.alpha + step) : Math.max(want, st.alpha - step);
  return st.alpha;
}

/** Between the quiet alpha and 1: what a part that is always drawn (the shot frames, the strip dots) uses. */
export function restMix(rest: number, shown: number): number {
  return rest + (1 - rest) * Math.max(0, Math.min(1, shown));
}
