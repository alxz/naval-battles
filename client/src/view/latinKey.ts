// L10N-1: a key as its Latin letter, whatever alphabet the keyboard writes now: with the Russian layout the key H gives "р". A layout that writes Latin
// letters keeps its own (on a French AZERTY keyboard the key marked A is A). Pure: no Phaser.
export function latinKey(e: { key: string; code: string }): string {
  const k = e.key.toLowerCase();
  if (k.length !== 1 || k.charCodeAt(0) < 128) return k;
  const letter = /^Key([A-Z])$/.exec(e.code);
  return letter ? letter[1]!.toLowerCase() : k;
}
