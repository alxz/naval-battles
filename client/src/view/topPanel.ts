// M4d-2 (your idea 4 Dec): on a phone the five small buttons at the top (spyglass, sound, auto zoom, pause, time speed)
// live in a see-through panel that slides down from the top edge when you tap a small chevron and slides away again
// after a few seconds. Pure (no Phaser): the state, the slide, the places.
import type { Rect } from './hudLayout';
import { HUD_MARGIN, smallButtonSize, zoomButtonX } from './hudLayout';

/** The panel goes away this many seconds after the last touch. */
export const PANEL_SECONDS = 4;
/** Sliding in or out takes this long. */
export const SLIDE_SECONDS = 0.18;

export interface TopPanelState {
  open: boolean;
  /** 0 = hidden, 1 = fully out. */
  f: number;
  /** Seconds since the last touch while open. */
  idle: number;
}

export function newTopPanel(): TopPanelState {
  return { open: false, f: 0, idle: 0 };
}

export function toggleTopPanel(s: TopPanelState): void {
  s.open = !s.open;
  s.idle = 0;
}

/** A finger touched the panel: keep it open. */
export function touchTopPanel(s: TopPanelState): void {
  s.idle = 0;
}

/** One frame: slide, and close when nobody touched it for PANEL_SECONDS. */
export function stepTopPanel(s: TopPanelState, seconds: number): void {
  if (s.open && s.f >= 1) {
    s.idle += seconds;
    if (s.idle >= PANEL_SECONDS) s.open = false;
  }
  const d = seconds / SLIDE_SECONDS;
  s.f = s.open ? Math.min(1, s.f + d) : Math.max(0, s.f - d);
}

/** Smooth slide (0..1). */
export function ease(f: number): number {
  return f * f * (3 - 2 * f);
}

/** The plate behind the buttons when fully out. */
export function panelRect(width: number, height: number): Rect {
  const z = smallButtonSize(height);
  const m = HUD_MARGIN;
  return { x: zoomButtonX(width, height) - m, y: 0, w: 6 * z + 5 * m + 2 * m, h: z + 2 * m }; // six buttons (13c: the call for help) (M4c-5b: the ship card; the time clock left the row: Squadrons 3)
}

/** How far the buttons are moved up now (0 when out, -(plate height) when hidden). */
export function slideOffset(s: TopPanelState, height: number, width = 520): number {
  const p = panelRect(width, height);
  return -Math.round((1 - ease(s.f)) * p.h) || 0;
}

/** The chevron tab: hangs under the plate (at the top edge while hidden). */
export function tabRect(s: TopPanelState, width: number, height: number): Rect {
  const p = panelRect(width, height);
  const w = 30;
  const h = 12;
  return { x: Math.round(p.x + p.w / 2 - w / 2), y: Math.round(p.h * ease(s.f)), w, h };
}

/** Is the panel drawn at all? */
export function panelVisible(s: TopPanelState): boolean {
  return s.f > 0;
}
