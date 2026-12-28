// M4e-5: how buttons are labelled. 'both' (the default): a coloured pictogram and a short word; 'icons': pictograms only;
// 'text': words only. Kept in the browser (localStorage can throw in private windows: then it just stays in memory).

export type LabelMode = 'both' | 'icons' | 'text';

const KEY = 'naval.labelMode';
const MODES: readonly LabelMode[] = ['both', 'icons', 'text'];

let current: LabelMode | null = null;

export function labelMode(): LabelMode {
  if (current) return current;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    saved = null;
  }
  current = MODES.find((m) => m === saved) ?? 'both';
  return current;
}

export function nextLabelMode(m: LabelMode): LabelMode {
  return MODES[(MODES.indexOf(m) + 1) % MODES.length]!;
}

export function setLabelMode(m: LabelMode): void {
  current = m;
  try {
    localStorage.setItem(KEY, m);
  } catch {
    // Not saved; the choice lasts until the page closes.
  }
}

export function labelModeName(m: LabelMode): string {
  return m === 'both' ? 'ICONS AND WORDS' : m === 'icons' ? 'ICONS ONLY' : 'WORDS ONLY';
}
