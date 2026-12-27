import Phaser from 'phaser';
import viewJson from '../data/view.json';
import { isPhoneScreen, pixelLayout } from '../view/pixelLayout';
import { letters, scaleStep } from '../view/letters';
import type { PixelLayout } from '../view/pixelLayout';

/**
 * Keeps the canvas at integer pixel scaling (plan D27).
 * It measures the window, chooses a whole pixel scale near the target height,
 * resizes the game to that logical size and tells the scene through `onChange`.
 */
export class ScreenFit {
  readonly isPhone: boolean;
  targetHeight: number;
  layout: PixelLayout;
  private fight = false;
  private readonly scale: Phaser.Scale.ScaleManager;
  private readonly onChange: (layout: PixelLayout) => void;

  constructor(scene: Phaser.Scene, onChange: (layout: PixelLayout) => void) {
    this.scale = scene.scale;
    this.onChange = onChange;
    const touch = scene.sys.game.device.input.touch;
    this.isPhone = isPhoneScreen(window.innerWidth, window.innerHeight, touch, viewJson.phoneMaxShortSide);
    this.targetHeight = this.isPhone ? viewJson.logicalHeightPhone : viewJson.logicalHeightComputer;
    this.layout = this.measure();

    window.addEventListener('resize', this.onResize);
    // Turning a phone: the new size is ready only a moment later.
    window.addEventListener('orientationchange', this.onTurn);
  }

  private readonly onResize = (): void => this.apply();
  private readonly onTurn = (): void => {
    window.setTimeout(() => this.apply(), 300);
  };

  /** M4e-1: the title scene hands the screen to the sea scene: stop listening (its callback would touch a stopped scene). */
  dispose(): void {
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onTurn);
  }

  /** UI-11: a boarding or a village fills the screen: it has its own pixel scale (view/letters.ts). */
  setFight(on: boolean): void {
    if (on === this.fight) return;
    this.fight = on;
    if (this.measure().pixelScale !== this.layout.pixelScale) this.apply();
  }

  /** Measure the window again and resize the game. */
  apply(): void {
    this.layout = this.measure();
    this.scale.setZoom(this.layout.cssZoom);
    this.scale.resize(this.layout.width, this.layout.height);
    // M4f-3: with zoom 1 -> 1 Phaser leaves the canvas CSS size from the first guess (640 x 360), so a small phone (568 x 320)
    // got a canvas bigger than the screen and every window was cut at the left and top. Set the CSS size ourselves.
    const canvas = this.scale.canvas;
    canvas.style.width = `${this.layout.width * this.layout.cssZoom}px`;
    canvas.style.height = `${this.layout.height * this.layout.cssZoom}px`;
    this.onChange(this.layout);
  }

  setTargetHeight(height: number): void {
    this.targetHeight = height;
    this.apply();
  }

  private measure(): PixelLayout {
    return pixelLayout(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1, this.targetHeight, this.isPhone ? 0 : viewJson.minLogicalWidth, scaleStep(letters(), this.fight, this.isPhone));
  }
}
