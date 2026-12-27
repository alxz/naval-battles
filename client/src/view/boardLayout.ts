// BS-1b: where everything sits on the new boarding screen. Pure (no Phaser).
//   a computer or tablet   header, the scene, a panel: MEN (three posts), three style cards, four small buttons and READY
//   a phone                a thin header, the scene as big as it can be, one row of six: MEN, three styles, READY, and MENU in the
//                          corner of the scene. MENU and MEN open buttons at the left and right edges of the scene.
import { BIG_HEIGHT } from './boardingLayout';
import type { Rect } from './boardingLayout';

export interface BoardLayout {
  big: boolean;
  header: Rect;
  scene: Rect;
  panel: Rect;
  menLabel: Rect | null; // the word MEN before the posts (a computer)
  posts: Rect[]; // a computer: in the panel; a phone: at the left edge while MEN is open
  aims: Rect[]; // a phone: whom the tops shoot at, at the right edge; a computer: a second press on MASTS instead
  cards: Rect[]; // rush, volley, hold
  ready: Rect;
  men: Rect | null; // a phone: the button that opens the posts
  menu: Rect | null; // a phone
  auto: Rect;
  gold: Rect;
  strike: Rect; // STRIKE or LEAVE
  details: Rect;
  log: Rect;
  sound: Rect;
  labels: Rect;
  letters: Rect; // UI-11: a:A
  // The other pages of the panel.
  sliders: Rect[];
  items: Rect[];
  back: Rect; // DETAILS and GOLD: back to the plan
  sums: Rect[]; // GOLD: the three shares
  offer: Rect;
  pay: Rect; // their demand
  fight: Rect;
  go: Rect; // the end: CONTINUE
  story: Rect; // the end: BATTLE LOG
}

/** n equal boxes in a row with a gap between them (whole pixels; the last one takes the rest). */
export function boxes(n: number, x: number, y: number, w: number, h: number, gap: number): Rect[] {
  const each = Math.floor((w - gap * (n - 1)) / n);
  return Array.from({ length: n }, (_, i) => ({ x: x + i * (each + gap), y, w: i === n - 1 ? w - (n - 1) * (each + gap) : each, h }));
}

function stack(n: number, x: number, y: number, w: number, h: number, gap: number): Rect[] {
  return Array.from({ length: n }, (_, i) => ({ x, y: y + i * (h + gap), w, h }));
}

export function boardLayout(width: number, height: number): BoardLayout {
  const w = Math.floor(width);
  const h = Math.floor(height);
  return h >= BIG_HEIGHT ? bigLayout(w, h) : phoneLayout(w, h);
}

function bigLayout(w: number, h: number): BoardLayout {
  const m = 8;
  const gap = 5;
  const headH = 44;
  const panelH = 111;
  const header = { x: 0, y: 0, w, h: headH };
  const panel = { x: 0, y: h - panelH, w, h: panelH };
  const scene = { x: 0, y: headH, w, h: h - headH - panelH };
  const rightW = Math.min(150, Math.max(118, Math.floor(w * 0.185)));
  const leftW = w - 2 * m - rightW - gap - 2;
  const rx = w - m - rightW;
  const menW = 36;
  const top = panel.y + 6;
  const postH = 28;
  const cardY = top + postH + 6;
  const cardH = h - 7 - cardY;
  const small = [...boxes(2, rx, top, rightW, 20, 4), ...boxes(2, rx, top + 24, rightW, 20, 4)];
  const readyY = top + 49;
  const corner = scene.y + scene.h - 23;
  const back = { x: rx, y: cardY, w: rightW, h: cardH };
  const sumY = top + 18;
  const sumH = h - 7 - sumY;
  return {
    big: true,
    header,
    scene,
    panel,
    menLabel: { x: m, y: top, w: menW - 4, h: postH },
    posts: boxes(3, m + menW, top, leftW - menW, postH, gap),
    aims: [],
    cards: boxes(3, m, cardY, leftW, cardH, gap),
    ready: { x: rx, y: readyY, w: rightW, h: h - 7 - readyY },
    men: null,
    menu: null,
    auto: small[0]!,
    gold: small[1]!,
    strike: small[2]!,
    details: small[3]!,
    log: { x: m, y: corner, w: 22, h: 18 },
    sound: { x: m + 26, y: corner, w: 22, h: 18 },
    labels: { x: m + 52, y: corner, w: 22, h: 18 },
    letters: { x: m + 78, y: corner, w: 45, h: 18 },
    sliders: boxes(4, m, top, w - 2 * m, postH + 4, gap),
    items: boxes(4, m, cardY + 10, leftW, cardH - 10, gap),
    back: { ...back, y: cardY + 10, h: cardH - 10 },
    sums: boxes(3, m, sumY, leftW, sumH, gap),
    offer: { x: rx, y: sumY, w: rightW, h: Math.floor((sumH - 5) * 0.58) },
    pay: { x: Math.floor(w * 0.17), y: panel.y + 30, w: Math.floor(w * 0.36), h: panelH - 50 },
    fight: { x: Math.floor(w * 0.55), y: panel.y + 30, w: Math.floor(w * 0.28), h: panelH - 50 },
    go: { x: Math.floor(w * 0.17), y: panel.y + 30, w: Math.floor(w * 0.36), h: panelH - 50 },
    story: { x: Math.floor(w * 0.55), y: panel.y + 30, w: Math.floor(w * 0.28), h: panelH - 50 },
  };
}

function phoneLayout(w: number, h: number): BoardLayout {
  const m = 4;
  const gap = 4;
  const headH = 20;
  const panelH = 49;
  const header = { x: 0, y: 0, w, h: headH };
  const panel = { x: 0, y: h - panelH, w, h: panelH };
  const scene = { x: 0, y: headH, w, h: h - headH - panelH };
  const y = panel.y + 4;
  const rowH = panelH - 8;
  const sideW = Math.min(60, Math.max(50, Math.floor(w * 0.155))) /* MOB-3b: the orders got the room for one big word */;
  const cardsW = w - 2 * m - 2 * sideW - 2 * gap;
  const edgeW = 52;
  const edgeH = Math.min(38, Math.floor((scene.h - 8 - 2 * 3) / 3));
  const left = stack(3, m, scene.y + 4, edgeW, edgeH, 3);
  const right = stack(3, w - m - edgeW, scene.y + 4, edgeW, edgeH, 3);
  const rx = w - m - sideW;
  const goldW = w - 2 * m - sideW - gap;
  const sumsY = panel.y + 13;
  return {
    big: false,
    header,
    scene,
    panel,
    menLabel: null,
    posts: left,
    aims: [right[0]!, right[1]!],
    cards: boxes(3, m + sideW + gap, y, cardsW, rowH, gap),
    ready: { x: rx, y, w: sideW, h: rowH },
    men: { x: m, y, w: sideW, h: rowH },
    menu: { x: m, y: scene.y + scene.h - 24, w: 44, h: 20 },
    auto: left[0]!,
    strike: left[1]!,
    log: left[2]!,
    gold: right[0]!,
    details: right[1]!,
    sound: right[2]!,
    labels: { x: Math.floor(w / 2) - 50, y: scene.y + scene.h - 20, w: 48, h: 16 },
    letters: { x: Math.floor(w / 2) + 2, y: scene.y + scene.h - 20, w: 48, h: 16 },
    sliders: boxes(4, m, panel.y + 2, w - 2 * m, 24, 3),
    items: boxes(4, m, panel.y + 28, goldW, 19, 3),
    back: { x: rx, y: panel.y + 28, w: sideW, h: 19 },
    sums: boxes(3, m, sumsY, goldW, panelH - 16, gap),
    offer: { x: rx, y: panel.y + 3, w: sideW, h: 23 },
    pay: { x: Math.floor(w * 0.1), y: y + 2, w: Math.floor(w * 0.48), h: rowH - 4 },
    fight: { x: Math.floor(w * 0.6), y: y + 2, w: Math.floor(w * 0.3), h: rowH - 4 },
    go: { x: Math.floor(w * 0.1), y: y + 2, w: Math.floor(w * 0.48), h: rowH - 4 },
    story: { x: Math.floor(w * 0.6), y: y + 2, w: Math.floor(w * 0.3), h: rowH - 4 },
  };
}

/** GOLD: BACK lies under OFFER. */
export function offerBack(l: BoardLayout): Rect {
  const o = l.offer;
  const y = o.y + o.h + (l.big ? 5 : 2);
  const bottom = l.big ? l.sums[0]!.y + l.sums[0]!.h : l.panel.y + l.panel.h - 2;
  return { x: o.x, y, w: o.w, h: bottom - y };
}
