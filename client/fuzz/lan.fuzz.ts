// AU2-2: four captains on a LAN host send random orders, leave and come back. After every step the world must be whole, no step may fail,
// and a page must hold the same ships as the host.
import { expect, it } from 'vitest';
import { CLIENT_COMMANDS, fieldProblem } from '../src/net/commandCheck';
import { HostCore } from '../src/net/lanBattle';
import { RemoteSimulation } from '../src/net/remoteSimulation';
import { PORTS } from '../src/sim/port';
import { createWorld } from '../src/sim/world';
import { MINUTES, SEEDS, Troubles, copy, dice, differences, setDown, troublesOf } from './lib';
import { RARE, fieldsFor } from './orders';

const SIDES = ['spain', 'pirate', 'renegade', 'england'] as const;
const STEPS = 30;

it.each(SEEDS)('LAN, seed %i: random orders leave the world whole', (seed) => {
  const d = dice(seed * 7919);
  const troubles = new Troubles();
  const last: string[] = []; // the last orders, for the report
  const where = (): string => `seed ${seed} tick ${core.world.tick}, after ${last.slice(-5).join(' ; ')}`;
  const core: HostCore = new HostCore({ seed, side: 'navy', nation: 'spain', bots: 25 }, (line) => {
    if (line.includes('STEP ERROR')) troubles.note(line.slice(0, 600), where);
  });
  SIDES.forEach((side, i) => core.join(i + 1, `C${i}`, side));
  const world = core.world;
  const mine = world.captains!.map((c) => c.shipId);
  const page = new RemoteSimulation(createWorld(1), () => undefined);

  const order = (conn: number, me: number): void => {
    const type = d.pick(CLIENT_COMMANDS);
    if (RARE.has(type) && d.yes(0.9)) return;
    const command = { type, shipId: me, ...fieldsFor(type, world, me, d) };
    const problem = fieldProblem(type, command);
    if (problem) return troubles.note(`fuzz/orders.ts makes a wrong order: ${problem}`, () => type);
    last.push(JSON.stringify(command));
    if (last.length > 12) last.shift();
    core.command(conn, command);
  };
  const move = (me: number): void => {
    const ship = world.ships.find((s) => s.id === me)!;
    const busy = world.boardings?.some((b) => b.attackerId === me || b.defenderId === me) || world.landings?.some((l) => l.shipId === me);
    if (ship.sunk || ship.struck || busy) return;
    const k = d.next();
    const village = d.pick(world.villages!);
    const other = d.pick(world.ships.filter((s) => !s.sunk && s.id !== me));
    setDown(ship, k < 0.35 ? { x: village.pierX, y: village.pierY } : k < 0.65 ? d.pick(PORTS) : { x: other.x + 30, y: other.y + 10 }, d);
  };

  for (let t = 0; t < MINUTES * 60 * STEPS; t++) {
    if (t % 5 === 0) mine.forEach((me, i) => order(i + 1, me));
    if (t % (15 * STEPS) === 0) mine.forEach(move);
    if (t % (300 * STEPS) === 150 * STEPS) {
      const i = d.int(4);
      core.leave(i + 1);
      if (d.yes()) core.step();
      core.join(i + 1, `C${i}`, d.yes(0.8) ? d.pick(SIDES) : undefined);
    }
    core.step();
    if (t % 3 === 0) for (const what of troublesOf(world)) troubles.note(what, where);
    if (t % STEPS === 0) page.receive(JSON.parse(core.snapshot()) as Parameters<RemoteSimulation['receive']>[0]);
    if (t % (30 * STEPS) === 0) {
      const whole = JSON.parse(core.fullSnapshot()) as { world: { ships: unknown } };
      const wrong = differences(copy(page.world.ships), whole.world.ships);
      if (wrong.length > 0) troubles.note(`the page holds another world: ${wrong.join(', ')}`, where);
    }
  }
  expect(troubles.text()).toBe('');
});
