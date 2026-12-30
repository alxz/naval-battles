// MOB-1 (your wish 26 Dec): a touch screen knows what you are busy with and shows only what you need now. Two modes: SAIL (a quiet sea: the map,
// the clock, the binoculars, a pale movement pad) and FIGHT (the guns, a bright pad). UI-12: a computer does the same, and a fight begins at 250 m.
// Pure: no Phaser. The numbers: data/view.json "screenMode".

export type ScreenMode = 'sail' | 'fight';

export interface ScreenModeRules {
  /** An enemy in sight nearer than this: a fight. */
  enterM: number;
  /** The fight is over only when the nearest one is farther than this ... */
  leaveM: number;
  /** ... for so many seconds. */
  quietSeconds: number;
}

/** What the mode is decided from. */
export interface ScreenFacts {
  /** The nearest enemy your lookout sees, metres (Infinity: none). */
  foeM: number;
  /** Something else calls for the guns: you aim, your guns load, a shore gun or a monster is at you. */
  danger: boolean;
}

export interface ScreenModeState {
  mode: ScreenMode;
  /** The last moment something kept the fight going (seconds). */
  busyAt: number;
}

export function newScreenMode(): ScreenModeState {
  return { mode: 'sail', busyAt: -Infinity };
}

/** One look: a fight begins at once, and ends only after a quiet while (two borders: the screen does not flicker at one of them). */
export function stepScreenMode(s: ScreenModeState, f: ScreenFacts, nowS: number, rules: ScreenModeRules): ScreenMode {
  if (f.danger || f.foeM <= (s.mode === 'fight' ? rules.leaveM : rules.enterM)) {
    s.mode = 'fight';
    s.busyAt = nowS;
  } else if (nowS - s.busyAt >= rules.quietSeconds) s.mode = 'sail';
  return s.mode;
}

/** What stands on the screen. */
export interface ScreenLook {
  guns: boolean; // the fire cross and the elevation strip
  tools: boolean; // the clock and the binoculars in the right bottom corner
  /** MOB-2: a phone keeps a small map in a fight (it was gone). */
  map: 'small' | 'plain';
  padAlpha: number;
}

/** `phone`: a low screen (a tablet has room for the map in a fight too); `action`: the big round button (PORT, LAND ...) is up. */
export function screenLook(mode: ScreenMode, phone: boolean, action: boolean): ScreenLook {
  const fight = mode === 'fight';
  return { guns: fight, tools: !fight && !action, map: fight && phone ? 'small' : 'plain', padAlpha: fight ? 1 : 0.5 };
}
