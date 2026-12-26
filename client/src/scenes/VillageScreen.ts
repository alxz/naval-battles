import type Phaser from 'phaser';
import type { SimEvent } from '../sim/types';
import type { AssaultView } from '../view/assaultView';
import type { HomeView } from '../view/homeView';
import { AssaultField } from './AssaultField';
import { AssaultScreen } from './AssaultScreen';
import type { AssaultScreenHost } from './AssaultScreen';
import { HomeScreen } from './HomeScreen';
import type { HomeScreenHost } from './HomeScreen';
import type { WallsView } from '../view/wallsView';
import { WallsScreen } from './WallsScreen';
import type { WallsScreenHost } from './WallsScreen';

export type VillageScreenHost = AssaultScreenHost & HomeScreenHost & WallsScreenHost;
export type VillageKey = 'enter' | 'esc' | 'left' | 'right' | 'left10' | 'right10' | 'rush' | 'volley' | 'hold' | 'quick';

/**
 * The village screens, after your boats reach a village. Solo stands still while they are open; in a LAN game the sea goes on.
 *   a village not yours: the battle for three roads (scenes/AssaultScreen.ts)
 *   your village: the garrison and the guard (scenes/HomeScreen.ts)
 *   your village, and an enemy storms it: the defence from the walls (scenes/WallsScreen.ts, LAN-4)
 * Both show the same field, so after a victory the battlefield stays and your men go to their posts.
 */
export class VillageScreen {
  private readonly assault: AssaultScreen;
  private readonly home: HomeScreen;
  private readonly walls: WallsScreen;

  constructor(scene: Phaser.Scene, touch: boolean, host: VillageScreenHost) {
    const field = new AssaultField(scene, 206);
    this.assault = new AssaultScreen(scene, field, host, touch);
    this.home = new HomeScreen(scene, field, touch, host);
    this.walls = new WallsScreen(scene, field, host, touch);
  }

  isOpen(): boolean {
    return this.assault.isOpen() || this.home.isOpen() || this.walls.isOpen();
  }

  /** The sea must run although a window is open (Solo). */
  waits(): boolean {
    return this.assault.waits() || this.walls.isOpen();
  }

  layout(width: number, height: number): void {
    this.assault.layout(width, height);
    this.home.layout(width, height);
    this.walls.layout(width, height);
  }

  onEvent(e: SimEvent, myId: number): void {
    this.assault.onEvent(e, myId);
    this.home.onEvent(e, myId);
    this.walls.onEvent(e);
  }

  /** Every frame: the newest numbers (both null = the landing is over). */
  update(home: HomeView | null, battle: AssaultView | null, walls: WallsView | null, seconds: number, lan: boolean): void {
    if (walls && !this.walls.isOpen()) this.home.update(null, seconds, lan); // one field for all three: the garrison window makes room
    this.walls.update(walls, seconds);
    if (this.walls.isOpen()) return;
    this.assault.update(battle, seconds, lan);
    this.home.update(this.assault.isOpen() ? null : home, seconds, lan);
  }

  key(k: VillageKey): void {
    if (this.walls.isOpen()) this.walls.key(k);
    else if (this.assault.isOpen()) this.assault.key(k);
    else this.home.key(k);
  }
}
