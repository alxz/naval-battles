import { WHOLE, keepIn, lookCloser } from '../view/closeLook';
import type { Look } from '../view/closeLook';

const MAX = 4;
const DOUBLE_MS = 350;

/**
 * MOB-3b (your wish 26 Dec): the painting of a port over the whole screen: a tap or two fingers on the small one open it, two fingers look closer, one
 * moves it, a double tap (or X) goes back. The pixels grow by whole device pixels at first, so the picture stays sharp.
 */
export class PortPictureLook {
  private readonly root: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly source: HTMLCanvasElement;
  private readonly onTouch: () => void;
  private look: Look = WHOLE;
  private size = { w: 1, h: 1 };
  private corner = { x: 0, y: 0 };
  private apart = 0;
  private startZoom = 1;
  private drag: { x: number; y: number; look: Look; moved: boolean } | null = null;
  private lastTap = -Infinity;
  private open_ = false;

  constructor(source: HTMLCanvasElement, onTouch: () => void) {
    this.source = source;
    this.onTouch = onTouch;
    const root = document.createElement('div');
    root.className = 'pc-look';
    const canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    const x = document.createElement('button');
    x.className = 'pc-x';
    x.textContent = 'X';
    x.setAttribute('aria-label', 'close the picture');
    root.append(canvas, x);
    document.body.appendChild(root);
    this.root = root;
    this.canvas = canvas;
    x.addEventListener('click', (e) => {
      e.stopPropagation();
      this.close();
    });
    for (const type of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'click']) root.addEventListener(type, (e) => e.stopPropagation());
    source.addEventListener('click', () => this.open());
    // a pinch may begin on the small picture: its events stay with it, so both places listen with the same ear
    for (const el of [root, source] as readonly HTMLElement[]) {
      el.addEventListener('touchstart', (e) => this.start(e), { passive: false });
      el.addEventListener('touchmove', (e) => this.move(e), { passive: false });
      el.addEventListener('touchend', (e) => this.end(e), { passive: false });
    }
  }

  isOpen(): boolean {
    return this.open_;
  }

  open(): void {
    if (this.open_) return;
    this.open_ = true;
    this.canvas.getContext('2d')?.drawImage(this.source, 0, 0);
    this.root.style.display = 'block';
    this.look = WHOLE;
    this.fit();
  }

  close(): void {
    this.open_ = false;
    this.root.style.display = 'none';
    this.drag = null;
    this.apart = 0;
  }

  destroy(): void {
    this.root.remove();
  }

  fit(): void {
    if (!this.open_) return;
    const dpr = window.devicePixelRatio || 1;
    const k = Math.max(1, Math.floor(Math.min((window.innerWidth * dpr) / this.canvas.width, (window.innerHeight * dpr) / this.canvas.height)));
    this.size = { w: (this.canvas.width * k) / dpr, h: (this.canvas.height * k) / dpr };
    this.corner = { x: Math.round((window.innerWidth - this.size.w) / 2), y: Math.round((window.innerHeight - this.size.h) / 2) };
    this.place();
  }

  private place(): void {
    // a picture bigger than the screen covers it: no dark edge beside it
    const cover = (p: number, size: number, corner: number, screen: number): number => (size < screen ? p : Math.min(-corner, Math.max(screen - size - corner, p)));
    const { zoom } = this.look;
    const w = this.size.w * zoom;
    const h = this.size.h * zoom;
    this.look = { zoom, x: w < window.innerWidth ? (this.size.w - w) / 2 : cover(this.look.x, w, this.corner.x, window.innerWidth), y: cover(this.look.y, h, this.corner.y, window.innerHeight) };
    const s = this.canvas.style;
    s.width = `${w}px`;
    s.height = `${h}px`;
    s.left = `${this.corner.x + this.look.x}px`;
    s.top = `${this.corner.y + this.look.y}px`;
  }

  private to(zoom: number, x: number, y: number): void {
    this.look = lookCloser(this.look, zoom, x - this.corner.x, y - this.corner.y, this.size.w, this.size.h, MAX);
    this.place();
  }

  private start(e: TouchEvent): void {
    this.onTouch();
    if (e.touches.length === 2) {
      e.preventDefault();
      this.open();
      this.apart = gap(e);
      this.startZoom = this.look.zoom;
      this.drag = null;
    } else if (this.open_ && e.touches.length === 1) this.drag = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY, look: this.look, moved: false };
  }

  private move(e: TouchEvent): void {
    if (!this.open_) return;
    e.preventDefault();
    const [a, b] = [e.touches[0], e.touches[1]];
    if (a && b && this.apart > 0) this.to((this.startZoom * gap(e)) / this.apart, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
    else if (a && this.drag) {
      const dx = a.clientX - this.drag.x;
      const dy = a.clientY - this.drag.y;
      if (Math.hypot(dx, dy) > 8) this.drag.moved = true;
      this.look = keepIn({ zoom: this.look.zoom, x: this.drag.look.x + dx, y: this.drag.look.y + dy }, this.size.w, this.size.h, MAX);
      this.place();
    }
  }

  private end(e: TouchEvent): void {
    if (!this.open_) return;
    if (e.touches.length > 0) return;
    const d = this.drag;
    const pinched = this.apart > 0;
    this.drag = null;
    this.apart = 0;
    if (!d || d.moved || pinched) return;
    const now = performance.now();
    if (now - this.lastTap < DOUBLE_MS) {
      this.lastTap = -Infinity;
      e.preventDefault();
      if (this.look.zoom > 1) this.to(1, d.x, d.y);
      else this.close();
    } else this.lastTap = now;
  }
}

function gap(e: TouchEvent): number {
  return Math.max(10, Math.hypot(e.touches[0]!.clientX - e.touches[1]!.clientX, e.touches[0]!.clientY - e.touches[1]!.clientY));
}
