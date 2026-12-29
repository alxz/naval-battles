// KID-1: the guide for young sailors (public/kids-intro/index.html, a page of its own with English and French). The button of the title screen and
// of the LAN lobby only opens it: no rule of the game is touched. Pure: no Phaser and no page here; the window is handed in.

export const KIDS_LABEL = 'KIDS GUIDE';

/** Relative, so that it works under any base and through a tunnel. The file is named: a dev server and a disk do not open a folder by itself. */
export const KIDS_PATH = 'kids-intro/index.html';

/** The guide has English and French; a Russian captain reads the English one. */
export function kidsHash(lang: string): string {
  return lang === 'fr' ? '#fr' : '';
}

/** What of the window is needed (the tests hand in their own). */
export interface GuideWindow {
  open(url: string, target: string): { opener: unknown } | null;
  location: { assign(url: string): void };
}

/** A new tab, so that the game stays as it is; a browser that blocks it gets the page in the same tab (BACK returns to the game). */
export function openGuide(win: GuideWindow, url: string): void {
  const tab = win.open(url, '_blank');
  if (tab) tab.opener = null; // the guide has no hold on the game
  else win.location.assign(url);
}
