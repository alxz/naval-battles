// LS-3b (your wish 18 Dec): the short messages near your ship (the boatswain's calls, the lookout's, the news) stay twice as long as
// before. Every one of them is also written to the MESSAGES list (SeaScene adds it there when it shows the message).
export const TOAST_FACTOR = 2;

/** How long a message shows, in ms, when it used to show `baseMs`. */
export function toastMs(baseMs: number): number {
  return Math.round(baseMs * TOAST_FACTOR);
}
