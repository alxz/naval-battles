import type Phaser from 'phaser';
import type { ShipState, SquadOrder } from '../../sim/types';
import { matesOf } from '../../sim/squadList';
import { helmPadLayout } from '../../view/helmPad';
import { hudLayout } from '../../view/hudLayout';
import { mateCard, mateCardLayout } from '../../view/mateCard';
import { askOrder, orderNow, squadPadLayout } from '../../view/squadPad';
import { matePlates } from '../../view/squadView';
import { MateWindow } from '../MateWindow';
import { SquadPad } from '../SquadPad';
import type { SeaScene } from '../SeaScene';

/** What this part takes from the scene. */
type Sea = Pick<SeaScene, 'sim' | 'myId' | 'ship' | 'signTarget' | 'say' | 'scale' | 'touch' | 'hud' | 'time' | 'mapBigUntil' | 'look' | 'windows' | 'helmPadOpen'> & Phaser.Scene;

const WARNED_MS = 5000;

/** CR-4b: the companion of a career on the screen: her plate, his orders, her card. */
export class SquadControl {
  private readonly sea: Sea;
  private pad!: SquadPad;
  card!: MateWindow;
  private warned: { id: number; until: number } | null = null; // the peaceful ship he was asked about

  constructor(sea: Sea) {
    this.sea = sea;
  }

  create(): void {
    this.warned = null;
    this.pad = new SquadPad(this.sea, { onPlate: (id) => this.card.toggle(id), onOrder: (o) => void this.order(o) });
    this.card = new MateWindow(this.sea, {
      onOrder: (o) => void this.order(o),
      onMen: (mateId, men) => this.sea.sim.queueCommand({ type: 'squadMen', shipId: this.sea.myId, mateId, men }),
      onLeave: (mateId, how) => this.sea.sim.queueCommand({ type: 'squadLeave', shipId: this.sea.myId, mateId, how }),
    });
  }

  /** A button or a key. False: he has no companion (the key may mean something else then). */
  order(order: SquadOrder): boolean {
    const me = this.sea.ship(this.sea.myId);
    if (!me || me.sunk || this.sea.windows.any('fight', 'chart', 'house', 'port')) return false;
    const answer = askOrder(this.sea.sim.world, me, order, this.sea.signTarget, this.warned && this.sea.time.now < this.warned.until ? this.warned.id : null);
    if (!answer) return false;
    this.warned = answer.warned === undefined ? null : { id: answer.warned, until: this.sea.time.now + WARNED_MS };
    if (answer.command) this.sea.sim.queueCommand(answer.command);
    this.sea.say(answer.words, answer.good, answer.warned === undefined ? 2500 : WARNED_MS);
    return true;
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
  }

  bounds(): ReturnType<SquadPad['bounds']> {
    return this.pad.bounds();
  }

  /** Every frame. `covered`: a window has the screen. */
  step(me: ShipState, covered: boolean): void {
    const { width, height } = this.sea.scale;
    const touch = this.sea.touch !== null;
    const world = this.sea.sim.world;
    const l = hudLayout(width, height, touch, this.sea.hud.isShipOpen());
    const hidden = covered || me.sunk || this.sea.mapBigUntil > this.sea.time.now;
    const plates = hidden ? [] : matePlates(world, me, l, touch);
    const pad = plates.length === 0 || (touch && (!this.sea.look.guns || this.sea.helmPadOpen())) ? null : squadPadLayout(width, height, touch, l, touch ? helmPadLayout(width, height, touch, l) : null);
    this.pad.update(plates, pad, orderNow(world));
    const mate = this.card.isOpen() ? matesOf(world).find((s) => s.id === this.card.shipId) : undefined;
    if (!mate || covered || me.sunk) return this.card.close();
    this.card.show(mateCardLayout(width, height, touch, plates[plates.length - 1]?.r.y ?? l.minimap.y), mateCard(world, me, mate), orderNow(world));
  }
}
