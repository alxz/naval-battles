import { STEP_SECONDS } from '../../sim/time';
import { villageGunSpots } from '../../sim/villageGuns';
import { PORTS } from '../../sim/port';
import { rakeFrom } from '../../sim/rake';
import { planAimedFire, batteryOrigin, aimBearingRel, settleStep, aimSpread, leadShareOf } from '../../sim/aim';
import { shipUnder, AIM_OVERSHOOT, SEA_TAP_SHOW_SECONDS, seaTapAction, sideToward } from '../../view/doubleTap';
import { elevationForRange } from '../../view/strips';
import viewJson from '../../data/view.json';
import { SHIP_CLASSES, DAMAGE } from '../../sim/data';
import { villageGunCount } from '../../sim/villages';
import { GUNS } from '../../sim/data';
import { gunsOn, gunPosition, reloadLeft, predictLanding } from '../../sim/guns';
import { turnAbout } from '../../view/chaserAim';
import type { ShipState, ShipParams, Side } from '../../sim/types';
import { beastParts } from '../../view/hydraShape';
import { portNear } from '../../view/portCard';
import { gunRange } from '../../view/gunRange';
import type { SeaScene } from '../SeaScene';

/**
 * The sea, set up for the M1 scale test (plan section 4.1, decision O3).
 * This scene only does three things:
 *  1. reads the keys and turns them into commands,
 *  2. asks the simulation to move on in time,
 *  3. draws what the simulation says, with the sizes set in the tuning panel.
 * All the rules live in `sim/`.
 */
/** M4d-8 (B7): logical heights up to this are a phone (240); a tablet is 400. */
const PHONE_HEIGHT_MAX = 300;
export const AIM_HIT_PX = 56; // GN-2: a tap this close to the aim fires
const AIM_TOUCH_MS = 5000; // GN-2: a tapped aim stays this long

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'ship' | 'myId' | 'started' | 'panel' | 'shownZoom' | 'sim' | 'knownIds' | 'toScreen' | 'time' | 'touch' | 'scale' | 'toWorld' | 'elevationDeg' |
  'say' | 'arena' | 'joystick' | 'keys' | 'input' | 'markers2' | 'paused' | 'session' | 'lan' | 'focusIndex'
>;

/** AU2-8: the guns of your ship: the aim (SHIFT and the mouse, a tap), a double tap, the fire buttons, the settling of the gunners. Every shot is a command to the simulation. */
export class AimControl {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  fireMode: 'aimed' | 'broadside' = 'aimed'; // GN-1: AIMED (a click aims the guns, the default) or BROADSIDE (the old way: a whole side at once)
  // GN-2: the aim. PC: while SHIFT is held the cross follows the mouse; touch: a first tap sets it for AIM_TOUCH_MS, a second tap on it fires.
  aimTouch: { wx: number; wy: number; targetId: number | null; since: number; until: number } | null = null;
  /** GN-3: the guns settling on the current aim (PC: SHIFT held; touch: the tapped aim): 0..1 by `settleStep`, and the aim's last bearing from the bow. */
  aimK = 0;
  private aimRel: number | null = null;
  aimLockPc: number | null = null; // GN-3: PC: the enemy ship under the cursor while SHIFT is held (the aim follows it)
  private restoreElevation: { manualDeg: number; aimDeg: number; tick: number } | null = null; // M4d-8 (A2)
  private aimLogged = 0; // VIL 3: how many LAN shots wrote an AIM line
  aimShowUntil = 0; // UI 4: until when the side aim crosses show after a double tap on the sea (scene clock, ms)
  contactUntil = 0; // M4d-7: until when the fire buttons show (scene clock, ms)

  /** M4d-6: the double tap at screen (x, y): the enemy ship under it, the gun side that points at it, the elevation that reaches it, fire.
   * Audit 5 Dec: no enemy under it on a touch screen = the open sea (show the fire buttons, then fire toward the tap). */
  fireAt(x: number, y: number): void {
    const me = this.sea.ship(this.sea.myId);
    const params = me ? SHIP_CLASSES[me.shipClass] : undefined;
    if (!me || !params || me.sunk || !this.sea.started) return;
    const s = this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom;
    const foes = this.sea.sim.world.ships
      .filter((sh) => sh.id !== this.sea.myId && !sh.sunk && sh.team !== me.team && !sh.abandoned && (this.sea.knownIds.get(sh.id) ?? false))
      .map((sh) => ({ id: sh.id, ...this.sea.toScreen(sh.x, sh.y, s) }));
    const id = shipUnder(x, y, foes);
    const target = id === null ? undefined : this.sea.ship(id);
    const reach = (deg: number): number => gunRange({ ...me, elevationDeg: deg }, params);
    let aimX: number;
    let aimY: number;
    let aimM: number;
    if (target) {
      const distance = Math.hypot(target.x - me.x, target.y - me.y);
      if (distance > reach(GUNS.maxElevationDeg)) return; // out of range: the tap does nothing
      aimX = target.x;
      aimY = target.y;
      aimM = Math.min(distance * AIM_OVERSHOOT, reach(GUNS.maxElevationDeg)); // a little far: more accurate (your tip 4 Dec)
    } else {
      this.aimShowUntil = this.sea.time.now + SEA_TAP_SHOW_SECONDS * 1000; // UI 4: the side crosses show for a while
      // Audit 5 Dec (your rule): on a touch screen a double tap on the open sea first shows the fire buttons for 10 s;
      // while they show, the next one fires the side toward the tap, aimed at that distance (at most the longest shot).
      if (!this.sea.touch) return;
      const now = this.sea.time.now;
      const shown = this.sea.scale.height > PHONE_HEIGHT_MAX || now < this.contactUntil;
      this.contactUntil = Math.max(this.contactUntil, now + SEA_TAP_SHOW_SECONDS * 1000);
      if (seaTapAction(shown) === 'reveal') return;
      const at = this.sea.toWorld(x, y, s);
      aimX = at.x;
      aimY = at.y;
      aimM = Math.min(Math.hypot(aimX - me.x, aimY - me.y), reach(GUNS.maxElevationDeg));
    }
    const sides = (['port', 'starboard', 'bow', 'stern'] as const).filter((side) => gunsOn(params, side) > 0);
    const side = sideToward(me.headingRad, Math.atan2(aimY - me.y, aimX - me.x), sides);
    if (!side) return;
    const deg = elevationForRange(reach, aimM, GUNS.maxElevationDeg);
    // M4d-8 (A2, your rule 5 Dec): the double tap borrows the guns: once the salvo has left, they go back to the angle you set by hand.
    const manual = this.restoreElevation?.manualDeg ?? this.sea.elevationDeg;
    this.sea.elevationDeg = deg;
    this.sea.sim.queueCommand({ type: 'setElevation', shipId: this.sea.myId, valueDeg: deg });
    this.firePlayer(side);
    this.restoreElevation = { manualDeg: manual, aimDeg: deg, tick: this.sea.sim.world.tick };
  }

  /** M4d-8 (A2): after a double-tap salvo has left (no shot of mine is still waiting), set the guns back to the hand-set angle. */
  restoreElevationWhenFired(): void {
    const r = this.restoreElevation;
    if (!r) return;
    const world = this.sea.sim.world;
    if (world.tick <= r.tick + 1 || (world.pendingShots ?? []).some((s) => s.shipId === this.sea.myId)) return;
    this.restoreElevation = null;
    if (this.sea.elevationDeg !== r.aimDeg) return; // you moved the guns yourself meanwhile: keep that
    this.sea.elevationDeg = r.manualDeg;
    this.sea.sim.queueCommand({ type: 'setElevation', shipId: this.sea.myId, valueDeg: r.manualDeg });
  }

  /** GN-1: B (and the pause menu) switch between the aimed fire and the old whole-side broadside. */
  toggleFireMode(): void {
    this.fireMode = this.fireMode === 'aimed' ? 'broadside' : 'aimed';
    this.sea.say(this.fireMode === 'aimed' ? (this.sea.touch ? 'AIMED FIRE: TAP THE SEA' : 'AIMED FIRE: CLICK THE SEA') : this.sea.touch ? 'BROADSIDE: FIRE BUTTONS' : 'BROADSIDE: Q / E / SPACE', true, 2500);
  }

  /** HC-4 (your wish 21 Dec): is a live target (a ship, a monster, a gun of a port or village) on the screen inside this rectangle? */
  targetUnder(r: { x: number; y: number; w: number; h: number }): boolean {
    return this.targetsIn(r) > 0;
  }

  /** HC-5: how many live targets stand in (or within 24 px of) a screen rectangle. */
  targetsIn(r: { x: number; y: number; w: number; h: number }): number {
    const me = this.sea.ship(this.sea.myId);
    if (!me) return 0;
    const s = this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom;
    const world = this.sea.sim.world;
    const pts: { x: number; y: number }[] = world.ships.filter((sh) => sh.id !== this.sea.myId && !sh.sunk && (this.sea.knownIds.get(sh.id) ?? false));
    pts.push(...beastParts(world)); // HYD-1
    for (const port of PORTS) if (Math.abs(port.x - me.x) < 1500 && Math.abs(port.y - me.y) < 1500) for (const gun of port.guns ?? []) pts.push(gun);
    for (const v of world.villages ?? []) if (Math.abs(v.x - me.x) < 1500 && Math.abs(v.y - me.y) < 1500 && villageGunCount(v) > 0) pts.push(...villageGunSpots(v));
    const m = 24;
    const mine = this.sea.toScreen(me.x, me.y, s); // your own ship counts too: a message must not hide her
    pts.push({ x: me.x, y: me.y });
    void mine;
    return pts.filter((q) => {
      const sc = this.sea.toScreen(q.x, q.y, s);
      return sc.x >= r.x - m && sc.x <= r.x + r.w + m && sc.y >= r.y - m && sc.y <= r.y + r.h + m;
    }).length;
  }

  /** GN-2 (touch): the first tap sets the aim (5 s); a tap on the aim fires; a tap elsewhere moves it. */
  touchAimTap(x: number, y: number, second: boolean): void {
    const me = this.sea.ship(this.sea.myId);
    if (!me || me.sunk || !this.sea.started) return;
    const s = this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom;
    const live = this.aimTouch && this.sea.time.now < this.aimTouch.until ? this.aimTouch : null;
    if (live) {
      const at = this.aimTouchWorld(live);
      const sc = this.sea.toScreen(at.x, at.y, s);
      if (second || Math.hypot(sc.x - x, sc.y - y) <= AIM_HIT_PX) {
        if (this.fireAimed(sc.x, sc.y, second, this.aimK, live.targetId, { deliberate: second })) this.aimTouch = null;
        return;
      }
    }
    const at = this.sea.toWorld(x, y, s);
    const foes = this.sea.sim.world.ships
      .filter((sh) => sh.id !== this.sea.myId && !sh.sunk && sh.team !== me.team && !sh.abandoned && (this.sea.knownIds.get(sh.id) ?? false))
      .map((sh) => ({ id: sh.id, ...this.sea.toScreen(sh.x, sh.y, s) }));
    const id = shipUnder(x, y, foes);
    if (id === null && portNear(PORTS, at.x, at.y, 22 / s) >= 0) return; // the port ring has its own tap
    // GN-3: a new aim keeps what the guns had settled, less the swing to the new point (settleStep in updateAimView)
    this.aimTouch = { wx: at.x, wy: at.y, targetId: id, since: this.sea.time.now, until: this.sea.time.now + AIM_TOUCH_MS };
  }

  /** Where the touch aim is now (it follows a locked ship). */
  aimTouchWorld(a: { wx: number; wy: number; targetId: number | null }): { x: number; y: number } {
    const t = a.targetId === null ? undefined : this.sea.ship(a.targetId);
    return t && !t.sunk ? { x: t.x, y: t.y } : { x: a.wx, y: a.wy };
  }

  /** GN-2 / GN-3: each frame: the cross, the arc of the side that serves it, and the scatter ellipse (only while aiming); the guns settle. */
  updateAimView(me: ShipState, params: ShipParams, dtS: number): void {
    const s = this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom;
    let world: { x: number; y: number } | null = null;
    let locked: number | null = null;
    if (this.fireMode === 'aimed' && !this.sea.arena && !me.sunk) {
      if (this.sea.touch) {
        if (this.aimTouch && this.sea.time.now >= this.aimTouch.until) this.aimTouch = null;
        if (this.sea.joystick.helpOn()) {
          world = this.sea.joystick.stickPoint(me); // MOB-3: the joystick's aim: the target and the shift
          locked = world ? this.sea.joystick.stickShip() : null;
        } else if (this.aimTouch) {
          world = this.aimTouchWorld(this.aimTouch);
          locked = this.aimTouch.targetId;
        }
      } else if (this.sea.keys.SHIFT.isDown) {
        // GN-3 (review 19 Dec): the cursor over an enemy locks the aim on her, so tracking a moving ship no longer starts the settling again
        const ptr = this.sea.input.activePointer;
        const foes = this.sea.sim.world.ships
          .filter((sh) => sh.id !== this.sea.myId && !sh.sunk && sh.team !== me.team && !sh.abandoned && (this.sea.knownIds.get(sh.id) ?? false))
          .map((sh) => ({ id: sh.id, ...this.sea.toScreen(sh.x, sh.y, s) }));
        locked = shipUnder(ptr.x, ptr.y, foes);
        const t = locked === null ? undefined : this.sea.ship(locked);
        world = t ? { x: t.x, y: t.y } : this.sea.toWorld(ptr.x, ptr.y, s);
      }
    }
    this.sea.lan.lanClient?.aim(world ? { x: world.x, y: world.y, ...(locked === null ? {} : { targetId: locked }) } : null); // NET-1: the host counts the settling too
    this.aimLockPc = this.sea.touch ? null : locked;
    this.sea.joystick.stickPlan = null;
    if (!world) {
      this.aimK = 0;
      this.aimRel = null;
      return void this.sea.markers2.setAim(null);
    }
    const target = locked === null ? undefined : this.sea.ship(locked);
    const plan = planAimedFire(me, world.x, world.y, target);
    this.sea.joystick.stickPlan = plan;
    const origin = plan.side ? batteryOrigin(me, params, plan.side) : { x: me.x, y: me.y };
    // GN-3: the guns settle by the sim's rule, on the game's time (a pause no longer settles them), and lose it when the aim swings round
    if (plan.side && (plan.reason === 'ok' || plan.reason === 'reload' || plan.reason === 'crew')) {
      const rel = aimBearingRel(me, origin, world.x, world.y);
      this.aimK = settleStep(this.aimK, this.sea.paused ? 0 : dtS * this.sea.joystick.stickSlow(), this.aimRel === null ? 0 : rel - this.aimRel, me);
      this.aimRel = rel;
    } else {
      this.aimK = 0;
      this.aimRel = null;
    }
    const dist = Math.hypot(world.x - origin.x, world.y - origin.y);
    const spread = aimSpread(me, dist, this.aimK, this.sea.sim.world.wind.strength);
    const k = viewJson.landingEllipseSigmas;
    // The guns of a side fire parallel: the strip is as wide as the battery seen from the line of fire (a broadside abeam: the length of its guns).
    const dirRad = Math.atan2(world.y - origin.y, world.x - origin.x);
    let halfStrip = 0;
    let halfDepth = 0;
    if (plan.side && gunsOn(params, plan.side) > 1) {
      const p0 = gunPosition(me, params, plan.side, 0);
      const p1 = gunPosition(me, params, plan.side, gunsOn(params, plan.side) - 1);
      halfStrip = Math.abs((p1.x - p0.x) * Math.sin(dirRad) - (p1.y - p0.y) * Math.cos(dirRad)) / 2;
      halfDepth = Math.abs((p1.x - p0.x) * Math.cos(dirRad) + (p1.y - p0.y) * Math.sin(dirRad)) / 2;
    }
    // GN-2c: on a locked ship, the point the balls fall on (her course x the gunners' share of the lead x the flight time)
    const flight = plan.guns[0]?.seconds;
    const fall = target && flight !== undefined ? { x: world.x + Math.cos(target.headingRad) * target.speed * leadShareOf(me) * flight, y: world.y + Math.sin(target.headingRad) * target.speed * leadShareOf(me) * flight } : undefined;
    const help = this.sea.joystick.helpOn();
    this.sea.markers2.setAim({ ...(help && target ? { from: { x: target.x, y: target.y } } : {}), ...(target && (!help || this.sea.joystick.stick?.held || rakeFrom(me, target) !== null) ? { rake: { headingRad: target.headingRad, end: rakeFrom(me, target) } } : {}), fall, x: world.x, y: world.y, side: plan.side, ok: plan.reason === 'ok', settle: this.aimK, alongM: Math.max(1.5, halfDepth + spread.alongM * k), acrossM: Math.max(1.5, halfStrip + spread.acrossM * k), dirRad });
  }

  /** GN-1: a click (or tap) at screen (x, y): every gun of the side that faces it trains on that point and fires when loaded. */
  /** Returns false when the shot was held back in port water (a plain click there never fires). */
  fireAimed(x: number, y: number, volley: boolean, settle = 1, lockedId: number | null = null, opts: { single?: boolean; deliberate?: boolean } = {}): boolean {
    const me = this.sea.ship(this.sea.myId);
    const params = me ? SHIP_CLASSES[me.shipClass] : undefined;
    if (!me || !params || me.sunk || !this.sea.started) return true;
    const s = this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom;
    const at = this.sea.toWorld(x, y, s);
    // GN-2d (your test 20 Dec: a click on the port ring fired and the port punished you): in port water, yours or the point's, a plain
    // click or tap does not fire. PC: SHIFT + click (or Q / E / Space) fires; touch: a double tap.
    const portWater = (px: number, py: number): boolean => PORTS.some((port) => Math.hypot(port.x - px, port.y - py) <= DAMAGE.port.safeRange);
    if (!opts.deliberate && (portWater(me.x, me.y) || portWater(at.x, at.y))) {
      this.sea.say(this.sea.touch ? 'PORT WATER: DOUBLE TAP TO FIRE' : 'PORT WATER: SHIFT + CLICK TO FIRE', false, 1600);
      return false;
    }
    const foes = this.sea.sim.world.ships
      .filter((sh) => sh.id !== this.sea.myId && !sh.sunk && sh.team !== me.team && !sh.abandoned && (this.sea.knownIds.get(sh.id) ?? false))
      .map((sh) => ({ id: sh.id, ...this.sea.toScreen(sh.x, sh.y, s) }));
    const id = lockedId ?? shipUnder(x, y, foes);
    const target = id === null ? undefined : this.sea.ship(id);
    // A click right on a port (its mark) opens the port card (tapPortRing): it does not fire, unless an enemy ship is under it.
    if (!target && portNear(PORTS, at.x, at.y, 22 / s) >= 0) return true;
    const plan = planAimedFire(me, target ? target.x : at.x, target ? target.y : at.y, target);
    if (plan.reason !== 'ok') {
      const why = plan.reason === 'arc' ? 'OUT OF ARC: TURN THE SHIP' : plan.reason === 'range' ? 'OUT OF RANGE' : plan.reason === 'crew' ? 'NO GUNNERS ON THAT SIDE' : 'RELOADING';
      this.sea.say(why, false, 1200);
      this.sea.markers2.addRefusal(at.x, at.y, 0.9); // GN-1b: a red cross where you clicked, so a refusal is never silent
      if (this.aimLogged < 60) {
        this.aimLogged++;
        this.sea.session.battleLog.add(this.sea.sim.world.tick * STEP_SECONDS, `AIM REFUSED: ${plan.reason} at (${Math.round(at.x)}, ${Math.round(at.y)}), ${Math.round(Math.hypot(at.x - me.x, at.y - me.y))} m from ship ${me.id}, side ${plan.side ?? 'none'}`);
      }
      return true;
    }
    this.sea.sim.queueCommand({ type: 'fireAt', ...(opts.single ? { single: true } : {}), shipId: this.sea.myId, x: target ? target.x : at.x, y: target ? target.y : at.y, ...(target ? { targetId: target.id } : {}), ...(volley ? { volley: true } : {}), settle });
    this.sea.markers2.addGhost(target ? target.x : at.x, target ? target.y : at.y, Math.max(...plan.guns.map((gun) => gun.seconds)) + 0.8);
    return true;
  }

  /**
   * HC-2: a fire button of the phone. With a live aim that this side serves, the side fires at it (a settled shot when the guns have settled);
   * otherwise the whole side fires its broadside as before. A button is a deliberate shot (it may fire in port water).
   */
  fireTouchButton(side: Side): void {
    const me = this.sea.ship(this.sea.myId);
    const live = this.aimTouch && this.sea.time.now < this.aimTouch.until ? this.aimTouch : null;
    if (me && live && this.fireMode === 'aimed') {
      const w = this.aimTouchWorld(live);
      const target = live.targetId === null ? undefined : this.sea.ship(live.targetId);
      if (planAimedFire(me, w.x, w.y, target).side === side) {
        const sc = this.sea.toScreen(w.x, w.y, this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom);
        if (this.fireAimed(sc.x, sc.y, false, this.aimK, live.targetId, { deliberate: true })) this.aimTouch = null;
        return;
      }
    }
    this.firePlayer(side);
  }

  firePlayer(side: Side): void {
    const me = this.sea.ship(this.sea.myId);
    const params = me ? SHIP_CLASSES[me.shipClass] : undefined;
    // M3 step 7f: no training: the bow chaser fires dead ahead, you aim by turning the ship.
    const trainDeg = 0;
    this.sea.sim.queueCommand({ type: 'fire', shipId: this.sea.myId, side });
    if (!me || !params || me.sunk || reloadLeft(me, side) > 0 || gunsOn(params, side) <= 0) return;
    const p = turnAbout(me, predictLanding(me, params, side, STEP_SECONDS), trainDeg);
    this.sea.markers2.addGhost(p.x, p.y, predictLanding(me, params, side, STEP_SECONDS).seconds + 0.8);
    // 11 Dec (your test: "no aim marks when I fire in multiplayer"): a LAN page writes what it drew, so the next log shows why.
    if (this.sea.lan.lanClient && this.aimLogged < 40) {
      this.aimLogged++;
      const foes = this.sea.sim.world.ships.filter((sh) => sh.team !== me.team && !sh.abandoned && !sh.sunk && Math.hypot(sh.x - me.x, sh.y - me.y) <= viewJson.sideMarkerRangeM).length;
      this.sea.session.battleLog.add(this.sea.sim.world.tick * STEP_SECONDS, `AIM: ${side} fired from ship ${me.id} (team ${me.team}), cross at (${Math.round(p.x)}, ${Math.round(p.y)}), crosses alive ${this.sea.markers2.ghostCount()}, foes within ${viewJson.sideMarkerRangeM} m ${foes} (side marks ${foes > 0 || this.sea.time.now < this.aimShowUntil ? 'on' : 'off'}), focus ship ${this.sea.sim.world.ships[this.sea.focusIndex]?.id}`);
    }
  }
}
