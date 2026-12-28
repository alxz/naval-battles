import { rakeCry } from '../../view/rakeView';
import { woundCry } from '../../view/woundView';
import type { SimEvent } from '../../sim/types';
import type { SeaScene } from '../SeaScene';

const SHAKE_MY_GUN = { ms: 70, intensity: 0.0015 };

/** Juice (M2 step 6): how long a hit ship flashes white, and how the view shakes (ms, share of the view). */
const HIT_FLASH_SECONDS = 0.1;
const SHAKE_MY_HIT = { ms: 170, intensity: 0.006 };
const SHAKE_COLLISION = { ms: 260, intensity: 0.009 };
const SHAKE_SINK = { ms: 320, intensity: 0.004 };

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'panel' | 'sounds' | 'sim' | 'focusIndex' | 'arena' | 'myId' | 'cameraCentre' | 'cameras' | 'time' | 'say' | 'hitFlash' | 'neon' | 'lifeboats' |
  'auction' | 'sales'
>;

/** AU2-9: the sounds, the shakes of the screen and the white flashes of what happened in this frame (M2). */
export class Juice {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  private rakeCryUntil = 0;

  /**
   * Sounds, screen shake and hit flashes for this frame's events (M2 step 6).
   * We listen from the middle of the view, so the pan matches what you see.
   */
  playJuice(events: readonly SimEvent[], halfWidthM: number): void {
    const v = this.sea.panel.values;
    this.sea.sounds.enabled = v.sound;
    this.sea.sounds.volume = v.volume;
    const me = this.sea.sim.world.ships[this.sea.focusIndex];
    const myId = this.sea.arena ? -1 : this.sea.myId; // the arena does not shake the view
    const ear = this.sea.cameraCentre ?? (me ? { x: me.x, y: me.y } : { x: 0, y: 0 });
    const cam = this.sea.cameras.main;
    const shake = (how: { ms: number; intensity: number }): void => {
      if (v.screenShake) cam.shake(how.ms, how.intensity);
    };
    const hurt = myId >= 0 ? woundCry(events, myId) : null; // ST-2: it matters more than a raking hit
    if (hurt) {
      this.rakeCryUntil = this.sea.time.now + 2500;
      this.sea.say(hurt.words, hurt.good, 2400);
    }
    const cry = myId >= 0 && this.sea.time.now >= this.rakeCryUntil ? rakeCry(events, myId) : null; // ST-1
    if (cry) {
      this.rakeCryUntil = this.sea.time.now + 5000;
      this.sea.say(cry.words, cry.good, 2200);
    }
    for (const e of events) {
      switch (e.type) {
        case 'gunFired':
          this.sea.sounds.play('cannon', e.x, e.y, ear, halfWidthM, 0.8, 150);
          if (e.shipId === myId) shake(SHAKE_MY_GUN);
          break;
        case 'shoreFired':
        case 'villageFired':
          this.sea.sounds.play('cannon', e.x, e.y, ear, halfWidthM, 1, 60);
          break;
        case 'splash':
          this.sea.sounds.play('splash', e.x, e.y, ear, halfWidthM, 0.35, 250);
          break;
        case 'landHit':
          this.sea.sounds.play('hit_wood', e.x, e.y, ear, halfWidthM, 0.3, 250);
          break;
        case 'hit': {
          // Hits on your own ship are right under your ear, so they are played softer (your feedback, 15 Nov).
          const own = e.shipId === me?.id ? 0.55 : 1;
          this.sea.sounds.play(e.zone === 'hull' ? 'hit_wood' : 'hit_canvas', e.x, e.y, ear, halfWidthM, (e.zone === 'hull' ? 0.6 : 0.5) * own, 200);
          const index = this.sea.sim.world.ships.findIndex((sh) => sh.id === e.shipId);
          if (index >= 0) this.sea.hitFlash[index] = HIT_FLASH_SECONDS;
          if (e.shipId === myId && e.zone === 'hull') shake(SHAKE_MY_HIT);
          break;
        }
        case 'collision': {
          // Two hulls crash together: a loud crack, both ships flash, the view jumps if you are one of them.
          this.sea.sounds.play('hit_wood', e.x, e.y, ear, halfWidthM, 1, 80);
          for (const id of [e.shipA, e.shipB]) {
            const index = this.sea.sim.world.ships.findIndex((sh) => sh.id === id);
            if (index >= 0) this.sea.hitFlash[index] = HIT_FLASH_SECONDS * 2;
          }
          if (e.shipA === myId || e.shipB === myId) shake(SHAKE_COLLISION);
          break;
        }
        case 'boarding': {
          // M4-4: the grapples bite: two blows of wood (new sounds later).
          const a = this.sea.sim.world.ships.find((sh) => sh.id === e.shipId);
          if (a) this.sea.sounds.play('hit_wood', a.x, a.y, ear, halfWidthM, 0.9, 400);
          break;
        }
        case 'boardWave': {
          // M4e-5: each wave of boarding is a clash of steel and a volley: wood and canvas, lower for a bigger loss.
          const t = this.sea.sim.world.ships.find((sh) => sh.id === e.targetId);
          if (t) {
            this.sea.sounds.play('hit_wood', t.x, t.y, ear, halfWidthM, 0.7, 500);
            this.sea.sounds.play('hit_canvas', t.x, t.y, ear, halfWidthM, 0.6, e.lostAttackers + e.lostDefenders > 20 ? -200 : 100);
          }
          break;
        }
        // LS-5c: the legend sounds (your choice 18 Dec: Bell 2, Roar 2, Whirl 3).
        case 'whirlpoolBorn':
          this.sea.sounds.play('whirlpool', e.x, e.y, ear, halfWidthM, 0.9, 0);
          break;
        case 'sirensBorn': // FUN-2: far away, then in your ear
          if (!this.sea.arena) this.sea.sounds.play('siren-song', e.x, e.y, ear, halfWidthM, 1, 0);
          break;
        case 'lightning':
          if (e.hit !== 'gone') this.sea.sounds.play('thunder', e.x, e.y, ear, halfWidthM, 1, 60);
          if (e.shipId === myId && e.hit !== 'gone') shake(SHAKE_SINK);
          break;
        case 'ghostBorn':
          this.sea.sounds.play('ghost-bell', e.x, e.y, ear, halfWidthM, 0.9, 0);
          break;
        case 'dutchmanBorn':
          this.sea.sounds.play('ghost-bell', e.x, e.y, ear, halfWidthM, 0.9, -250); // LS-7: a lower bell
          if (!this.sea.arena) this.sea.sounds.play('ghost-bell', ear.x, ear.y, ear, halfWidthM, 0.8, -250); // LS-7b: and once in your own ear (you heard none of them)
          break;
        case 'dutchmanMet':
          if (e.shipId === myId) {
            this.sea.sounds.play('ghost-bell', ear.x, ear.y, ear, halfWidthM, 1, -450);
            this.sea.time.delayedCall(700, () => this.sea.sounds.play('whirlpool', ear.x, ear.y, ear, halfWidthM, 0.7, -300));
          }
          break;
        case 'dutchmanHit':
          this.sea.neon.hit(e.x, e.y); // LS-7b: neon sparks and a ghostly chime on every hit
          this.sea.sounds.play('neon-zap', e.x, e.y, ear, halfWidthM, 0.9, 0); // GN-2b: sparks, not a bell
          break;
        case 'dutchmanSunk':
          this.sea.neon.burst(e.x, e.y);
          this.sea.sounds.play('neon-boom', e.x, e.y, ear, halfWidthM, 1, 0);
          this.sea.sounds.play('sink', e.x, e.y, ear, halfWidthM, 0.6, -300);
          this.sea.cameras.main.flash(350, 120, 255, 200); // GN-2b: a flash of the whole screen
          shake(SHAKE_SINK);
          break;
        case 'krakenBorn':
          this.sea.sounds.play('kraken-roar', e.x, e.y, ear, halfWidthM, 1, 0);
          break;
        case 'hydraBorn': // HYD-1
          this.sea.sounds.play('whirlpool', e.x, e.y, ear, halfWidthM, 0.9, 0);
          break;
        case 'hydraRises':
          this.sea.sounds.play('hydra-roar', e.x, e.y, ear, halfWidthM, 1, 0);
          shake(SHAKE_SINK);
          break;
        case 'hydraSpit':
          this.sea.sounds.play('fire-spit', e.x, e.y, ear, halfWidthM, 0.9, 200);
          break;
        case 'hydraFire':
          this.sea.sounds.play(e.shipId === undefined ? 'splash' : 'hit_wood', e.x, e.y, ear, halfWidthM, 0.8, 200);
          if (e.shipId === myId) shake(SHAKE_SINK);
          break;
        case 'hydraHit':
          this.sea.sounds.play(e.cut ? 'hydra-roar' : 'hit_canvas', this.sea.sim.world.legends?.hydra?.heads[e.head]?.x ?? ear.x, this.sea.sim.world.legends?.hydra?.heads[e.head]?.y ?? ear.y, ear, halfWidthM, e.cut ? 0.6 : 0.8, e.cut ? 500 : 100);
          break;
        case 'krakenGrab': {
          const t = this.sea.sim.world.ships.find((sh) => sh.id === e.shipId);
          if (t) this.sea.sounds.play('kraken-roar', t.x, t.y, ear, halfWidthM, 1, -150);
          break;
        }
        case 'ransom':
        case 'yielded': {
          const bellId = e.type === 'ransom' ? e.targetId : e.shipId;
          const t = this.sea.sim.world.ships.find((sh) => sh.id === bellId);
          if (t) this.sea.sounds.play('bell', t.x, t.y, ear, halfWidthM, 0.7, -100);
          break;
        }
        case 'captured': {
          const t = this.sea.sim.world.ships.find((sh) => sh.id === e.shipId);
          if (t) this.sea.sounds.play('hit_canvas', t.x, t.y, ear, halfWidthM, 0.8, -300);
          break;
        }
        case 'rescued': {
          const rescuer = this.sea.sim.world.ships.find((x) => x.id === e.byShipId);
          if (rescuer) this.sea.lifeboats.pickup(rescuer.x, rescuer.y);
          break;
        }
        case 'auction':
          // Three short rings of the bell (the player hears them only near the port).
          for (let i = 0; i < 3; i++) this.sea.time.delayedCall(i * 700, () => this.sea.sounds.play('bell', e.x, e.y, ear, halfWidthM, 0.8, 0));
          break;
        case 'prizeSold': {
          const sold = this.sea.sim.world.ships.find((x) => x.id === e.shipId);
          if (sold) {
            this.sea.auction.burst(sold.x, sold.y);
            this.sea.sales.set(sold.id, { t: 0, x: sold.x, y: sold.y, reappeared: false });
            this.sea.sounds.play('bell', sold.x, sold.y, ear, halfWidthM, 1, 300);
          }
          break;
        }
        case 'sunk':
          this.sea.sounds.play('sink', e.x, e.y, ear, halfWidthM, 1, 50);
          if (!this.sea.arena) shake(SHAKE_SINK);
          break;
      }
    }
  }
}
