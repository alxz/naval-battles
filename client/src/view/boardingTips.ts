// M4e-5b (your test 6 Dec: "what is [I+A]? Can every button get a tip?"): the tips of the boarding screen. Pure: the words
// for each control, a wrap into lines, and the timing rules (hover on a computer, long press on a touch screen).
// The numbers in the words come from data/boarding.json, so a tip never tells an old rule.
import { WAVE } from '../sim/data';

export type TipKey =
  | 'ropes' | 'boarders' | 'snipers' | 'holders'
  | 'line1' | 'line2' | 'defSnipers' | 'cutters'
  | 'grape' | 'grenades' | 'armour' | 'rum' | 'nets'
  | 'cardRush' | 'cardVolley' | 'cardHold' // BS-1b: the three big cards
  | 'pikes' | 'cut' | 'mastsD' | 'board' | 'guard' | 'mastsA' | 'men' | 'aim'
  | 'auto' | 'ransom' | 'offer' | 'leave' | 'strike' | 'ready' | 'details' | 'back' | 'menu' | 'sum' | 'pay' | 'fight'
  | 'labels' | 'letters' | 'log' | 'sound';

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
    case 'cardRush':
      return `RUSH: OVER THE RAIL WITH COLD STEEL. BEATS VOLLEY, LOSES TO HOLD. THE WINNER FIGHTS +${pct(WAVE.styleWin - 1)}, THE LOSER -${pct(1 - WAVE.styleLose)}.`;
    case 'cardVolley':
      return `VOLLEY: ALL MUSKETS AT ONCE. BEATS HOLD, LOSES TO RUSH. THE WINNER FIGHTS +${pct(WAVE.styleWin - 1)}, THE LOSER -${pct(1 - WAVE.styleLose)}.`;
    case 'cardHold':
      return `HOLD: CLOSE RANKS AND LET THEM COME. BEATS RUSH, LOSES TO VOLLEY. THE WINNER FIGHTS +${pct(WAVE.styleWin - 1)}, THE LOSER -${pct(1 - WAVE.styleLose)}.`;
    case 'pikes':
      return 'MOST MEN AT THE RAIL WITH PIKES, THE NETS UP. MEETS THEIR BOARDERS HARD, BUT FEW CUT THE ROPES.';
    case 'cut':
      return 'MANY MEN WITH AXES AT THEIR ROPES. ALL ROPES CUT: THE SHIPS PART AND YOU ARE FREE.';
    case 'mastsD':
      return `EVERY PLACE IN THE MAST TOPS FILLED: ${WAVE.shots} SHOTS EACH. PRESS AGAIN TO CHOOSE THE TARGET: THEIR BOARDERS OR THEIR OFFICER.`;
    case 'board':
      return 'ALL MEN OVER THE RAIL. NOBODY GUARDS THE ROPES.';
    case 'guard':
      return `MEN STAND BY THE ROPES: A GUARDED ROPE IS CUT ${pct(1 - WAVE.holderFactor)} LESS OFTEN. MORE ROPES, FEWER BOARDERS.`;
    case 'mastsA':
      return `EVERY PLACE IN THE MAST TOPS FILLED: ${WAVE.shots} SHOTS EACH. PRESS AGAIN TO CHOOSE THE TARGET: THEIR ROPE CUTTERS OR THEIR OFFICER.`;
    case 'men':
      return 'WHERE MOST OF THE MEN GO. THE BOSUN CHOOSES UNTIL YOU DO. YOUR CHOICE STAYS FOR THE NEXT WAVES.';
    case 'aim':
      return 'WHOM THE MEN IN THE TOPS SHOOT AT. AN OFFICER DOWN: HIS CREW FIGHTS WORSE TO THE END.';
    case 'auto':
      return 'THE BOSUN CHOOSES AND FIGHTS EVERY WAVE FOR YOU. TOUCH ANY CHOICE TO TAKE BACK COMMAND.';
    case 'ransom':
      return 'DEMAND A SHARE OF THEIR GOLD. IF THEY PAY, THE SHIPS PART. FROM THE SECOND WAVE.';
    case 'offer':
      return 'OFFER A SHARE OF YOUR GOLD. IF THEY TAKE IT, THEY CAST OFF. THEY MAY NAME THEIR OWN SUM.';
    case 'leave':
      return 'CAST OFF YOUR ROPES AND SAIL AWAY. YOU LOSE NOTHING MORE.';
    case 'strike':
      return 'STRIKE YOUR COLOURS: GIVE UP THE SHIP. PRESS TWICE TO BE SURE.';
    case 'ready':
      return 'CHOOSE A STYLE FIRST. READY STARTS THE WAVE AT ONCE; WHEN THE COUNT ENDS IT STARTS BY ITSELF. ENTER OR SPACE DOES THE SAME.';
    case 'details':
      return 'THE EXACT NUMBERS OF MEN AND THE ITEMS FOR THE NEXT WAVE.';
    case 'back':
      return 'BACK TO THE STYLES. YOUR NUMBERS STAY.';
    case 'menu':
      return 'MORE BUTTONS: AUTO, GOLD, THE LOG, THE NUMBERS, SOUND.';
    case 'sum':
      return 'THE SHARE OF THE GOLD. A STRONGER ENEMY WANTS MORE.';
    case 'pay':
      return 'PAY, AND THE SHIPS PART. THE FIGHT IS OVER.';
    case 'fight':
      return 'NO GOLD CHANGES HANDS. THE FIGHT GOES ON.';
    case 'letters':
      return 'THE SIZE OF THE LETTERS IN THE WHOLE GAME: SMALL, NORMAL, LARGE.';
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
