// KID-1: normal builds and the dev server: the guide is a file beside the game (public/ is copied into dist/). See src/kids.ts.
import { KIDS_PATH } from './view/kidsGuide';

export function kidsPage(): string {
  return KIDS_PATH;
}
