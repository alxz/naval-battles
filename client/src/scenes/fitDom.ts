// L10N-3: a word of a page window that is wider than its place in another language: smaller letters for this word only. English fits already.
/** Call it when the words are on the page. `least`: never smaller than this share. */
export function fitDom(words: Iterable<HTMLElement>, room: (e: HTMLElement) => number, least = 0.6): void {
  for (const e of words) {
    const w = e.scrollWidth;
    const most = room(e);
    if (most <= 0 || w <= most + 1) continue;
    e.style.fontSize = `${Math.floor(Number.parseFloat(getComputedStyle(e).fontSize) * Math.max(least, most / w) * 10) / 10}px`;
  }
}
