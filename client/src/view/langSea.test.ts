// L10N-2b: the texts of the sea as the game really makes them: nothing English may be left in Russian or French but the names of ships and captains.
import { afterEach, describe, expect, it } from 'vitest';
import mapJson from '../data/map.json';
import { SHIP_CLASSES } from '../sim/data';
import { DICTIONARIES, shown, speak } from './lang';
import { shortMessage } from './shortMessage';

afterEach(() => speak(null));

const TEXTS = [
  'PORT FEE: 40 GOLD', 'PORT ROYAL: FREE IN AND OUT FOR 5 MIN', 'CARGO SOLD: +120 GOLD', '12 T IN HAVANA', '+300 GOLD (BOUNTY 100) (20 TO THE CROWN) IN PORT ROYAL', '+300 GOLD (BOUNTY 100) IN PORT ROYAL', '+300 GOLD (20 TO THE CROWN) IN TORTUGA', '+300 GOLD IN TORTUGA',
  'YOU LOST 5 MEN, THEY LOST 13. TRY AGAIN IN 20 S', '1 FRIEND COME TO YOUR FIGHT', '3 FRIENDS COME TO YOUR FIGHT', 'THE HELMSMAN GOES ROUND CUBA', 'A PIRATE CLOSE BY: FULL SAILS, A WIDE BERTH', 'A FOREIGN WARSHIP: WE ATTACK',
  '34 MEN GO OVER. OLD SLOOP SCUTTLED: FEW MEN', '34 MEN GO OVER. OLD SLOOP SCUTTLED', '34 MEN GO OVER. OLD FRIGATE TO PORT: ~400 GOLD', '12 MEN GO, 30 STAY. SOLD AT PORT FOR ~400 GOLD', 'FLUYT TAKEN! AUTO IN 12 S', 'FLUYT TAKEN!', '+120 GOLD, 12 T CARGO, 4 MEN JOIN  GOLD ABOARD 300', 'GOLD ABOARD 300',
  'BOARDING 30 vs 12  WAVE 2/4', 'BOARDED! 30 vs 12  WAVE 2/4', 'G: BOARD SLOOP (FEW MEN!)', 'CLOSE IN SLOOP (STRUCK)', 'CLOSE IN', 'WAIT 12 S',
  'WRECKAGE IN THE WATER, ON THE PORT BOW, 450 M. COME ALONGSIDE SLOWLY', 'SMOKE ON A BEACH: CASTAWAYS, AHEAD, 450 M. COME ALONGSIDE SLOWLY', '5 MEN JOIN THE CREW (2 OLD HANDS)', 'FOUND: 40 GOLD AND A CASK OF CHAIN SHOT', '"...A WRECK DRIFTING..." MARKED ON YOUR CHART, ON THE STARBOARD BEAM', 'SMOKE SEEN ON A BEACH, HE SAYS. MARKED ON YOUR CHART, ASTERN',
  'ABOUT 1500 M ON THE STARBOARD BOW, NEAR PORT ROYAL', 'ABOUT 1500 M AHEAD, 2.5 K M SOUTH-EAST OF ISLET 25', 'ABOUT 900 M ASTERN, 900 M NORTH OF TORTUGA', 'IN SIGHT: ABOUT 900 M ASTERN, OFF JAMAICA', 'IN OPEN WATER',
  'GOAL: SINK 3 SHIPS 1/3', 'GOAL: TAKE 2 VILLAGES 0/2', 'GOAL: TAKE A VILLAGE 0/1', 'GOAL DONE: 2 VILLAGES TAKEN', 'GOAL: THE VIP ABOARD: SAIL TO HAVANA (4:10 LEFT)', 'GOAL: THE SPY ABOARD: SAIL TO HAVANA', 'GOAL: SURVIVE 8 MIN, 3:20 LEFT', 'GOAL: EARN 1500 MORE GOLD 200/1500', 'EARN 4000 MORE GOLD', 'CUBA NORTH EAST. NO ANSWER: ACCEPTED', 'CUBA NORTH EAST: NO ANSWER, TERMS TAKEN', 'GOAL: REACH TORTUGA', 'GOAL: SINK THE BIGGEST FRIGATE',
  'BRING THE SPY TO HAVANA', 'MEET THE SPY AT HAVANA', 'SINK 3 SHIPS: DONE', '1 OF 3', '3:20 LEFT', 'LAND THE AGENT AT HAVANA', 'INTO THE CIRCLE AT THE PORT CENTRE, ONLY AT NIGHT', '200+50 GOLD FROM HAVANA', '200 GOLD FROM THE CROWN', 'HULL 80%, 340 M FROM YOU',
  'THE AGENT ABOARD: TO HAVANA (THE CENTRE CIRCLE), AFTER DARK FOR 200 GOLD', 'THE SCOUT ABOARD: TO HAVANA FOR 200 GOLD. DELIVER IT SAFE: IF YOUR SHIP SINKS OR THE TIME RUNS OUT, THE JOB IS LOST.', 'THE SPY LANDED AT HAVANA: 200 GOLD PAID (JOB 3 DONE)', 'THE SCOUT MET AT HAVANA: 200 GOLD PAID', 'YOU RAN THE BLOCKADE OF HAVANA: 200 GOLD PAID (JOB 3 DONE). 200 GOLD IS IN YOUR CHEST. THE PORT REMEMBERS A CAPTAIN WHO KEEPS HIS WORD.',
  'HUNT THE FRIGATE (SINK OR TAKE HER) FOR 300 GOLD. SHE IS ABOUT 1500 M AHEAD, OFF CUBA', 'GREAT DEED! 900 GOLD PAID', 'THE CARGO WAITED TOO LONG',
  'SPAIN IS YOUR ENEMY', 'THE DUTCH ARE YOUR ENEMY', 'THE DUTCH HAVE LOST YOU', 'SPAIN HAS LOST YOU', '2 SHIPS AND A BOAT WITH SURVIVORS CAN TELL SPAIN IN 1:20. STOP THEM: PIN !', '1 SHIP CAN TELL SPAIN IN 1:20. STOP THEM: PIN !', 'A BOAT WITH SURVIVORS CAN TELL SPAIN. TAKE THEM UP: PIN !', 'YOU HIT A SHIP OF ENGLAND. 2 MORE HITS AND ENGLAND WILL HUNT YOU', 'WITNESS 1:20',
  'QUICK WORK! A CHEST OF 300 GOLD, 4 GRAPE AND 5 CHAIN BROADSIDES, AND A TREASURE MAP FLOAT UP. THE CURSE IS BROKEN', 'A CHEST OF 300 GOLD, 4 GRAPE AND 5 CHAIN BROADSIDES FLOAT UP. THE CURSE IS BROKEN', 'A CHEST OF 90 GOLD FLOATS UP, AND A MAP. THE CREW CHEERS AND CROSSES ITSELF', '4 STILL STAND. A NECK GROWS A NEW HEAD IN 12 SECONDS: GET THEM ALL DOWN', 'HER HOARD FLOATS UP: 900 GOLD IS YOUR SHARE. THE COOK ASKS IF ANYBODY LIKES TONGUE',
  'A WHIRLPOOL OPENS IN 20 SECONDS, ABOUT 900 M ASTERN, OFF CUBA: KEEP AWAY!', 'A CHEST: 300 GOLD AND A CASK OF GRAPE SHOT. SAILS ON THE HORIZON: THEY HEARD THE SPADES', 'BOUGHT IN A TAVERN: A CIRCLE ON YOUR CHART, AHEAD. SAIL IN, WATCH THE SHORE', 'WE ARE THROUGH, AND THE CREW BLUSHES. SOMETHING DRIFTS BY THE SHORE, ABOUT 900 M ASTERN, OFF CUBA: MARKED ON YOUR CHART', 'A WATERSPOUT, ON THE PORT BEAM, 300 M! KEEP CLEAR',
  'FRIGATE? (BY HER SHAPE)', 'NOT KNOWN, A LARGE SHIP', 'SPAIN (MAY BE FALSE)', 'ABOUT 12 A SIDE', '12 A SIDE, 2 BOW, 2 STERN', '12 A SIDE', '4 M/S NOW, UP TO ABOUT 9', '4 M/S NOW, UP TO 9', '80%, REPAIRING', 'ABOUT 70%', '80%, 90%', 'SOUTH-EAST', '340 M', 'A LEAK: WE TAKE WATER',
  'Your flag is spain (by the compass). Ships of spain are friends; pirates and other nations are enemies.', "Taken by the brigantine's boarders", 'Sunk by the whirlpool',
  'JOB DONE: SPAIN +5, NOW +12', 'DUTCH GUILD: FRIEND', 'A SERVICE DONE: +5, NOW +31', '40 GOLD FOR THE LOAD. SPAIN -8, YOU ARE A CHEAT THEN, NO WORK THERE FOR A DAY', 'SPAIN -8, NO WORK THERE FOR A DAY', 'LEVEL 3!', 'HAVANA PAYS 30 GOLD MORE FOR THE PRIZE', 'SINK OR TAKE THE FRIGATE 7', 'THE CAPTAIN OF THE FRIGATE 7 IS IN IRONS: 280 GOLD PAID (JOB 1 DONE)',
  'BOSUN: HULL 40%! MAKE FOR PORT, OR STRIKE SAILS TO MEND', 'BOSUN: HULL 40%! MAKE FOR PORT,\nOR STRIKE SAILS TO MEND', 'COURSE 045  HEADWIND - TACKING', 'COURSE 045', 'MENDING RUDDER 12 S', 'MENDING GUN 12 S', 'MENDING FORE SAIL 12 S', 'FORE SAIL, GUNS: 2', 'A PORT GUN IS BROKEN', 'HER STARBOARD GUN IS BROKEN', 'THE GUN STANDS AGAIN', 'FIGHTING THE FIRE 3 S', 'HELM: 150 M', 'HELM: STERN', 'RAKE HER STERN!', 'FRIGATE SUNK', 'RAIN: SHIPS ARE SEEN BY THEIR LANTERNS',
  'SHE ATTACKS: THE FLYING DUTCHMAN', 'SHE ATTACKS: THE GHOST SHIP', 'SHE ATTACKS: THE GUNS OF CAICOS SOUTH', 'FRIGATE: AT PEACE (NETHERLANDS). AGAIN = WAR', 'GUNS SILENT: FRIGATE', 'BADLY HURT: FRIGATE', 'NOTHING TO ATTACK IN SIGHT', // CR-5a
  'Lost 5 of 30 men; 25 hold it; plunder 90 gold', 'Lost 5 of 30 men; 25 hold it', 'treasury 90 gold aboard, chain and grape refilled', 'Your men walk free, 90 gold kept', '12 men walk to your next village, 90 gold kept', 'tap the new place for point 2', 'click: new point (4 max) or pick one up  M: done', 'wind from NNE', 'LEVEL II', 'BOARDING WON!',
];

describe('L10N-2b the sea speaks the language of the player', () => {
  for (const l of ['ru', 'fr'] as const) {
    const ours = new Set(Object.values(DICTIONARIES[l]).flatMap((e) => (typeof e === 'string' ? [e] : Object.values(e).filter((x): x is string => typeof x === 'string'))).flatMap((s) => s.toUpperCase().split(/[^A-ZÀ-ÿŒ]+/)));
    it(`${l}: whole messages, as they are made`, () => {
      speak(l);
      const left: string[] = [];
      for (const t of TEXTS) {
        const s = shown(t);
        const foreign = s.toUpperCase().split(/[^A-ZÀ-ÿŒ]+/).filter((w) => w.length > 1 && w !== 'II' && !(l === 'fr' ? ours.has(w) : ['ESC'].includes(w)));
        if (s === t && !/^[\d%, +:]+$/.test(t) && l === 'ru') left.push(`${t} => the same`);
        else if (foreign.length > 0) left.push(`${t} => ${s}`);
      }
      expect(left).toEqual([]);
    });
    it(`${l}: ports, islands and classes have names of their own`, () => {
      const names = [...mapJson.islands.map((i) => i.name), ...Object.values(SHIP_CLASSES).map((c) => c.name)];
      for (const n of names) for (const k of [n, n.toUpperCase()]) expect(DICTIONARIES[l][k], k).toBeTruthy();
    });
    it(`${l}: the short messages of a phone are short`, () => {
      speak(l);
      for (const title of ['SAIL!', 'THE HYDRA!', 'NIGHT FALLS', 'SQUALL', 'BOARDING REPELLED!', 'HAVANA FIRES ON YOU', 'PORT FEE: 40 GOLD', 'YOU WERE SEEN', 'THE PARTY IS ASHORE']) {
        const s = shortMessage({ title, line: 'FREE IN AND OUT FOR 5 MIN', good: true });
        expect(s.words.length, s.words).toBeLessThanOrEqual(22);
        expect(s.words, title).not.toMatch(/[:,;]$/);
      }
    });
  }
});
