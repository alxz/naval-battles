// M4e-1 (D103): the splash screen and the HOW screen, laid out for any screen size. Pure: no Phaser here.
// Sizes are logical pixels (a computer 400 high, a phone 240 high); the pixel font is 8 px a letter at 8 px, 16 at 16, 24 at 24.
import { tr } from './lang';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type TitleButton = 'battle' | 'how' | 'arena' | 'lan';

export interface TitleLayout {
  titleLines: string[];
  titleSize: 16 | 24;
  titleY: number; // top of the first line
  subtitleY: number;
  plate: Rect; // the tagline and the goal
  plateLines: string[];
  buttons: Record<TitleButton, Rect>;
  tapY: number; // TAP TO SET SAIL (the same row as the buttons)
  footerY: number; // A GAME BY AZAP
  horizonY: number;
}

/** Break text into lines of at most `maxChars` letters, at spaces. A word longer than a line is cut. */
export function wrapText(text: string, maxChars: number): string[] {
  maxChars = Math.max(1, maxChars); // LAN-3: a phone held upright has no room beside the buttons: with 0 letters a line this ran for ever and the page died
  const lines: string[] = [];
  let line = '';
  for (let word of text.split(/\s+/).filter((w) => w.length > 0)) {
    while (word.length > maxChars) {
      if (line) lines.push(line);
      lines.push(word.slice(0, maxChars));
      word = word.slice(maxChars);
      line = '';
    }
    if (!line) line = word;
    else if (line.length + 1 + word.length <= maxChars) line += ` ${word}`;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const BUTTON_H = 24;
const GAP = 8;
const MARGIN = 10;

/** The width of a button for its label (8 px per letter, 12 px padding each side). */
export function buttonWidth(label: string): number {
  return label.length * 8 + 24;
}

export function titleLayout(width: number, height: number, title: string, tagline: string, goal: string, withArena: boolean): TitleLayout {
  const phone = height < 300;
  // The title: one line as big as fits, else two lines.
  let titleSize: 16 | 24 = 24;
  let titleLines = [title.toUpperCase()];
  if (title.length * 24 + 2 * MARGIN > width) titleSize = 16;
  if (title.length * 16 + 2 * MARGIN > width) {
    const cut = title.indexOf('&');
    titleLines = cut > 0 ? [title.slice(0, cut).trim().toUpperCase(), title.slice(cut).trim().toUpperCase()] : wrapText(title.toUpperCase(), Math.floor((width - 2 * MARGIN) / 16));
  }
  const titleY = phone ? 8 : 18;
  const subtitleY = titleY + titleLines.length * (titleSize + 4) + 2;
  const plateW = Math.min(width - 2 * MARGIN, 440);
  const maxChars = Math.floor((plateW - 16) / 8);
  const plateLines = [...wrapText(tagline, maxChars), '', ...wrapText(goal, maxChars)];
  const plateH = plateLines.length * 11 + 14; // M4e-5: the real line pitch is 11 px (8 px letters + 2 spacing + 1), not 10
  const plateY = subtitleY + 18;
  const plate: Rect = { x: Math.round((width - plateW) / 2), y: plateY, w: plateW, h: plateH };
  // Buttons: TO BATTLE! HOW ARENA LAN in a row when they fit, in a column when not.
  const labels: [TitleButton, string][] = [['battle', 'TO BATTLE!'], ['how', 'HOW']];
  if (withArena) labels.push(['arena', 'ARENA'], ['lan', 'LAN']); // E1-4: LAN joins the host this page came from
  const widths = labels.map(([, l]) => buttonWidth(l));
  const rowW = widths.reduce((a, b) => a + b, 0) + GAP * (labels.length - 1);
  const buttons = {} as Record<TitleButton, Rect>;
  const footerY = height - 14;
  const rowY = plate.y + plate.h + (phone ? 8 : 16);
  if (rowW <= width - 2 * MARGIN) {
    let x = Math.round((width - rowW) / 2);
    labels.forEach(([k], i) => {
      buttons[k] = { x, y: rowY, w: widths[i]!, h: BUTTON_H };
      x += widths[i]! + GAP;
    });
  } else {
    labels.forEach(([k], i) => {
      buttons[k] = { x: Math.round((width - widths[i]!) / 2), y: rowY + i * (BUTTON_H + GAP), w: widths[i]!, h: BUTTON_H };
    });
  }
  if (!withArena) {
    buttons.arena = { x: -100, y: -100, w: 0, h: 0 };
    buttons.lan = { x: -100, y: -100, w: 0, h: 0 };
  }
  return { titleLines, titleSize, titleY, subtitleY, plate, plateLines, buttons, tapY: rowY + 8, footerY, horizonY: Math.max(Math.round(height * 0.62), rowY + BUTTON_H + 34) };
}

export interface HowLayout {
  panel: Rect;
  textX: number;
  textY: number;
  maxChars: number;
  back: Rect;
  next: Rect;
  toggle: Rect;
}

/** The HOW screen: a panel with the lines, BACK and the other-controls switch below it. */
export function howLayout(width: number, height: number): HowLayout {
  const panelW = Math.min(width - 2 * MARGIN, 480);
  const panelH = height - 2 * MARGIN - BUTTON_H - GAP;
  const panel: Rect = { x: Math.round((width - panelW) / 2), y: MARGIN, w: panelW, h: panelH };
  const backW = buttonWidth(tr('BACK'));
  const nextW = buttonWidth(tr('NEXT'));
  const toggleW = Math.max(buttonWidth(tr('TOUCH|controls')), buttonWidth(tr('KEYS|controls')));
  const back: Rect = { x: panel.x, y: panel.y + panelH + GAP, w: backW, h: BUTTON_H };
  const toggle: Rect = { x: panel.x + panelW - toggleW, y: back.y, w: toggleW, h: BUTTON_H };
  const next: Rect = { x: Math.round(panel.x + (panelW - nextW) / 2), y: back.y, w: nextW, h: BUTTON_H }; // E1-4b: the help has pages
  return { panel, textX: panel.x + 8, textY: panel.y + 8, maxChars: Math.floor((panelW - 16) / 8), back, next, toggle };
}

export interface SideRow {
  side: string;
  button: Rect;
  textX: number;
  textY: number;
  lines: string[];
}

export interface SideLayout {
  headY: number;
  rows: SideRow[];
  back: Rect;
}

/** M4c-1: the screen where you choose your side: a header, one row per side (button and its words), BACK below. */
export function sideLayout(width: number, height: number, items: readonly { side: string; label: string; text: string }[]): SideLayout {
  const bw = Math.max(...items.map((i) => buttonWidth(i.label)));
  const total = Math.min(width - 2 * MARGIN, 520);
  const left = Math.round((width - total) / 2);
  const maxChars = Math.floor((total - bw - GAP) / 8);
  const phone = height < 300;
  const rows: SideRow[] = [];
  let y = (phone ? 8 : 18) + 16 + (phone ? 8 : 12);
  for (const it of items) {
    const lines = wrapText(it.text, maxChars);
    const h = Math.max(BUTTON_H, lines.length * 11);
    rows.push({ side: it.side, button: { x: left, y, w: bw, h: BUTTON_H }, textX: left + bw + GAP, textY: y + Math.max(0, Math.round((h - lines.length * 11) / 2)) + 1, lines });
    y += h + (phone ? 6 : 12);
  }
  // TS-1: four sides do not leave room for BACK under the rows on a phone: it stands at the right end of the header row.
  const backW = buttonWidth(tr('BACK'));
  const back: Rect = phone ? { x: left + total - backW, y: 4, w: backW, h: BUTTON_H } : { x: left, y, w: backW, h: BUTTON_H };
  return { headY: phone ? 8 : 18, rows, back };
}

export function inside(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}
