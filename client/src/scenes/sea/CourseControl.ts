import { villageGunSpots } from '../../sim/villageGuns';
import { PORTS } from '../../sim/port';
import { holdDoes } from '../../view/touchHelm';
import { planAimedFire } from '../../sim/aim';
import { shipUnder, DOUBLE_TAP_SECONDS, COURSE_PRESS_SLOP_PX, COURSE_PRESS_SECONDS } from '../../view/doubleTap';
import { contactOf } from '../../sim/perception';
import { classWords } from '../../view/targetInfo';
import type { HelmOrder } from '../../view/helmPad';
import { canManoeuvre } from '../../sim/manoeuvre';
import { routeOf, withPoint } from '../../sim/autopilot';
import { clipPolyline, routePolyline } from '../../view/routePath';
import viewJson from '../../data/view.json';
import { villageGunCount } from '../../sim/villages';
import type { ShipState } from '../../sim/types';
import { beastParts } from '../../view/hydraShape';
import { LONG_PRESS_SECONDS } from '../../view/ammoMenu';
import { loadClickMode, clickIntent } from '../../view/clickIntent';
import type { ClickMode, ClickTarget, ClickIntent } from '../../view/clickIntent';
import { AIM_HIT_PX } from './AimControl';
import type { SeaScene } from '../SeaScene';

// HC-1: the course cursor: a small ship's wheel (SVG), its hot spot in the middle
const COURSE_CURSOR = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><g fill="none" stroke="#0b2233" stroke-width="4"><circle cx="12" cy="12" r="6"/><path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19"/></g><g fill="none" stroke="#e8d49a" stroke-width="2"><circle cx="12" cy="12" r="6"/><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/></g></svg>')}") 12 12, pointer`;

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'ship' | 'myId' | 'panel' | 'shownZoom' | 'sim' | 'knownIds' | 'toScreen' | 'started' | 'toWorld' | 'touch' | 'aim' | 'time' | 'houses' | 'keys' |
  'chartState' | 'markers2' | 'say' | 'noteTouch' | 'arena' | 'paused' | 'ended' | 'signTarget' | 'chart' | 'scale' | 'windows' | 'input' | 'modHeld' |
  'cursorNow' | 'ammoMenu' | 'screenMode' | 'routeAskedAt'
>;

/** AU2-8: a click on the sea as an order to the helm (HC-1): what lies under the click, a course, a chase of an enemy ship, the long press of a phone. */
export class CourseControl {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  chase: { id: number; sentAt: number; lastAt: number } | null = null; // HC-5: following an enemy ship (client side: a new course every half second)
  /** HC-1 (your idea 20 Dec): a click on the sea steers (course) or fires (GN); kept in the browser. */
  clickMode: ClickMode = loadClickMode();
  /** HC-1: a course waits a double-click's time (the second click of a double fires and cancels it). */
  pendingCourse: { at: number; headingRad: number; x: number; y: number } | null = null;
  seaPress: { x: number; y: number; at: number } | null = null; // HC-6: a finger held on free sea = a course (phone)
  shipPress: { x: number; y: number; at: number } | null = null; // GN-2d: a finger held on your own ship (the shot menu)

  /** HC-1: what lies under a screen point that a click could mean: an enemy ship, a friend, a shore or village gun, a legend. */
  clickTarget(x: number, y: number): ClickTarget {
    const me = this.sea.ship(this.sea.myId);
    if (!me) return null;
    const s = this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom;
    const world = this.sea.sim.world;
    const ships = world.ships.filter((sh) => sh.id !== this.sea.myId && !sh.sunk && (this.sea.knownIds.get(sh.id) ?? false));
    const id = shipUnder(x, y, ships.map((sh) => ({ id: sh.id, ...this.sea.toScreen(sh.x, sh.y, s) })));
    const ship = id === null ? undefined : this.sea.ship(id);
    if (ship) return ship.team === me.team && !ship.abandoned ? { kind: 'ally', id: ship.id, x: ship.x, y: ship.y } : { kind: 'foe', id: ship.id, x: ship.x, y: ship.y };
    const things: { x: number; y: number }[] = beastParts(world); // HYD-1
    for (const port of PORTS) if (Math.abs(port.x - me.x) < 1500 && Math.abs(port.y - me.y) < 1500) for (const gun of port.guns ?? []) things.push(gun);
    for (const v of world.villages ?? []) if (Math.abs(v.x - me.x) < 1500 && Math.abs(v.y - me.y) < 1500 && villageGunCount(v) > 0) things.push(...villageGunSpots(v));
    let best: { x: number; y: number } | null = null;
    let bestD = 24;
    for (const t of things) {
      const sc = this.sea.toScreen(t.x, t.y, s);
      const d = Math.hypot(sc.x - x, sc.y - y);
      if (d <= bestD) {
        best = t;
        bestD = d;
      }
    }
    return best ? { kind: 'thing', x: best.x, y: best.y } : null;
  }

  /** HC-1: what a click at (x, y) would do now: the target under it and the intent (also for the cursor). */
  private clickPlan(x: number, y: number): { target: ClickTarget; intent: ClickIntent } {
    const me = this.sea.ship(this.sea.myId);
    const target = this.clickTarget(x, y);
    if (!me || !target) return { target, intent: 'course' };
    const foe = target.kind === 'foe' ? this.sea.ship(target.id) : undefined;
    const reason = target.kind === 'ally' ? null : planAimedFire(me, target.x, target.y, foe).reason;
    return { target, intent: clickIntent(target, reason) };
  }

  /**
   * HC-1 (your idea 20 Dec): a click or tap when the click steers. Open sea: a course that way (after a double-click's wait); an enemy, gun or
   * legend the guns reach: fire (phone: the first tap aims, the second fires); out of reach, or a friend: a course towards it; a double click
   * or tap: fire at the point. A port mark opens its card (on release) and does not steer.
   */
  courseClick(x: number, y: number, second: boolean, ctrl = false): void {
    const me = this.sea.ship(this.sea.myId);
    if (!me || me.sunk || !this.sea.started) return;
    const s = this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom;
    const at = this.sea.toWorld(x, y, s);
    if (second) {
      this.pendingCourse = null;
      if (this.sea.touch) {
        const live = this.sea.aim.aimTouch && this.sea.time.now < this.sea.aim.aimTouch.until ? this.sea.aim.aimTouch : null;
        if (live) {
          const sc = this.sea.toScreen(this.sea.aim.aimTouchWorld(live).x, this.sea.aim.aimTouchWorld(live).y, s);
          if (this.sea.aim.fireAimed(sc.x, sc.y, true, this.sea.aim.aimK, live.targetId, { deliberate: true })) this.sea.aim.aimTouch = null;
          return;
        }
      }
      const t = this.clickTarget(x, y);
      this.sea.aim.fireAimed(x, y, true, 0, t && t.kind === 'foe' ? t.id : null, { deliberate: true });
      return;
    }
    if (this.sea.houses.portAt(at.x, at.y, s) >= 0) return; // the port's buoy or town: its card opens on release (HC-4)
    if (this.sea.touch) {
      // a tap on the live aim fires it (as before)
      const live = this.sea.aim.aimTouch && this.sea.time.now < this.sea.aim.aimTouch.until ? this.sea.aim.aimTouch : null;
      if (live) {
        const w = this.sea.aim.aimTouchWorld(live);
        const sc = this.sea.toScreen(w.x, w.y, s);
        if (Math.hypot(sc.x - x, sc.y - y) <= AIM_HIT_PX) return void this.sea.aim.touchAimTap(x, y, false);
      }
    }
    const { target, intent } = this.clickPlan(x, y);
    // HC-4 (your wish 21 Dec): on a computer a course needs CTRL + click; a plain click only fires at what the guns reach (a double click, SHIFT, the right button as before)
    const chaseIt = target?.kind === 'foe' && (intent === 'courseToTarget' || (ctrl && intent === 'fire')); // HC-5: a click on an enemy the guns do not reach (or CTRL + click on any enemy) is a CHASE
    if (chaseIt && target?.kind === 'foe') return void this.startChase(target.id);
    if (!this.sea.touch && !ctrl && intent !== 'fire') return;
    if (intent === 'fire' && (this.sea.touch || !ctrl)) {
      if (this.sea.touch) this.sea.aim.touchAimTap(x, y, false); // the phone: the first tap on a target aims (the cross follows her), the second fires
      else this.sea.aim.fireAimed(x, y, false, 0, target && target.kind === 'foe' ? target.id : null);
      return;
    }
    if (!this.sea.touch && ctrl && !target) {
      // HC-5 (your wish 21 Dec): CTRL + click sets a route point, the helmsman goes round land; CTRL + SHIFT + click adds a point (up to four, a fifth wipes the oldest)
      this.chase = null;
      const old = routeOf(this.sea.sim.world, this.sea.myId);
      const points = this.sea.keys.SHIFT.isDown && old && old.points.length > 0 ? withPoint(old.points, at) : [{ x: at.x, y: at.y }];
      this.pendingCourse = null;
      this.sea.sim.queueCommand({ type: 'setRoute', shipId: this.sea.myId, points, known: [...this.sea.chartState.known] });
      this.sea.markers2.clearCourseMark();
      if (me.speed < 0.3 && me.sailLevel < 0.05) this.sea.say('NO WAY ON: SET SAIL', false, 1800);
      return;
    }
    const goal = (intent === 'courseToTarget' || (ctrl && intent === 'fire')) && target ? target : at;
    const headingRad = Math.atan2(goal.y - me.y, goal.x - me.x);
    this.pendingCourse = { at: this.sea.time.now + (this.sea.touch ? DOUBLE_TAP_SECONDS * 1000 : 0), headingRad, x: goal.x, y: goal.y }; // a computer: CTRL + click goes at once (no double click to wait for)
  }

  startChase(id: number): void {
    const foe = this.sea.ship(id);
    if (!foe || foe.sunk) return;
    const mine = this.sea.ship(this.sea.myId);
    if (this.sea.touch && mine && Math.hypot(foe.x - mine.x, foe.y - mine.y) <= viewJson.touchHelm.chaseEndM) return void this.sea.say('TOO CLOSE TO CHASE', false, 1800);
    this.sea.noteTouch(`chase ship ${id}`);
    this.pendingCourse = null;
    this.chase = { id, sentAt: this.sea.time.now, lastAt: -1e9 };
    const seenAs = contactOf(this.sea.sim.world, this.sea.myId, id);
    this.sea.say(`CHASING THE ${(seenAs?.nation && foe.name ? foe.name : classWords({ shipClass: foe.shipClass, best: seenAs?.level ?? 1 })).toUpperCase()}: STEER TO STOP`, false, 2200);
    this.stepChase();
  }

  /** ST-3: an order to the helmsman about the enemy on the target card (or the one he is busy with). */
  orderHelm(order: HelmOrder): void {
    const me = this.sea.ship(this.sea.myId);
    if (!this.sea.started || this.sea.arena || this.sea.paused || this.sea.ended || !me || me.sunk) return;
    const man = routeOf(this.sea.sim.world, this.sea.myId)?.man;
    if (order === 'off') {
      if (man) this.sea.sim.queueCommand({ type: 'setRudder', shipId: this.sea.myId, value: 0 });
      return;
    }
    const targetId = this.sea.signTarget ?? man?.targetId ?? null;
    const foe = targetId === null ? undefined : this.sea.ship(targetId);
    if (!foe || !canManoeuvre(this.sea.sim.world, me, foe)) return void this.sea.say('NO ENEMY TO STEER BY', false, 1500);
    this.chase = null;
    this.pendingCourse = null;
    this.sea.noteTouch(`helm: ${order} against ship ${foe.id}`);
    this.sea.sim.queueCommand({ type: 'manoeuvre', shipId: this.sea.myId, order, targetId: foe.id });
  }

  private stepChase(): void {
    const c = this.chase;
    const me = this.sea.ship(this.sea.myId);
    if (!c || !me) return;
    const foe = this.sea.ship(c.id);
    const route = routeOf(this.sea.sim.world, this.sea.myId);
    if (me.sunk || !foe || foe.sunk || !(this.sea.knownIds.get(foe.id) ?? false)) {
      this.chase = null;
      if (!me.sunk) this.sea.say('CHASE ENDED', false, 1500);
      return;
    }
    if (this.sea.time.now - c.sentAt > 600 && route?.course === undefined) return void (this.chase = null); // the rudder, the chart or a route took the helm back
    if (this.sea.touch && Math.hypot(foe.x - me.x, foe.y - me.y) <= viewJson.touchHelm.chaseEndM) {
      this.chase = null; // MOB-2 (your test 26 Dec): near her the helm is yours: nothing turns the ship while you aim
      this.sea.noteTouch(`the chase ends near ship ${c.id}`);
      return void this.sea.say('CLOSE: THE HELM IS YOURS', false, 2200);
    }
    if (this.sea.time.now - c.lastAt < 500) return;
    c.lastAt = this.sea.time.now;
    const dist = Math.hypot(foe.x - me.x, foe.y - me.y);
    const lead = Math.min(dist / Math.max(4, me.speed), 10) * 0.7; // seconds ahead
    const gx = foe.x + Math.cos(foe.headingRad) * foe.speed * lead;
    const gy = foe.y + Math.sin(foe.headingRad) * foe.speed * lead;
    const heading = Math.atan2(gy - me.y, gx - me.x);
    const cur = route?.course;
    if (cur !== undefined && Math.abs(Math.atan2(Math.sin(heading - cur), Math.cos(heading - cur))) < 0.04) return;
    this.sea.sim.queueCommand({ type: 'setCourse', shipId: this.sea.myId, headingRad: heading });
    c.sentAt = this.sea.time.now;
  }

  /** HC-1: each frame: a course whose double-click wait is over goes to the helmsman; the course line and the cursor. */
  stepCourse(me: ShipState): void {
    const pc = this.pendingCourse;
    if (pc && this.sea.time.now >= pc.at) {
      this.pendingCourse = null;
      this.sea.sim.queueCommand({ type: 'setCourse', shipId: this.sea.myId, headingRad: pc.headingRad });
      this.sea.markers2.markCourse(pc.x, pc.y);
      if (me.speed < 0.3 && me.sailLevel < 0.05) this.sea.say('NO WAY ON: SET SAIL', false, 1800);
    }
    // HC-3 (your wish 21 Dec): the chart owns the helm while it is open: a click not yet sent is dropped, and a route from the chart wipes the old course (line and ring)
    if (this.sea.chart.isOpen() && this.pendingCourse) this.pendingCourse = null;
    if (this.sea.chart.isOpen()) this.chase = null;
    this.stepChase();
    const route = routeOf(this.sea.sim.world, this.sea.myId);
    const hasCourse = route?.course !== undefined && !me.sunk;
    if (!hasCourse) this.sea.markers2.clearCourseMark();
    this.sea.markers2.setCourse(hasCourse ? { x: me.x, y: me.y, headingRad: route!.course! } : null);
    const sc = this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom;
    this.sea.markers2.setRoute(me.sunk || this.sea.arena ? [] : clipPolyline(routePolyline(me, route), Math.hypot(this.sea.scale.width, this.sea.scale.height) / Math.max(sc, 0.01)));
    if (this.sea.touch || this.sea.arena) return;
    // the cursor tells what a click will do: a crosshair = fire, the wheel = a course
    let cursor = 'default';
    const windowOpen = this.sea.windows.any('chart', 'banner', 'fight', 'ship', 'list', 'card') || this.sea.ended;
    if (this.sea.aim.fireMode === 'aimed' && this.sea.started && !this.sea.paused && !me.sunk && !windowOpen) { // HC-3: an open chart or window: the usual arrow
      const p = this.sea.input.activePointer;
      if (this.sea.keys.SHIFT.isDown || this.clickMode === 'fire') cursor = 'crosshair';
      else if (this.sea.modHeld) cursor = COURSE_CURSOR; // HC-4: the wheel only while CTRL is held
      else cursor = this.clickPlan(p.x, p.y).intent === 'fire' ? 'crosshair' : 'default';
    }
    if (cursor !== this.sea.cursorNow) {
      this.sea.cursorNow = cursor;
      this.sea.input.setDefaultCursor(cursor);
    }
  }

  /** GN-2d: is this screen point on your own ship (a finger's width)? */
  onMyShip(x: number, y: number): boolean {
    const me = this.sea.ship(this.sea.myId);
    if (!me || me.sunk) return false;
    const sc = this.sea.toScreen(me.x, me.y, this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom);
    return Math.hypot(sc.x - x, sc.y - y) <= 22;
  }

  openShipAmmoMenu(): void {
    const me = this.sea.ship(this.sea.myId);
    if (!me || !this.sea.ammoMenu) return;
    const sc = this.sea.toScreen(me.x, me.y, this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom);
    this.shipPress = null;
    this.sea.ammoMenu.open({ x: sc.x - 24, y: sc.y - 12, w: 48, h: 48 }, true); // beside the ship, about level with her
  }

  /** GN-2d: each frame: a finger held still on your ship for a long press opens the shot menu. */
  watchShipPress(): void {
    const sp = this.shipPress;
    if (!sp) return;
    const p = this.sea.input.activePointer;
    if (!p.isDown || Math.hypot(p.x - sp.x, p.y - sp.y) > 10) return void (this.shipPress = null);
    if (this.sea.time.now - sp.at >= LONG_PRESS_SECONDS * 1000) this.openShipAmmoMenu();
  }

  /** HC-6: each frame: a finger held still on free sea for COURSE_PRESS_SECONDS sets the course (on an enemy: a chase). */
  watchSeaPress(): void {
    const sp = this.seaPress;
    if (!sp) return;
    const p = this.sea.input.activePointer;
    if (!p.isDown || Math.hypot(p.x - sp.x, p.y - sp.y) > COURSE_PRESS_SLOP_PX || (this.sea.input.pointer1.isDown && this.sea.input.pointer2.isDown) || this.sea.paused || this.sea.chart.isOpen()) return void (this.seaPress = null);
    if (this.sea.time.now - sp.at < COURSE_PRESS_SECONDS * 1000) return;
    this.seaPress = null;
    this.longPressCourse(sp.x, sp.y);
  }

  /** HC-6: the course (or chase) of a long press at screen (x, y). The marker stays on that point. */
  private longPressCourse(x: number, y: number): void {
    const me = this.sea.ship(this.sea.myId);
    if (!me || me.sunk || !this.sea.started) return;
    if (this.sea.touch) {
      const onRoute = (routeOf(this.sea.sim.world, this.sea.myId)?.points.length ?? 0) > 0;
      const does = holdDoes(this.sea.screenMode.mode, this.clickTarget(x, y)?.kind === 'foe', onRoute, (this.sea.time.now - this.sea.routeAskedAt) / 1000, viewJson.touchHelm.askSeconds);
      if (does === 'nothing') return;
      if (does === 'ask') {
        this.sea.routeAskedAt = this.sea.time.now;
        return void this.sea.say('ON ROUTE. HOLD AGAIN TO LEAVE IT', false, viewJson.touchHelm.askSeconds * 1000);
      }
      this.sea.routeAskedAt = -Infinity;
      this.sea.noteTouch(`course to (${Math.round(this.sea.toWorld(x, y, this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom).x)}, ${Math.round(this.sea.toWorld(x, y, this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom).y)})${onRoute ? ', the route is left' : ''}`);
    }
    const s = this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom;
    const at = this.sea.toWorld(x, y, s);
    const { target } = this.clickPlan(x, y);
    this.sea.aim.aimTouch = null; // the first touch of the press had set an aim: it is a course now
    if (target?.kind === 'foe') this.startChase(target.id);
    else {
      this.chase = null;
      this.pendingCourse = { at: this.sea.time.now, headingRad: Math.atan2(at.y - me.y, at.x - me.x), x: at.x, y: at.y };
    }
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(15);
  }
}
