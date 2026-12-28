import { friendEnemyFor } from '../../sim/sides';
import { SHIP_CLASSES } from '../../sim/data';
import { circleRudder } from '../../sim/circle';
import type { Circle } from '../../sim/circle';
import type { SeaScene } from '../SeaScene';

const TARGET_ID = 2;

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'ship' | 'myId' | 'sim' | 'panel' | 'arena' | 'lan'
>;

/** AU2-9: the practice ship of the settings panel (M2): put somewhere, sailing a circle or straight on. Not a part of the real game. */
export class TestTarget {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  targetCircle: Circle | null = null; // the circle the moving target sails round

  /** Put the target on your starboard beam, `distance` metres away, parallel to you. */
  placeTarget(distance: number): void {
    const me = this.sea.ship(this.sea.myId);
    if (!me) return;
    const side = me.headingRad + Math.PI / 2; // starboard (clockwise from the bow)
    const x = me.x + Math.cos(side) * distance;
    const y = me.y + Math.sin(side) * distance;
    this.sea.sim.queueCommand({ type: 'placeShip', shipId: TARGET_ID, x, y, headingRad: me.headingRad, shipClass: this.sea.panel.values.targetClass });
    this.targetCircle = this.circleFrom(x, y, me.headingRad);
  }

  /** Put the target `distance` metres to windward of you, heading for you. */
  placeTargetUpwind(distance: number): void {
    const me = this.sea.ship(this.sea.myId);
    if (!me) return;
    const from = this.sea.sim.world.wind.fromRad;
    const x = me.x + Math.cos(from) * distance;
    const y = me.y + Math.sin(from) * distance;
    this.sea.sim.queueCommand({ type: 'placeShip', shipId: TARGET_ID, x, y, headingRad: from + Math.PI, shipClass: this.sea.panel.values.targetClass });
    this.targetCircle = null;
  }

  /**
   * What the target does (panel "behaviour"):
   *   bot     the computer fights you with every enemy ship (sim/bot.ts); the scene only switches it on
   *   circle  it sails slowly round a circle (M2 step 3), steered from here by commands
   *   moored  it lies still
   */
  steerTarget(): void {
    if (this.sea.arena || this.sea.lan.lanClient) return; // the arena's bots steer themselves (sim/arena.ts); in a LAN game the host sails the bots
    const v = this.sea.panel.values;
    const target = this.sea.ship(TARGET_ID);
    const params = target ? SHIP_CLASSES[target.shipClass] : undefined;
    if (!target || !params) return;
    // In "bot" mode the computer sails every enemy ship; in the other modes none.
    if (this.sea.sim.world.fleet && v.targetBehaviour === 'bot') return; // LIFE-1: the fleet looks after its own bots (sim/fleet.ts)
    const myTeam = this.sea.ship(this.sea.myId)?.team ?? 0;
    for (const sh of this.sea.sim.world.ships) {
      if (sh.id === this.sea.myId) continue;
      const bot = this.sea.sim.world.bots.find((b) => b.shipId === sh.id);
      // M4c-1: a friend of your side fights the nearest enemy (not you); it picks a new one when its enemy has gone down.
      if (v.targetBehaviour === 'bot' && sh.team === myTeam && !sh.prizeOf && !sh.sunk) {
        const enemy = bot ? this.sea.ship(bot.enemyId) : undefined;
        if (!bot || !enemy || enemy.sunk) {
          const id = friendEnemyFor(this.sea.sim.world.ships, sh);
          if (id !== null && id !== bot?.enemyId) this.sea.sim.queueCommand({ type: 'setBot', shipId: sh.id, enemyId: id, skilled: !bot });
        }
        continue;
      }
      if ((v.targetBehaviour === 'bot') !== !!bot) {
        this.sea.sim.queueCommand({ type: 'setBot', shipId: sh.id, enemyId: v.targetBehaviour === 'bot' ? this.sea.myId : null, skilled: true });
      }
    }
    if (v.targetBehaviour === 'bot' || target.sunk) return;
    const circling = v.targetBehaviour === 'circle';
    const sails = circling ? v.targetSailsPercent / 100 : 0;
    if (Math.abs(target.sailLevel - sails) > 1e-6) this.sea.sim.queueCommand({ type: 'setSails', shipId: TARGET_ID, value: sails });
    let rudder = 0;
    if (circling) {
      this.targetCircle ??= this.circleFrom(target.x, target.y, target.headingRad);
      rudder = circleRudder(target, params, this.sea.sim.world.wind, this.targetCircle);
    }
    if (Math.abs(target.rudder - rudder) > 0.01) this.sea.sim.queueCommand({ type: 'setRudder', shipId: TARGET_ID, value: rudder });
  }

  /** A circle through (x, y) whose centre lies to the starboard of a ship heading this way. */
  private circleFrom(x: number, y: number, headingRad: number): Circle {
    const r = this.sea.panel.values.targetCircleRadius;
    const side = headingRad + Math.PI / 2;
    return { x: x + Math.cos(side) * r, y: y + Math.sin(side) * r, radiusM: r, tacking: false };
  }

  targetDistance(): number {
    const me = this.sea.ship(this.sea.myId);
    const target = this.sea.ship(TARGET_ID);
    if (!me || !target) return 0;
    return Math.hypot(target.x - me.x, target.y - me.y);
  }
}
