import type Phaser from 'phaser';
import type { GoalsPage } from '../view/goalsPage';
import { goalsTable } from '../view/paperTable';
import { PaperTable } from './PaperTable';

/**
 * The GOALS block, open: a parchment page CURRENT GOALS (JOB-1, your test 22 Dec): the tasks you have now, numbered as their pins on the chart,
 * and under them the details of each. The X, ESC or a tap beside it closes it; the game goes on behind it.
 */
export class GoalsScroll {
  private readonly table: PaperTable;
  private readonly act: (action: string) => void;

  constructor(scene: Phaser.Scene, onClose: () => void, act: (action: string) => void) {
    this.act = act;
    this.table = new PaperTable(scene, 140, onClose);
  }

  isOpen(): boolean {
    return this.table.isOpen();
  }

  over(x: number, y: number): boolean {
    return this.table.over(x, y);
  }

  close(): void {
    this.table.close();
  }

  hide(): void {
    this.table.hide();
  }

  show(width: number, height: number, page: GoalsPage): void {
    this.table.show(width, height, { title: 'CURRENT GOALS', maxW: width < 600 ? 0.9 : 0.74, maxH: 0.92, act: this.act, lines: (chars) => goalsTable(page, chars) });
  }
}
