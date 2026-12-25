import type Phaser from 'phaser';
import type { SimEvent } from '../sim/types';
import type { AssaultView } from '../view/assaultView';
import type { HomeView } from '../view/homeView';
import { AssaultField } from './AssaultField';
import { AssaultScreen } from './AssaultScreen';
import type { AssaultScreenHost } from './AssaultScreen';
import { HomeScreen } from './HomeScreen';
import type { HomeScreenHost } from './HomeScreen';

export type VillageScreenHost = AssaultScreenHost & HomeScreenHost;
export type VillageKey = 'enter' | 'esc' | 'left' | 'right' | 'left10' | 'right10' | 'rush' | 'volley' | 'hold';

/**
 * The village screens, after your boats reach a village. Solo stands still while they are open; in a LAN game the sea goes on.
 *   a village not yours: the battle for three roads (scenes/AssaultScreen.ts)
 *   your village: the garrison and the guard (scenes/HomeScreen.ts)
 * Both show the same field, so after a victory the battlefield stays and your men go to their posts.
 */
export class VillageScreen {
  private readonly assault: AssaultScreen;
  private readonly home: HomeScreen;

  constructor(scene: Phaser.Scene, touch: boolean, host: VillageScreenHost) {
    const field = new AssaultField(scene, 206);
    this.assault = new AssaultScreen(scene, field, host);
    this.home = new HomeScreen(scene, field, touch, host);
  }

  isOpen(): boolean {
    return this.assault.isOpen() || this.home.isOpen();
  }

  /** The sea must run although a window is open (Solo). */
  waits(): boolean {
    return this.assault.waits();
  }

  layout(width: number, height: number): void {
    this.assault.layout(width, height);
    this.home.layout(width, height);
  }

  onEvent(e: SimEvent, myId: number): void {
    this.assault.onEvent(e, myId);
    this.home.onEvent(e, myId);
  }

  /** Every frame: the newest numbers (both null = the landing is over). */
  update(home: HomeView | null, battle: AssaultView | null, seconds: number, lan: boolean): void {
    this.assault.update(battle, seconds, lan);
    this.home.update(this.assault.isOpen() ? null : home, seconds, lan);
  }

  key(k: VillageKey): void {
    if (this.assault.isOpen()) this.assault.key(k);
    else this.home.key(k);
  }
}
