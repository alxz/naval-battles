// M4e-3 (D102): where everything sits on the boarding screen. Pure (no Phaser), one layout for a phone (logical height about
// 240) and a computer or tablet (about 400): the same rows, bigger on a big screen. Rows from the top:
//   header   BOARDING - WAVE n/4, your side (class, men, morale) left, theirs right, ropes in the middle
//   scene    the two ships side by side, crews, ropes, flags (the diorama); the log strip lies over its lower edge
//   sliders  ROPES / BOARDERS / SNIPERS / HOLDERS (the exact number above each), the wave STYLE, the four items
//   buttons  RUSH / BALANCED / CAREFUL, AUTO, RANSOM, LEAVE, and the big ATTACK!

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BoardingLayout {
  big: boolean; // a computer / tablet: taller rows, 16 px title
  header: Rect;
  scene: Rect;
  log: Rect; // one line over the lower edge of the scene; [+] opens the whole log over the scene
  logButton: Rect;
  modeButton: Rect; // M4e-5: icons and words / icons only / words only
  soundButton: Rect; // M4e-5b: sound on / off
  sliders: Rect[]; // ropes, boarders, snipers, holders
  style: Rect;
  items: Rect[]; // grape, grenades, armour, rum
  presets: Rect[]; // rush, balanced, careful (a phone: ONE button that cycles them; a long press opens presetMenu)
  presetMenu: Rect[]; // M4c-5: a phone: the three presets in a list over the scene (opened by a long press on the preset button); empty on a big screen
  auto: Rect;
  ransom: Rect;
  leave: Rect;
  action: Rect;
}

/** Screens at least this tall (logical px) get the big layout. */
export const BIG_HEIGHT = 330;

/** Lay `widths` (shares) out across `x .. x + w` with `gap` between them; whole pixels. */
export function row(x: number, y: number, w: number, h: number, shares: readonly number[], gap: number): Rect[] {
  const total = shares.reduce((a, b) => a + b, 0);
  const free = w - gap * (shares.length - 1);
  const out: Rect[] = [];
  let cx = x;
  shares.forEach((share, i) => {
    const last = i === shares.length - 1;
    const rw = last ? x + w - cx : Math.floor((free * share) / total);
    out.push({ x: cx, y, w: rw, h });
    cx += rw + gap;
  });
  return out;
}

export function boardingLayout(width: number, height: number): BoardingLayout {
  const big = height >= BIG_HEIGHT;
  const m = big ? 8 : 3; // margin
  const gap = big ? 6 : 3;
  const headerH = big ? 44 : 31; // M4c-7: a phone's header 3 px taller: the 8 px line under the 16 px names touched the frame
  const buttonsH = 34; // M4c-5b: a phone's buttons are as tall as a computer's (2 x pictograms)
  const slidersH = 46; // M4c-5b: the same on a phone (16 px numbers, 2 x pictograms)
  const logH = big ? 14 : 17; // a phone: one line of 16 px text
  const w = width - 2 * m;
  const header: Rect = { x: m, y: m, w, h: headerH };
  const buttonsY = height - m - buttonsH;
  const slidersY = buttonsY - gap - slidersH;
  const scene: Rect = { x: m, y: header.y + headerH + gap, w, h: slidersY - gap - (header.y + headerH + gap) };
  const modeW = big ? 34 : 46;
  const soundW = big ? 26 : 46;
  let log: Rect = { x: scene.x + 2, y: scene.y + scene.h - logH - 2, w: scene.w - 4 - (big ? 34 : 26) - (modeW + 2) - (soundW + 2), h: logH };
  let soundButton: Rect = { x: log.x + log.w + 2, y: log.y, w: soundW, h: logH };
  let modeButton: Rect = { x: soundButton.x + soundW + 2, y: log.y, w: modeW, h: logH };
  let logButton: Rect = { x: modeButton.x + modeW + 2, y: log.y, w: big ? 32 : 46, h: logH };
  if (!big) {
    // M4c-5b (your iPhone test): the three small buttons lie at the top left of the scene, about 2 x higher and 1.5 x wider:
    // the log menu first, then the sound, then the labels. The last log line takes the scene's bottom; the items stand right.
    // M4c-7 (your iPhone test): the three buttons stand in a column at the LEFT edge of the scene, as big as the item
    // buttons on the right (they hide under every card: the log, the result, the end, the tactic list).
    const bw = 39;
    const bh = Math.floor((scene.h - 4 - 3 * 2) / 4);
    logButton = { x: scene.x + 2, y: scene.y + 2, w: bw, h: bh };
    soundButton = { x: scene.x + 2, y: scene.y + 2 + (bh + 2), w: bw, h: bh };
    modeButton = { x: scene.x + 2, y: scene.y + 2 + 2 * (bh + 2), w: bw, h: bh };
    log = { x: scene.x + 2, y: scene.y + scene.h - logH - 2, w: scene.w - 4 - 43 - 2, h: logH };
  }
  if (!big) return phoneLayout({ header, scene, log, logButton, modeButton, soundButton }, m, gap, w, slidersY, slidersH, buttonsY, buttonsH);
  // Sliders row: 4 sliders, the style, 4 items.
  const sl = row(m, slidersY, w, slidersH, [1, 1, 1, 1, 0.95, 1.6], gap);
  const sliders = sl.slice(0, 4);
  const style = sl[4]!;
  const itemsBox = sl[5]!;
  const items = [0, 1, 2, 3].map((i) => {
    const iw = Math.floor((itemsBox.w - gap) / 2);
    const ih = Math.floor((itemsBox.h - gap) / 2);
    return { x: itemsBox.x + (i % 2) * (iw + gap), y: itemsBox.y + Math.floor(i / 2) * (ih + gap), w: i % 2 ? itemsBox.w - iw - gap : iw, h: ih };
  });
  // Buttons row: 3 presets, AUTO, RANSOM, LEAVE, ATTACK!
  const bt = row(m, buttonsY, w, buttonsH, [1.05, 1.05, 1.05, 0.8, 1, 0.85, 1.6], gap);
  return { big, header, scene, log, logButton, modeButton, soundButton, sliders, style, items, presets: bt.slice(0, 3), presetMenu: [], auto: bt[3]!, ransom: bt[4]!, leave: bt[5]!, action: bt[6]! };
}

/**
 * M4c-5 (your design of 7 Dec for a phone): four sliders and the STYLE in a taller row; the four items in a column inside the
 * scene at its right edge (a tap switches one, a long press tells what it is); ONE preset button (a tap goes to the next
 * preset, a long press opens the list); AUTO, RANSOM, LEAVE and the big ATTACK! beside it.
 */
function phoneLayout(
  top: Pick<BoardingLayout, 'header' | 'scene' | 'log' | 'logButton' | 'modeButton' | 'soundButton'>,
  m: number,
  gap: number,
  w: number,
  slidersY: number,
  slidersH: number,
  buttonsY: number,
  buttonsH: number,
): BoardingLayout {
  const sl = row(m, slidersY, w, slidersH, [1, 1, 1, 1, 0.95], gap);
  const sc = top.scene;
  const itemW = 39; // 1.5 x the first version; the whole scene height is shared by the four
  const itemH = Math.floor((sc.h - 4 - 3 * 2) / 4);
  const items = [0, 1, 2, 3].map((i) => ({ x: sc.x + sc.w - itemW - 2, y: sc.y + 2 + i * (itemH + 2), w: itemW, h: itemH }));
  const bt = row(m, buttonsY, w, buttonsH, [1.3, 0.9, 1.3, 0.9, 1.8], gap);
  const pb = bt[0]!;
  const menuH = 24;
  const menuW = Math.max(pb.w, 90);
  const bottom = top.log.y - 3;
  const presetMenu = [0, 1, 2].map((i) => ({ x: pb.x, y: bottom - (3 - i) * menuH - (2 - i) * 2, w: menuW, h: menuH }));
  return { big: false, ...top, sliders: sl.slice(0, 4), style: sl[4]!, items, presets: [pb], presetMenu, auto: bt[1]!, ransom: bt[2]!, leave: bt[3]!, action: bt[4]! };
}

/** The value a slider takes when touched at screen x: 0 .. max, by the bar inside the rectangle (whole numbers). */
export function sliderValueAt(r: Rect, x: number, max: number, pad = 4): number {
  if (max <= 0) return 0;
  const k = (x - (r.x + pad)) / Math.max(1, r.w - 2 * pad);
  return Math.round(Math.min(1, Math.max(0, k)) * max);
}

/** Where the knob of a slider stands for a value (screen x). */
export function sliderKnobX(r: Rect, value: number, max: number, pad = 4): number {
  const k = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return Math.round(r.x + pad + k * (r.w - 2 * pad));
}

export function inside(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}
