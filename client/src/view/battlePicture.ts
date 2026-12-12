/** VIL-5: the numbers behind the village picture (pure; the drawing is in scenes/VillageBattle.ts). */
export const MAX_FIGURES = 10;
export const MEN_PER_FIGURE = 4;

/** How many figures show n men (one figure is about four men, at most ten; one man still shows one). */
export function figuresFor(men: number): number {
  return men <= 0 ? 0 : Math.min(MAX_FIGURES, Math.max(1, Math.ceil(men / MEN_PER_FIGURE)));
}

/** How many boats the party needs: 2 to 4 by its size (12 men to a boat). */
export function boatsFor(men: number): number {
  return Math.max(2, Math.min(4, Math.ceil(men / 12)));
}
