// SO-1: the words of the standing orders window (pure, no Phaser; drawn by scenes/OrdersWindow.ts), and the captain's choice kept in the browser.
import { cleanOrders, ORDER_CHOICES, ORDER_PRESETS, presetOf } from '../sim/orders';
import type { OrderPreset } from '../sim/orders';
import type { MeetKind, StandingOrders } from '../sim/types';

export type Orders = Omit<StandingOrders, 'shipId'>;

export interface OrderButton {
  /** What a press makes of the orders. */
  next: Orders;
  label: string;
  on: boolean;
}

export interface OrderRow {
  label: string;
  buttons: OrderButton[];
}

const ACT_WORDS = { go: 'GO ON', evade: 'EVADE', stop: 'STOP, BELL' } as const;
const KIND_WORDS: Record<MeetKind, string> = { merchant: 'MERCHANT', warship: 'FOREIGN WARSHIP', pirate: 'PIRATE, RENEGADE', legend: 'LEGEND' };
const PRESET_WORDS: Record<OrderPreset, string> = { careful: 'CAREFUL', route: 'KEEP THE ROUTE', hunter: 'HUNTER' };

/** The three ready sets on top. */
export function presetButtons(o: Orders): OrderButton[] {
  const now = presetOf(o);
  return (['careful', 'route', 'hunter'] as const).map((k) => ({ label: PRESET_WORDS[k], on: now === k, next: { ...ORDER_PRESETS[k] } }));
}

/** The table: four meetings at sea, the villages, the tick for the friends. */
export function orderRows(o: Orders): OrderRow[] {
  const rows: OrderRow[] = (['merchant', 'warship', 'pirate', 'legend'] as const).map((kind) => ({
    label: KIND_WORDS[kind],
    buttons: ORDER_CHOICES[kind].map((act) => ({ label: ACT_WORDS[act], on: o[kind] === act, next: { ...o, [kind]: act } })),
  }));
  rows.push({
    label: 'VILLAGE THAT FIRES',
    buttons: [
      { label: 'GO ON', on: o.village === 'go', next: { ...o, village: 'go' } },
      { label: 'GO ROUND', on: o.village === 'round', next: { ...o, village: 'round' } },
    ],
  });
  rows.push({
    label: 'CALL THE FRIENDS',
    buttons: [
      { label: 'NO', on: !o.friends, next: { ...o, friends: false } },
      { label: 'YES', on: o.friends, next: { ...o, friends: true } },
    ],
  });
  return rows;
}

export const ORDER_NOTES = ['HE OBEYS ON A ROUTE FROM THE CHART.', 'YOUR HAND ON THE HELM ENDS IT.'] as const;

const KEY = 'naval.orders';

export function loadOrders(): Orders {
  try {
    return cleanOrders(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return cleanOrders(null);
  }
}

export function saveOrders(o: Orders): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(o));
  } catch {
    // kept for this visit only
  }
}

/** Do two tables say the same? (`a` may carry the ship's number.) */
export function sameOrders(a: Orders | null, b: Orders): boolean {
  return !!a && a.merchant === b.merchant && a.warship === b.warship && a.pirate === b.pirate && a.legend === b.legend && a.village === b.village && a.friends === b.friends;
}

export interface OrdersLayout {
  x: number;
  y: number;
  w: number;
  h: number;
  presetY: number;
  rowsY: number;
  rowH: number;
  buttonH: number;
  labelW: number;
  presetW: number;
  /** The width of one button of a row (every row has room for three). */
  buttonW: number;
}

const PAD = 14;

/** Where everything stands: one size for a computer, taller rows for fingers. */
export function ordersLayout(width: number, height: number, touch: boolean): OrdersLayout {
  const rowH = touch ? (height < 246 ? 24 : 25) : 20;
  const w = Math.min(width - 8, 372);
  const labelW = 128;
  const rowsY = touch ? 62 : 60;
  const h = rowsY + 6 * rowH + (touch ? 28 : 32);
  return {
    x: Math.round((width - w) / 2),
    y: Math.max(1, Math.round((height - h) / 2)),
    w,
    h,
    presetY: touch ? 31 : 32,
    rowsY,
    rowH,
    buttonH: rowH - 4,
    labelW,
    presetW: Math.floor((w - 2 * PAD - 8) / 3),
    buttonW: Math.floor((w - 2 * PAD - labelW - 8) / 3),
  };
}
