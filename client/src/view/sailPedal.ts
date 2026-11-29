// The sails as a gas pedal (your test, 29 Nov: "+" had to be tapped again and again). Pure, no Phaser.

/**
 * One frame of holding the sail key or button. A tap gives one step (the caller does it on the press); held longer than
 * `delaySeconds` the sails go on changing by `perSecond` of the full sail until the key is let go or the end (0 or 1) is reached.
 * Returns the new hold time and the sail level wanted (null: nothing to change this frame).
 */
export function sailPedal(
  held: number,
  direction: 1 | 0 | -1,
  level: number,
  seconds: number,
  delaySeconds: number,
  perSecond: number,
): { held: number; level: number | null } {
  if (direction === 0) return { held: 0, level: null };
  const now = held + seconds;
  if (now <= delaySeconds) return { held: now, level: null };
  const next = Math.max(0, Math.min(1, level + direction * perSecond * seconds));
  return { held: now, level: next === level ? null : next };
}
