// KID-1: the address of the guide for young sailors in the language of the player.
import { kidsPage } from './kidsSource';
import { kidsHash } from './view/kidsGuide';
import { lang } from './view/lang';

export function kidsUrl(): string {
  return kidsPage() + kidsHash(lang());
}
