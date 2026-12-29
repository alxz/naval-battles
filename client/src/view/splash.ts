// TS-1: the new title screen ("Wanted and Commission"): a sunset sea, two scrolls with the pirate and the officer at the
// edges, a black-neon Flying Dutchman patrolling the horizon, the big name, and a row of buttons at the bottom.
// Pure: no Phaser here, so it can be unit tested. Sizes are logical pixels. The pictures come from tools/make_title.py,
// their sizes from data/titleArt.json.
import art from '../data/titleArt.json';
import { KIDS_LABEL } from './kidsGuide';
import { tr } from './lang';
import { VERSION } from './version';
import { LANG_BUTTON } from './languageLayout';
import { buttonWidth } from './titleLayout';
import type { Rect } from './titleLayout';

export type SplashButton = 'career' | 'solo' | 'lan' | 'arena' | 'how' | 'kids';
export const SPLASH_LABELS: Record<SplashButton, string> = { career: 'CAREER', solo: 'SOLO', lan: 'LAN', arena: 'ARENA', how: 'HOW', kids: KIDS_LABEL };
export const TITLE_LINES = ['CANE, SALT', '& GUNPOWDER'] as const;

export const MOTION: { fps: number; ghostSpeed: number; ghostTurnS: number } = art.motion;

export interface ArtSize {
  bgW: number;
  bgH: number;
  horizon: number;
  top: string;
  bottom: string;
  ship: { frameW: number; frameH: number; frames: number; dy: number };
  ghost: { frameW: number; frameH: number; frames: number; dy: number };
  scroll: { w: number; h: number; scale: number };
}

export interface SplashLayout {
  key: 'pc' | 'phone';
  art: ArtSize;
  bg: { x: number; y: number }; // top-left of the background picture
  horizonY: number;
  titleSize: 24 | 32 | 40;
  titleY: number; // top of the first line
  titlePitch: number;
  titleBottom: number;
  scrollL: Rect;
  scrollR: Rect;
  shipX: number; // centre
  shipY: number; // top of the frame
  ghostLane: { min: number; max: number }; // centres the Dutchman may reach
  ghostY: number; // top of the frame
  band: Rect; // the dark strip under the buttons
  buttons: Record<SplashButton, Rect>;
  lang: Rect; // L10N-1: the button with the two letters of the language
  tapY: number;
  versionY: number;
}

const SHADOW = 4; // the drop shadow baked into the scroll pictures

/** The picture sizes for a phone or a computer. */
export function artSize(phone: boolean): ArtSize {
  return phone ? art.phone : art.pc;
}

export function splashLayout(width: number, height: number, phone: boolean): SplashLayout {
  const a = artSize(phone);
  const key = phone ? 'phone' : 'pc';
  const bgX = Math.round((width - a.bgW) / 2);
  const bgY = Math.round((height - a.bgH) / 2);
  const horizonY = bgY + a.horizon;
  const sw = a.scroll.w;
  const sh = a.scroll.h;
  const edge = phone ? 2 : 3; // how much of a scroll's end hangs off the screen
  const bandTop = height - (phone ? 36 : 46);
  const maxCy = bandTop - sh - (phone ? 0 : 2);
  const baseCy = Math.min(phone ? 22 : 40, maxCy);
  // The name: the biggest size that fits between the scrolls; else a big one with the scrolls pushed below the two lines.
  const titleY = phone ? 8 : 18;
  const between = width - 2 * (sw - edge) - 8;
  const longest = Math.max(...TITLE_LINES.map((l) => l.length));
  let titleSize: 24 | 32 | 40 = 24;
  let cy = baseCy;
  for (const s of [40, 32, 24] as const) {
    const bottom = titleY + 2 * (s + 4);
    if (longest * s <= between) {
      titleSize = s;
      break;
    }
    if (longest * s <= width - 16 && bottom - 6 <= maxCy) {
      titleSize = s;
      cy = Math.max(baseCy, bottom - 6);
      break;
    }
  }
  cy = Math.max(0, Math.min(cy, maxCy));
  const titlePitch = titleSize + 4;
  const titleBottom = titleY + 2 * titlePitch;
  const scrollL: Rect = { x: -edge, y: cy, w: sw, h: sh };
  const scrollR: Rect = { x: width - sw + edge, y: cy, w: sw, h: sh };
  const shipX = Math.round(width * 0.37);
  const shipY = Math.max(horizonY + a.ship.dy, titleBottom - 8); // never up under the name
  const ghostHalf = Math.round(a.ghost.frameW / 2);
  const laneL = scrollL.x + sw - SHADOW;
  const laneR = scrollR.x;
  const ghostLane = { min: laneL + ghostHalf, max: Math.max(laneL + ghostHalf, laneR - ghostHalf) };
  // The buttons.
  const bw = phone ? 72 : 92;
  let gap = phone ? 8 : 14;
  const y0 = height - (phone ? 30 : 40);
  const labels = Object.keys(SPLASH_LABELS) as SplashButton[];
  let widths = labels.map((k) => Math.max(bw, buttonWidth(tr(SPLASH_LABELS[k]))));
  const langX = phone ? 6 : 5;
  const free = langX + LANG_BUTTON.w + 4; // the row stands in the middle; a narrow screen pushes it to the right of the language, closer together
  const sum = (w: readonly number[]): number => w.reduce((s, v) => s + v, 0);
  const room = width - 4 - free - 2 * (labels.length - 1);
  if (sum(widths) > room) {
    const thin = (edge: number): number[] => labels.map((k) => tr(SPLASH_LABELS[k]).length * 8 + edge); // a very narrow screen: thin edges, the rest shared out
    const tight = sum(thin(8)) > room ? thin(4) : thin(8); // KID-1: six French words on the narrowest screen need thinner edges yet
    const more = Math.max(0, Math.floor((room - sum(tight)) / labels.length));
    widths = tight.map((w) => w + more);
  }
  const allW = sum(widths);
  gap = Math.max(2, Math.min(gap, Math.floor((width - 4 - free - allW) / (labels.length - 1))));
  const rowW = allW + gap * (labels.length - 1);
  const buttons = {} as Record<SplashButton, Rect>;
  let x = Math.max(free, Math.round((width - rowW) / 2));
  labels.forEach((k, i) => {
    buttons[k] = { x, y: y0, w: widths[i]!, h: 24 };
    x += widths[i]! + gap;
  });
  return {
    key,
    art: a,
    bg: { x: bgX, y: bgY },
    horizonY,
    titleSize,
    titleY,
    titlePitch,
    titleBottom,
    scrollL,
    scrollR,
    shipX,
    shipY,
    ghostLane,
    ghostY: horizonY + a.ghost.dy,
    band: { x: 0, y: y0 - 6, w: width, h: height - y0 + 6 },
    buttons,
    lang: { x: langX, y: y0, ...LANG_BUTTON },
    tapY: y0 + 12,
    // KID-1: on a phone the longer row can reach the corner: the version then stands just above the dark strip
    versionY: phone && buttons.kids.x + buttons.kids.w > width - 6 - `V ${VERSION}`.length * 8 ? y0 - 16 : height - 12,
  };
}

/** The words written on the scrolls (live pixel-font text over the picture), in the picture's own pixels. */
export interface ScrollWord {
  text: string;
  x: number; // centre
  y: number; // top
  size: 8 | 16;
  narrow: boolean; // L10N-1: too long for the paper in the wide letters
}

export function scrollWords(kind: 'pirate' | 'officer', phone: boolean): ScrollWord[] {
  const s = phone ? 0.6 : 1;
  const w = 136;
  const head = tr(kind === 'pirate' ? 'WANTED|scroll' : 'ROYAL|scroll');
  const foot = tr(kind === 'pirate' ? '500 GOLD|scroll' : 'PATENT|scroll');
  const big = !phone;
  const narrow = (words: string): boolean => phone && words.length > 8;
  return [
    { text: head, x: Math.round((w / 2) * s), y: Math.round(20 * s), size: big ? 16 : 8, narrow: narrow(head) },
    { text: foot, x: Math.round((w / 2) * s), y: Math.round((phone ? 167 : 170) * s), size: 8, narrow: narrow(foot) },
  ];
}

export interface Patrol {
  x: number; // centre of the ship
  facing: 'left' | 'right'; // which picture to show
  squash: number; // 1 = full width; 0 = edge-on (the middle of a turn)
}

/**
 * The Flying Dutchman: she sails slowly from the right end of the lane to the left, turns round (a quarter-turn squeeze,
 * then she opens out the other way), sails back, turns again, and so on. `t` is in seconds.
 */
export function patrol(t: number, min: number, max: number, speed: number, turnS: number): Patrol {
  const len = Math.max(0, max - min);
  const leg = speed > 0 ? len / speed : 0;
  const cycle = 2 * (leg + turnS);
  if (cycle <= 0) return { x: Math.round(max), facing: 'left', squash: 1 };
  const s = ((t % cycle) + cycle) % cycle;
  if (s < leg) return { x: Math.round(max - s * speed), facing: 'left', squash: 1 };
  if (s < leg + turnS) return turning(min, 'left', 'right', (s - leg) / turnS);
  if (s < 2 * leg + turnS) return { x: Math.round(min + (s - leg - turnS) * speed), facing: 'right', squash: 1 };
  return turning(max, 'right', 'left', (s - 2 * leg - turnS) / turnS);
}

function turning(x: number, from: 'left' | 'right', to: 'left' | 'right', u: number): Patrol {
  return u < 0.5 ? { x: Math.round(x), facing: from, squash: 1 - 2 * u } : { x: Math.round(x), facing: to, squash: 2 * u - 1 };
}

/** RANDOM on the side screen: one of the real sides, chosen by a number in [0, 1). */
export function randomSide<T extends string>(sides: readonly T[], r: number): T {
  return sides[Math.min(sides.length - 1, Math.floor(r * sides.length))]!;
}
