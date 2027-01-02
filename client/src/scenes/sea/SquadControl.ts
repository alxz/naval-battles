import type Phaser from 'phaser';
import type { ShipState, SquadOrder } from '../../sim/types';
import { SQUAD } from '../../sim/squad';
import { matesOf } from '../../sim/squadList';
import { helmPadLayout } from '../../view/helmPad';
import { hudLayout } from '../../view/hudLayout';
import type { Rect } from '../../view/hudLayout';
import { mateCard, mateCardLayout } from '../../view/mateCard';
import { TEMPER_SAYS, askOrder, attackTarget, distanceNow, freeOrder, nextDistance, orderNow, squadPadLayout } from '../../view/squadPad';
import type { Aimed } from '../../view/squadPad';
import { mateInFight, matePlates } from '../../view/squadView';
import { DistanceList } from '../DistanceList';
import { MateWindow } from '../MateWindow';
import { SquadPad } from '../SquadPad';
import type { SeaScene } from '../SeaScene';

/** What this part takes from the scene. */
type Sea = Pick<SeaScene, 'sim' | 'myId' | 'ship' | 'signTarget' | 'say' | 'scale' | 'touch' | 'hud' | 'time' | 'mapBigUntil' | 'look' | 'windows' | 'helmPadOpen' | 'session' | 'joystick' | 'aim' | 'course'> & Phaser.Scene;

const WARNED_MS = 5000;

/** CR-4b: the companion of a career on the screen: her plate, his orders, her card. */
export class SquadControl {
  private readonly sea: Sea;
  private pad!: SquadPad;
  private list!: DistanceList;
  card!: MateWindow;
  private inKey = false;
  private warned: { id: number; until: number } | null = null; // the peaceful ship he was asked about

  constructor(sea: Sea) {
    this.sea = sea;
  }

  create(): void {
    this.warned = null;
    this.pad = new SquadPad(this.sea, { onPlate: (id) => this.card.toggle(id), onOrder: (o) => void this.order(o), onHold: (over) => this.openList(over) }, () => this.sea.touch !== null);
    this.list = new DistanceList(this.sea, (m) => {
      if (m === null) this.free();
      else this.order('close', m);
      this.pad.close(); // (the squares of a touch screen have done their work)
    });
    this.card = new MateWindow(this.sea, {
      onOrder: (o) => void this.order(o),
      onHold: (over) => this.openList(over),
      onTemper: (mateId, temper) => {
        this.sea.sim.queueCommand({ type: 'squadTemper', shipId: this.sea.myId, temper, mateId });
        this.sea.say(TEMPER_SAYS[temper], true, 4000);
      },
      onMen: (mateId, men) => this.sea.sim.queueCommand({ type: 'squadMen', shipId: this.sea.myId, mateId, men }),
      onLeave: (mateId, how) => this.sea.sim.queueCommand({ type: 'squadLeave', shipId: this.sea.myId, mateId, how }),
      onSwap: (mateId) => this.sea.session.changeShips(mateId),
    });
  }

  /** CR-4b2: the distances over the button CLOSE; the order itself is given with them. */
  private openList(over: Rect): void {
    this.list.open(over, this.sea.touch !== null);
    if (orderNow(this.sea.sim.world) !== 'close') this.order('close', this.lastDistance());
  }

  /** NAV-2: the distance he chose last (it is kept with the career). */
  private lastDistance(): number {
    return this.sea.sim.world.career?.closeM ?? SQUAD.closeUsualM;
  }

  private free(): void {
    const me = this.sea.ship(this.sea.myId);
    if (!me || orderNow(this.sea.sim.world) === null) return;
    const answer = freeOrder(me);
    this.sea.sim.queueCommand(answer.command!);
    this.sea.say(answer.words, answer.good, 2500);
  }

  /** The key X, a click or a tap on CLOSE: the order at the distance he chose last, and the list; the order stands already: only the list; again while the list is open: the next distance. NAV-2: before, a second press later took the order back, and the third began at 100 m again. */
  private closeKey(): boolean {
    const world = this.sea.sim.world;
    if (this.list.isOpen()) return this.order('close', nextDistance(distanceNow(world)));
    const over = this.card.orderRect ?? this.pad.closeRect() ?? this.pad.plateRect(); // (UI-12: on a quiet sea the orders are put away)
    const given = orderNow(world) === 'close' || this.order('close', this.lastDistance());
    if (given && over) this.list.open(over, this.sea.touch !== null);
    return given;
  }

  /** A button or a key. False: he has no companion (the key may mean something else then). */
  order(order: SquadOrder, distM?: number): boolean {
    if (order === 'close' && distM === undefined && !this.inKey) {
      this.inKey = true;
      const done = this.closeKey();
      this.inKey = false;
      return done;
    }
    const me = this.sea.ship(this.sea.myId);
    if (!me || me.sunk || this.sea.windows.any('fight', 'chart', 'house', 'port')) return false;
    const target = order === 'attack' ? attackTarget(this.sea.sim.world, me, this.sea.signTarget, this.aimed()) : this.sea.signTarget;
    const answer = askOrder(this.sea.sim.world, me, order, target, this.warned && this.sea.time.now < this.warned.until ? this.warned.id : null, distM);
    if (!answer) return false;
    this.warned = answer.warned === undefined ? null : { id: answer.warned, until: this.sea.time.now + WARNED_MS };
    if (answer.command) this.sea.sim.queueCommand(answer.command);
    this.sea.say(answer.words, answer.good, answer.warned === undefined ? 2500 : WARNED_MS);
    return true;
  }

  /** CR-5a: what his finger or his cursor has chosen (not what the game aims at by itself). */
  private aimed(): Aimed {
    const { joystick, aim, course } = this.sea;
    const foe = (id: number | null | undefined): Aimed => (id !== null && id !== undefined && id === this.sea.signTarget ? { ship: id } : {}); // (the card shows it: no friend, no wreck)
    if (course.chase) return foe(course.chase.id);
    if (joystick.helpOn()) return joystick.picked?.kind === 'place' ? { at: joystick.picked } : foe(joystick.picked?.id);
    if (!this.sea.touch) return foe(aim.aimLockPc);
    const live = aim.aimTouch && this.sea.time.now < aim.aimTouch.until ? aim.aimTouch : null;
    return !live ? {} : live.targetId === null ? { at: aim.aimTouchWorld(live) } : foe(live.targetId);
  }

  /** The menu of a touch screen: the card of the first companion. */
  openCard(): void {
    const first = matesOf(this.sea.sim.world)[0];
    if (first && !this.card.isOpen()) this.card.toggle(first.id);
  }

  has(): boolean {
    return matesOf(this.sea.sim.world).length > 0;
  }

  closeSquares(): void {
    this.pad.close();
    this.list.close();
  }

  bounds(): ReturnType<SquadPad['bounds']> {
    return [...this.pad.bounds(), ...this.list.bounds()];
  }

  /** Every frame. `covered`: a window has the screen. */
  step(me: ShipState, covered: boolean): void {
    const { width, height } = this.sea.scale;
    const touch = this.sea.touch !== null;
    const world = this.sea.sim.world;
    const l = hudLayout(width, height, touch, this.sea.hud.isShipOpen());
    const hidden = covered || me.sunk || this.sea.mapBigUntil > this.sea.time.now;
    // UI-12: a computer shows the orders in a fight, yours or hers; on a quiet sea a press on her plate opens the card with them
    const orders = touch ? this.sea.look.guns && !this.sea.helmPadOpen() : this.sea.look.guns || matesOf(world).some((s) => mateInFight(world, s));
    const plates = hidden ? [] : matePlates(world, me, l, touch, { fight: this.sea.look.guns, pad: orders, low: height < 230 });
    const pad = plates.length === 0 || !orders ? null : squadPadLayout(width, height, touch, l, touch ? helmPadLayout(width, height, touch, l) : null);
    this.pad.update(plates, pad, orderNow(world));
    if (hidden || plates.length === 0) this.list.close();
    this.list.update(distanceNow(world));
    const mate = this.card.isOpen() ? matesOf(world).find((s) => s.id === this.card.shipId) : undefined;
    if (!mate || covered || me.sunk) return this.card.close();
    this.card.show(mateCardLayout(width, height, touch, plates[plates.length - 1]?.r.y ?? l.minimap.y), mateCard(world, me, mate), orderNow(world));
  }
}
