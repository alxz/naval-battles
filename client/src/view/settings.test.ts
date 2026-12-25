import { describe, expect, it } from 'vitest';
import { asShares, cleanSettings, loadSettings, rememberedPlan, SETTINGS_KEY, SettingsKeeper, USUAL_POSTING } from './settings';
import type { PanelSettings } from './settings';

function memory(start: Record<string, string> = {}): { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void; writes: number } {
  const data = { ...start };
  return {
    writes: 0,
    getItem: (k) => data[k] ?? null,
    setItem(k, v) {
      data[k] = v;
      this.writes++;
    },
    removeItem: (k) => void delete data[k],
  };
}
const PANEL: PanelSettings = { sound: false, volume: 0.35, screenShake: false, autoZoom: false, zoom: 2, christmas: false, minimap: true, rangeRings: false, shipBars: true, shipSpeeds: true };

describe('SET-1: the settings live on', () => {
  it('a new session finds sound, zoom, Christmas and the posting as they were', () => {
    const store = memory();
    const a = new SettingsKeeper(store);
    a.posting.storm = { shares: [0, 100, 0], means: ['axes', 'powder', 'axes'] };
    a.posting.watch = 'gate';
    a.posting.boardAuto = true;
    a.posting.attackPost = 'masts';
    expect(a.keep(PANEL)).toBe(true);
    const b = new SettingsKeeper(store);
    expect(b.panel).toEqual(PANEL);
    expect(b.posting).toEqual({ storm: { shares: [0, 100, 0], means: ['axes', 'powder', 'axes'] }, watch: 'gate', arms: 'auto', boardAuto: true, attackPost: 'masts', defencePost: null });
  });

  it('writes only when something changed', () => {
    const store = memory();
    const k = new SettingsKeeper(store);
    k.keep(PANEL);
    expect(k.keep({ ...PANEL })).toBe(false);
    expect(k.keep({ ...PANEL, volume: 0.4 })).toBe(true);
    expect(store.writes).toBe(2);
  });

  it('a damaged text, wrong values and a refusing browser give the usual settings', () => {
    expect(loadSettings(memory({ [SETTINGS_KEY]: '{oops' }))).toEqual({ panel: {}, posting: USUAL_POSTING });
    expect(cleanSettings({ panel: { volume: 7, sound: 'yes', zoom: 0 }, posting: { watch: 'moon', arms: 3, storm: { shares: [0, 0, 0], means: ['axes', 'axes', 'axes'] }, attackPost: 'pikes' } })).toEqual({ panel: {}, posting: USUAL_POSTING });
    const refusing = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => undefined };
    expect(new SettingsKeeper(refusing).keep(PANEL)).toBe(false);
    expect(new SettingsKeeper(null).keep(PANEL)).toBe(false);
  });

  it('a plan is kept as shares, so it fits any party, and costs no more items than there are', () => {
    expect(asShares([10, 20, 10])).toEqual([25, 50, 25]);
    expect(asShares([0, 0, 0])).toEqual([30, 40, 30]);
    expect(rememberedPlan(null, 30, 3)).toBeNull();
    const plan = rememberedPlan({ shares: [50, 0, 50], means: ['fire', 'axes', 'smoke'] }, 31, 1)!;
    expect(plan.split.reduce((s, n) => s + n, 0)).toBe(31);
    expect(plan.split[1]).toBe(0);
    expect(plan.means).toEqual(['fire', 'axes', 'axes']);
  });
});
