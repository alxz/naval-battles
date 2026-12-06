// M4e-5b (your test 6 Dec: "what is [I+A]? Can every button get a tip?"): the tips of the boarding screen. Pure: the words
// for each control, a wrap into lines, and the timing rules (hover on a computer, long press on a touch screen).
// The numbers in the words come from data/boarding.json, so a tip never tells an old rule.
import { WAVE } from '../sim/data';

export type TipKey =
  | 'ropes' | 'boarders' | 'snipers' | 'holders'
  | 'line1' | 'line2' | 'defSnipers' | 'cutters'
  | 'style'
  | 'grape' | 'grenades' | 'armour' | 'rum' | 'nets'
  | 'rush' | 'balanced' | 'careful'
  | 'auto' | 'ransom' | 'offer' | 'leave' | 'strike' | 'attack' | 'hold'
  | 'labels' | 'log' | 'sound';

/** A computer: the mouse rests this long on a control before its tip shows. */
export const HOVER_SECONDS = 1.0;
/** A touch screen (or a held mouse button): a press this long shows the tip instead of doing the action. */
export const LONG_PRESS_SECONDS = 0.55;
/** A press that moves farther than this (px) is a drag, not a long press. */
export const PRESS_SLOP_PX = 6;
/** A tip shown by a long press stays this long after the finger lifts. */
export const TIP_STAY_SECONDS = 3.5;

const pct = (k: number): string => `${Math.round(k * 100)}%`;

export function tipText(key: TipKey): string {
  switch (key) {
    case 'ropes':
      return `GRAPPLING ROPES, THROWN WITH THE FIRST WAVE. UP TO ${WAVE.menPerRope} MEN CROSS ON EACH. EVERY ROPE NEEDS A HOLDER.`;
    case 'boarders':
      return 'THE MEN WHO CROSS AND FIGHT THEIR FIRST LINE. A QUARTER OF YOUR CREW ALWAYS STAYS IN RESERVE.';
    case 'snipers':
      return `MUSKETS UP IN THE RIGGING: ${WAVE.shots} SHOTS EACH AT THEIR CUTTERS. A HIT MAY KILL AN OFFICER.`;
    case 'holders':
      return `MEN WHO GUARD THE ROPES: A GUARDED ROPE IS CUT ${pct(1 - WAVE.holderFactor)} LESS OFTEN.`;
    case 'line1':
      return 'YOUR FIRST LINE AT THE RAIL. IT MEETS THE BOARDERS. IF IT BREAKS, THEY REACH YOUR DECKS.';
    case 'line2':
      return 'YOUR SECOND LINE ON THE DECK. IT FIGHTS ONLY WHEN LINE 1 BREAKS: THE LAST STAND.';
    case 'defSnipers':
      return `MUSKETS UP IN THE RIGGING: ${WAVE.shots} SHOTS EACH AT THEIR BOARDERS. A HIT MAY KILL AN OFFICER.`;
    case 'cutters':
      return 'MEN WITH AXES AT THEIR ROPES. EVERY ROPE CUT: FEWER MEN CROSS. ALL ROPES CUT: THE SHIPS PART.';
    case 'style':
      return `TAP TO CHANGE. RUSH BEATS VOLLEY, VOLLEY BEATS HOLD, HOLD BEATS RUSH (+${pct(WAVE.styleWin - 1)}). THEY: THEIR STYLE IN THE LAST WAVE.`;
    case 'grape':
      return `A LOAD OF GRAPE BEFORE THE WAVE: THEIR FIRST LINE STARTS ${pct(WAVE.grapeShare)} WEAKER. USES ONE ITEM.`;
    case 'grenades':
      return `GRENADES: +${pct(WAVE.grenadeFactor - 1)} STRENGTH IN THIS WAVE. USES ONE ITEM.`;
    case 'armour':
      return `BREASTPLATES: ${pct(1 - WAVE.armourLoss)} FEWER OF YOUR MEN FALL IN THIS WAVE. USES ONE ITEM.`;
    case 'rum':
      return `RUM: +${pct(WAVE.rumPower - 1)} STRENGTH, BUT YOUR SNIPERS AIM ${pct(1 - WAVE.rumAim)} WORSE. USES ONE ITEM.`;
    case 'nets':
      return `BOARDING NETS: THE FIRST WAVE OF BOARDERS IS ${pct(1 - WAVE.netsFactor)} WEAKER. USES ONE ITEM.`;
    case 'rush':
      return 'A READY PLAN: MANY MEN FORWARD, FEW KEPT BACK. FAST, BUT COSTLY.';
    case 'balanced':
      return 'A READY PLAN: AN EVEN SHARE OF MEN IN EVERY ROLE.';
    case 'careful':
      return 'A READY PLAN: FEWER MEN FORWARD, MORE SNIPERS AND GUARDS. SLOW, BUT SAFE.';
    case 'auto':
      return 'THE BOSUN PLANS AND FIGHTS EVERY WAVE FOR YOU. TAP AGAIN TO TAKE BACK COMMAND.';
    case 'ransom':
      return 'DEMAND A SHARE OF THEIR GOLD. IF THEY PAY, THE SHIPS PART. FROM THE SECOND WAVE.';
    case 'offer':
      return 'OFFER A SHARE OF YOUR GOLD. IF THEY TAKE IT, THEY CAST OFF. FROM THE SECOND WAVE.';
    case 'leave':
      return 'CAST OFF YOUR ROPES AND SAIL AWAY. YOU LOSE NOTHING MORE.';
    case 'strike':
      return 'STRIKE YOUR COLOURS: GIVE UP THE SHIP. TAP TWICE TO BE SURE.';
    case 'attack':
      return 'SEND THIS WAVE WITH THE PLAN ABOVE. ENTER OR SPACE DOES THE SAME.';
    case 'hold':
      return 'MEET THIS WAVE WITH THE PLAN ABOVE. ENTER OR SPACE DOES THE SAME.';
    case 'labels':
      return 'BUTTON LABELS: I+A = ICONS AND WORDS, I = ICONS ONLY, A = WORDS ONLY. TAP TO SWITCH.';
    case 'log':
      return 'THE WHOLE LOG OF THIS BOARDING: EVERY WAVE, LOSSES, STYLES. ALSO AFTER THE FIGHT.';
    case 'sound':
      return 'SOUND ON OR OFF (THE WHOLE GAME). THE O KEY DOES THE SAME.';
  }
}

/**
 * Break a text into lines no wider than `maxW`, by whole words; `width` measures a string (a real text picture on the
 * screen, or chars x px in tests). A word too long for a line is kept whole on its own line.
 */
export function wrapWords(text: string, maxW: number, width: (s: string) => number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter((w) => w !== '')) {
    const next = line === '' ? word : `${line} ${word}`;
    if (line !== '' && width(next) > maxW) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line !== '') out.push(line);
  return out;
}

/** Where a tip box goes: above the control if there is room, else below; kept inside the screen (whole pixels). */
export function tipBox(
  control: { x: number; y: number; w: number; h: number },
  w: number,
  h: number,
  screen: { w: number; h: number },
  margin = 4,
): { x: number; y: number; w: number; h: number } {
  const x = Math.round(Math.min(Math.max(margin, control.x + control.w / 2 - w / 2), screen.w - margin - w));
  const above = control.y - 4 - h;
  const y = above >= margin ? above : Math.min(control.y + control.h + 4, screen.h - margin - h);
  return { x, y: Math.round(y), w, h };
}
