/** GN-2: where the per-gun circles of a side go: rows of at most 6 (a frigate's 12 guns = 2 rows), 7 px apart, from the key disc outwards. */
export function gunDotLayout(guns: number, _dir: 1 | -1): { dx: number; dy: number }[] {
  const perRow = 6;
  const rows = Math.ceil(guns / perRow);
  const out: { dx: number; dy: number }[] = [];
  for (let i = 0; i < guns; i++) {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    out.push({ dx: col * 7, dy: (row - (rows - 1) / 2) * 8 });
  }
  return out;
}
