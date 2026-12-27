// M4g-4 (your note 9 Dec): the size of the picture on a phone. BIG = 240 logical pixels high; STANDARD = one whole pixel scale lower
// (smaller letters, more room, never below x2). UI-11: no setting of its own any more: STANDARD is the SMALL of view/letters.ts.
import { letters } from './letters';

export type UiSize = 'big' | 'standard';

export function uiSize(): UiSize {
  return letters() === 0 ? 'standard' : 'big';
}
