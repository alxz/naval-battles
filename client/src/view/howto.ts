// L10N-1: the pages of the HOW screen in the language of the player. They are tables made with spaces, so every language has a file of its own
// (data/howto*.json) with its own lines; view/howto.test.ts looks that they fit.
import en from '../data/howto.json';
import fr from '../data/howto.fr.json';
import ru from '../data/howto.ru.json';
import { lang } from './lang';
import type { Lang } from './lang';

export interface Howto {
  goal: string;
  pc: string[][];
  touch: string[][];
}

export const HOWTO: Readonly<Record<Lang, Howto>> = { en, ru, fr };
export const howto = (): Howto => HOWTO[lang()];
