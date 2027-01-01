import { worldSeconds } from '../../sim/time';
import { PORTS } from '../../sim/port';
import { protectedByPort } from '../../sim/law';
import { stickState, stickWord, knobAt, bosunFires, dragShift, nextTarget, clampLength } from '../../view/fireStick';
import { touchSetup } from '../../view/touchSetup';
import { FireStick } from '../FireStick';
import { shotClear } from '../../sim/bot';
import { friendOnLine } from '../../sim/fireLine';
import type { AimPlan } from '../../sim/aim';
import { maxRangeM, planAimedFire } from '../../sim/aim';
import { neutralTo } from '../../sim/career';
import viewJson from '../../data/view.json';
import { SHIP_CLASSES, ISLANDS, FRIEND_FIRE, DAMAGE } from '../../sim/data';
import { GUNS } from '../../sim/data';
import { gunsOn, batteryReloadSeconds } from '../../sim/guns';
import { gunBroken } from '../../sim/parts';
import type { ShipState } from '../../sim/types';
import { stickRects } from '../../view/hudLayout';
import type { SeaScene } from '../SeaScene';

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'touch' | 'arena' | 'lan' | 'ship' | 'look' | 'knownIds' | 'time' | 'sim' | 'framed' | 'started' | 'paused' | 'ended' | 'screenTaken' | 'windows' |
  'scale' | 'aim' | 'turn' | 'say' | 'myId' | 'course' | 'dangerUntil' | 'toWorld' | 'panel' | 'shownZoom' | 'markers2' | 'noteTouch'
>;

/** AU2-8: the fire joystick of a touch screen (MOB-3): what the guns are on, the shift of the aim, the bosun who fires by himself. The rules: `view/fireStick.ts`; the picture: `scenes/FireStick.ts`. */
export class StickControl {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  // ---- MOB-3 (your idea 26 Dec): the fire joystick. The rules: view/fireStick.ts; the picture: scenes/FireStick.ts.
  stick: FireStick | null = null;
  /** What the guns are on: a ship, a place (a gun on the shore, a beast), or free: a point off your ship that only the joystick sets. */
  private stickAim: { kind: 'ship'; id: number } | { kind: 'place'; x: number; y: number } | { kind: 'free' } = { kind: 'free' };
  /** ... and what your finger chose: it stays until it is gone. `until`: a neutral ship is let go when you leave her alone. */
  picked: ({ kind: 'ship'; id: number; until: number } | { kind: 'place'; x: number; y: number }) | null = null;
  shift = { x: 0, y: 0 }; // metres off the target; it stays after a volley, until the target changes
  shiftFrom = { x: 0, y: 0 };
  stickPlan: AimPlan | null = null;
  private stickFoes: { id: number; m: number }[] = [];
  private bosunShotAt = -Infinity;
  private portAskedAt = -Infinity;
  private stickTold = false;

  /** The game aims (help FULL or AIM): the joystick is there. */
  helpOn(): boolean {
    return this.sea.touch !== null && !this.sea.arena && touchSetup().help !== 'manual';
  }

  stickShip(): number | null {
    return this.stickAim.kind === 'ship' ? this.stickAim.id : null;
  }

  /** Solo: the sea runs slower while a finger lies on the joystick (your wish 26 Dec). */
  stickSlow(): number {
    return this.stick?.held && !this.sea.arena && !this.sea.lan.lanOn() ? viewJson.fireStick.slowTime : 1;
  }

  /** The middle of the target, without the shift; null: nothing. */
  private stickMiddle(me: ShipState): { x: number; y: number } | null {
    const a = this.stickAim;
    if (a.kind === 'free') return { x: me.x, y: me.y };
    if (a.kind === 'place') return { x: a.x, y: a.y };
    const t = this.sea.ship(a.id);
    return t && !t.sunk ? { x: t.x, y: t.y } : null;
  }

  /** Where the guns are laid now; null: no aim. */
  stickPoint(me: ShipState): { x: number; y: number } | null {
    if (!this.sea.look.guns) return null;
    if (this.stickAim.kind === 'free' && Math.hypot(this.shift.x, this.shift.y) < 15) return null; // no target and no shift
    const c = this.stickMiddle(me);
    return c ? { x: c.x + this.shift.x, y: c.y + this.shift.y } : null;
  }

  /** The longest shift: about a target, or the whole range of the guns with no target. */
  private stickReach(): number {
    return this.stickAim.kind === 'free' ? maxRangeM(GUNS) : viewJson.fireStick.shiftM;
  }

  private setStickAim(a: typeof this.stickAim): void {
    const o = this.stickAim;
    const same = o.kind === a.kind && (a.kind !== 'ship' || (o.kind === 'ship' && o.id === a.id)) && (a.kind !== 'place' || (o.kind === 'place' && Math.hypot(o.x - a.x, o.y - a.y) < 60)); // (a beast moves)
    this.stickAim = a;
    if (!same) this.shift = { x: 0, y: 0 };
  }

  /** Each frame: the target. Your choice while it is there; else the enemy the camera frames; else a beast close by; else none. A finger on the joystick holds it. */
  stepTarget(me: ShipState, foes: readonly { id: number; m: number }[], beasts: readonly ({ x: number; y: number } | undefined)[]): void {
    if (!this.helpOn()) return;
    const fair = foes.filter((f) => f.m <= viewJson.fireStick.pickM && !this.sea.ship(f.id)?.struck);
    this.stickFoes = fair;
    const p = this.picked;
    if (p?.kind === 'ship') {
      const t = this.sea.ship(p.id);
      const m = t ? Math.hypot(t.x - me.x, t.y - me.y) : Infinity;
      if (!t || t.sunk || t.abandoned || t.team === me.team || !(this.sea.knownIds.get(p.id) ?? false) || m > viewJson.fireStick.pickM || (this.sea.time.now > p.until && !this.stick?.held && neutralTo(this.sea.sim.world, me, t))) this.picked = null;
    } else if (p && Math.hypot(p.x - me.x, p.y - me.y) > viewJson.fireStick.pickM) this.picked = null;
    if (!this.sea.look.guns) return;
    const near = beasts.flatMap((b) => (b ? [{ x: b.x, y: b.y }] : [])).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
    if (this.picked?.kind === 'ship') this.setStickAim({ kind: 'ship', id: this.picked.id });
    else if (this.picked) {
      const at = this.picked;
      const moved = near.find((b) => Math.hypot(b.x - at.x, b.y - at.y) < 40);
      if (moved) this.picked = { kind: 'place', ...moved };
      this.setStickAim({ kind: 'place', x: this.picked.x, y: this.picked.y });
    } else if (this.stick?.held && this.stickAim.kind === 'ship' && fair.some((f) => f.id === this.stickShip())) return; // the finger holds her
    else if (this.sea.framed !== null && fair.some((f) => f.id === this.sea.framed)) this.setStickAim({ kind: 'ship', id: this.sea.framed });
    else if (near[0] && Math.hypot(near[0].x - me.x, near[0].y - me.y) <= 300) this.setStickAim({ kind: 'place', ...near[0] });
    else this.setStickAim({ kind: 'free' });
  }

  /** Each frame, after the aim is known: the picture of the joystick, and the bosun of the help FULL. */
  stepStick(me: ShipState): void {
    if (!this.stick) return;
    const covered = !this.helpOn() || !this.sea.look.guns || me.sunk || !this.sea.started || this.sea.paused || this.sea.ended || this.sea.screenTaken() || this.sea.windows.any('menu', 'banner');
    if (covered) return this.stick.update(null);
    const { width, height } = this.sea.scale;
    const rects = stickRects(width, height);
    const plan = this.stickPlan;
    const state = stickState(plan !== null, plan?.reason ?? 'arc', this.sea.aim.aimK);
    const params = SHIP_CLASSES[me.shipClass];
    const guns = plan?.side && params ? gunsOn(params, plan.side) : 0;
    const loads = plan?.side ? Array.from({ length: guns }, (_, i) => me.gunReload?.[plan.side!]?.[i] ?? 0).filter((_, i) => !gunBroken(me, plan.side!, i)) : [];
    const left = loads.length > 0 ? Math.min(...loads) : 0;
    const total = plan?.side && params ? batteryReloadSeconds(this.sea.sim.world, me, params) : 1;
    this.stick.update({
      rect: rects.stick,
      next: rects.next,
      nextOn: this.stickFoes.length > 1,
      state,
      word: stickWord(state, left),
      knob: knobAt(this.shift, this.stickReach(), rects.stick.w * 0.18, this.sea.turn),
      ring: state === 'reload' ? 1 - left / Math.max(total, left) : state === 'hasty' || state === 'settled' ? this.sea.aim.aimK : 0,
    });
    if (!this.stickTold && plan) {
      this.stickTold = true;
      this.sea.say('SLIDE: AIM.  TAP: FIRE', true, 4000);
    }
    if (touchSetup().help !== 'full' || !plan || state !== 'settled' || this.sea.time.now - this.bosunShotAt < 700) return;
    if (bosunFires(state, plan.guns.length, guns, this.stick.held, this.bosunClear(me, plan))) {
      this.bosunShotAt = this.sea.time.now;
      this.fireStick(false, true);
    }
  }

  /** FULL: the bosun holds his fire in port water, at a struck ship, through a hill and through a friend (as in the standing orders). */
  private bosunClear(me: ShipState, plan: AimPlan): boolean {
    const at = this.stickPoint(me);
    const id = this.stickShip();
    const foe = id === null ? undefined : this.sea.ship(id);
    const first = plan.guns[0];
    if (!at || !first || this.stickAim.kind === 'free' || me.struck || foe?.struck || protectedByPort(me) || (foe && protectedByPort(foe))) return false;
    if (foe && neutralTo(this.sea.sim.world, me, foe)) return false;
    return (!foe || shotClear(me, at, first.elevDeg, ISLANDS)) && !friendOnLine(this.sea.sim.world, me, id ?? -1, at, FRIEND_FIRE);
  }

  stickDrag(dx: number, dy: number): void {
    const { stick } = stickRects(this.sea.scale.width, this.sea.scale.height);
    this.shift = dragShift(this.shiftFrom, dx, dy, stick.w / 2, this.stickReach(), this.sea.turn);
    if (this.picked?.kind === 'ship') this.picked.until = this.sea.time.now + 12000;
    else if (this.stickAim.kind === 'ship') this.picked = { ...this.stickAim, until: this.sea.time.now + 12000 }; // a shifted aim stays on her
  }

  stickNext(): void {
    const id = nextTarget(this.stickFoes, this.stickShip());
    if (id === null) return;
    this.picked = { kind: 'ship', id, until: this.sea.time.now + 12000 };
    this.setStickAim({ kind: 'ship', id });
  }

  /** A tap on the sea in a fight: it picks a target (a tap on the one you have puts the aim back on her middle); a double tap on her fires. The open sea: only with no target. */
  stickTap(x: number, y: number, second: boolean): void {
    const me = this.sea.ship(this.sea.myId);
    if (!me || me.sunk || !this.sea.started) return;
    const t = this.sea.course.clickTarget(x, y);
    if (t && t.kind !== 'ally') {
      if (Math.hypot(t.x - me.x, t.y - me.y) > viewJson.fireStick.pickM) return void this.sea.say('TOO FAR', false, 1200);
      if (second) return this.fireStick(true);
      if (t.kind === 'foe') this.picked = { kind: 'ship', id: t.id, until: this.sea.time.now + 12000 };
      else this.picked = { kind: 'place', x: t.x, y: t.y };
      this.sea.dangerUntil = Math.max(this.sea.dangerUntil, worldSeconds(this.sea.sim.world) + 6);
      this.shift = { x: 0, y: 0 };
      return;
    }
    if (t || second || this.stickAim.kind !== 'free') return; // a stray tap does not spoil the aim
    const at = this.sea.toWorld(x, y, this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom);
    this.shift = clampLength({ x: at.x - me.x, y: at.y - me.y }, this.stickReach());
  }

  /** Fire at the aim of the joystick. `volley`: all guns at one moment (a double tap on the target). */
  fireStick(volley: boolean, bosun = false): void {
    const me = this.sea.ship(this.sea.myId);
    const at = me ? this.stickPoint(me) : null;
    if (!me || me.sunk || !this.sea.started) return;
    const id = this.stickShip();
    const target = id === null ? undefined : this.sea.ship(id);
    if (!at) return void this.sea.say('NO TARGET: SLIDE TO AIM', false, 1500);
    const plan = planAimedFire(me, at.x, at.y, target);
    if (plan.reason !== 'ok') {
      if (plan.reason !== 'reload') this.sea.markers2.addRefusal(at.x, at.y, 0.9);
      if (plan.reason !== 'reload') this.sea.say(plan.reason === 'arc' ? 'TURN THE SHIP' : plan.reason === 'range' ? 'TOO FAR' : 'NO GUNNERS', false, 1200);
      return;
    }
    const portWater = (p: { x: number; y: number }): boolean => PORTS.some((port) => Math.hypot(port.x - p.x, port.y - p.y) <= DAMAGE.port.safeRange);
    if (!bosun && (portWater(me) || portWater(at)) && this.sea.time.now - this.portAskedAt > 4000) {
      this.portAskedAt = this.sea.time.now;
      return void this.sea.say('PORT WATER! TAP AGAIN TO FIRE', false, 2500);
    }
    if (this.picked?.kind === 'ship') this.picked.until = this.sea.time.now + 12000;
    this.sea.sim.queueCommand({ type: 'fireAt', shipId: this.sea.myId, x: at.x, y: at.y, ...(target ? { targetId: target.id } : {}), ...(volley ? { volley: true } : {}), settle: this.sea.aim.aimK });
    this.sea.markers2.addGhost(at.x, at.y, Math.max(...plan.guns.map((g) => g.seconds)) + 0.8);
    this.sea.noteTouch(`${bosun ? 'the bosun fires' : volley ? 'volley' : 'fire'} ${plan.side} at ${target ? `ship ${target.id}` : `(${Math.round(at.x)}, ${Math.round(at.y)})`}, ${Math.round(Math.hypot(at.x - me.x, at.y - me.y))} m, shift ${Math.round(Math.hypot(this.shift.x, this.shift.y))} m, settled ${Math.round(this.sea.aim.aimK * 100)}%`);
  }
}
