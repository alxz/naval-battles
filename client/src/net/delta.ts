/**
 * MP-8: the difference between two worlds, for the wire. Pure TypeScript, no Phaser, no sockets.
 *
 * Why: a whole world is about 11 KB, and nearly all of it does not change between two snapshots (names, classes, guns, nations, cargo...).
 * What moves is a few numbers of every ship. The host sends only what changed since the snapshot before ("a patch"); the browser lays
 * the patch over the world it has. A line (a TCP socket) loses nothing and keeps the order, so a patch always fits the world before it;
 * if one is ever missed, the browser asks for a whole world again (`resync`).
 *
 * The patch is plain JSON. Its words:
 *  - a number, a string, true/false or null: "the value is now this";
 *  - `{ "$": value }`: "the value is now this object or array" (a new key, an array that changed its length);
 *  - `{ "$i": { "3": patch, "7": patch } }`: "the arrays are as long as before; these items changed" (an item is patched like any value);
 *  - `{ "key": patch, ..., "$x": ["gone"] }`: "an object: these keys changed; these keys are gone".
 * No key of the game's world starts with a dollar sign (checked by a test).
 */

/** What a patch is: any JSON. */
export type Patch = unknown;

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** What has to change to turn `prev` into `next`; `undefined` when they are the same. Both are plain JSON (no `undefined` inside). */
export function makePatch(prev: unknown, next: unknown): Patch | undefined {
  if (prev === next) return undefined;
  if (isObject(prev) && isObject(next)) {
    const out: Record<string, unknown> = {};
    let any = false;
    for (const key of Object.keys(next)) {
      const nv = next[key];
      if (!(key in prev)) {
        out[key] = isObject(nv) || Array.isArray(nv) ? { $: nv } : nv;
        any = true;
        continue;
      }
      const p = makePatch(prev[key], nv);
      if (p !== undefined) {
        out[key] = p;
        any = true;
      }
    }
    const gone = Object.keys(prev).filter((k) => !(k in next));
    if (gone.length > 0) {
      out.$x = gone;
      any = true;
    }
    return any ? out : undefined;
  }
  if (Array.isArray(prev) && Array.isArray(next) && prev.length === next.length) {
    const items: Record<string, unknown> = {};
    let any = false;
    for (let i = 0; i < next.length; i++) {
      const p = makePatch(prev[i], next[i]);
      if (p !== undefined) {
        items[String(i)] = p;
        any = true;
      }
    }
    return any ? { $i: items } : undefined;
  }
  if (isObject(next) || Array.isArray(next)) return { $: next };
  return next; // a number, a string, a boolean or null (also when `prev` was an object or array: the value is replaced)
}

/**
 * `base` with the patch laid over it: a NEW value; `base` is not changed (the parts that did not change are shared with it).
 * A patch that does not fit (a key or an item that is not there) throws: the caller asks for a whole world.
 */
export function applyPatch(base: unknown, patch: Patch): unknown {
  if (!isObject(patch)) return patch; // a primitive: the new value
  if ('$' in patch) return patch.$;
  if ('$i' in patch) {
    if (!Array.isArray(base)) throw new Error('patch: items of something that is not an array');
    const items = patch.$i as Record<string, unknown>;
    const copy = base.slice();
    for (const index of Object.keys(items)) {
      const i = Number(index);
      if (!Number.isInteger(i) || i < 0 || i >= copy.length) throw new Error(`patch: no item ${index}`);
      copy[i] = applyPatch(copy[i], items[index]);
    }
    return copy;
  }
  if (!isObject(base)) throw new Error('patch: keys of something that is not an object');
  const copy: Record<string, unknown> = { ...base };
  const gone = patch.$x;
  if (Array.isArray(gone)) for (const key of gone) delete copy[String(key)];
  for (const key of Object.keys(patch)) {
    if (key === '$x') continue;
    copy[key] = applyPatch(base[key], patch[key]);
  }
  return copy;
}
