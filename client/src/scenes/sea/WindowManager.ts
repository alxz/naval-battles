import type { Rect } from '../../view/hudLayout';

/**
 * AU2-4: the one list of the windows of the sea scene.
 *
 * Before, about thirty places of SeaScene each wrote their own list "is the chart open, or the tavern, or the card ...";
 * a new window had to be added to every one of them, and a forgotten one was a bug (a click went through a window, ESC paused under it).
 * Now a window says ONCE what kind it is, and a place asks for kinds: `windows.any('fight', 'house')`.
 *
 * A new window: one `add` in SeaScene.listWindows(). Its place in the list = its turn for ESC (the first open one closes).
 */
export type WindowKind =
  | 'menu' // the menu of a touch screen
  | 'card' // a picture card in the middle: the legend, a job, the Drowned
  | 'toast' // a game message that waits for a tap
  | 'house' // covers the screen and Solo stands still: the tavern, the shipyard, the governor, the captain, the dice, an incident
  | 'port' // the port card
  | 'ship' // what is aboard (I)
  | 'list' // MESSAGES and GOALS
  | 'target' // what is known of the ship on the target card
  | 'orders' // the helmsman's standing orders
  | 'chart'
  | 'fight' // the whole screen of a boarding or of a village
  | 'banner' // the end of a battle
  | 'alarm' // FIX-2: the card of an attack on your village (the sea goes on under it)
  | 'results' // the results of the arena
  | 'controls' // where the touch buttons stand
  | 'language' // L10N-1: English, Russian, French
  | 'pause';

export interface SeaWindow {
  kind: WindowKind;
  isOpen(): boolean;
  /** ESC on it: close it, or one step back inside it. Without it ESC passes to the next open window. */
  back?(): void;
  /** Its rectangle on the screen while it is up: a click there is never a click on the sea. */
  bounds?(): Rect | null;
}

export class WindowManager {
  private readonly windows: SeaWindow[] = [];

  add(...windows: SeaWindow[]): void {
    this.windows.push(...windows);
  }

  /** The scene starts again: the old windows are gone. */
  clear(): void {
    this.windows.length = 0;
  }

  /** Is a window of one of these kinds open? */
  any(...kinds: WindowKind[]): boolean {
    return this.windows.some((w) => kinds.includes(w.kind) && w.isOpen());
  }

  /** ESC: the first open window that knows a way back takes it. False: none was open. */
  back(): boolean {
    const top = this.windows.find((w) => w.back !== undefined && w.isOpen());
    top?.back?.();
    return top !== undefined;
  }

  /** The rectangles of the windows that are up now. */
  bounds(...kinds: WindowKind[]): Rect[] {
    return this.windows.filter((w) => kinds.length === 0 || kinds.includes(w.kind)).flatMap((w) => w.bounds?.() ?? []);
  }
}
