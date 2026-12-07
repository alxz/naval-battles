// The auto-bot arena log (M3 step 2): plain lines a person can read, kept to a fixed size.
// Pure: no Phaser and no browser here; the scene stores it and offers it as a download.

import { ABOUT, creditLine } from './about';
import { skillsText } from '../sim/skills';
import { loadableAmmo } from '../sim/ammo';
import { crewOf, crewShare, sailShare } from '../sim/condition';
import { damageSpeedFactor } from '../sim/step';
import { ARENA, pilotScore } from '../sim/arena';
import { compassPoint, headingRadToBearingDeg, twaDeg } from '../sim/angles';
import { BOTS, DAMAGE, GUNS, ISLANDS, SHIP_CLASSES, SHORE, WIND, WORLD } from '../sim/data';
import { distanceToLand, touchesLand } from '../sim/land';
import { nearestPort, PORTS } from '../sim/port';
import { PortStats } from './portStats';
import type { ArenaState, ShipState, SimEvent, World } from '../sim/types';
import { battleName } from './wanted';

/** 3r: the ring round a port in which ships are counted as crowding it (the safe water and the approach). */
const CROWD_M = 700;

/** Your ship in a battle against bots (the log names it YOU). */
export const BATTLE_PLAYER_ID = 1;

/** Which build wrote the log. Change it with every delivery, so a log says which code it came from. */
/** Audit 5 Dec: the median of the strength ratios, one decimal ("-" when there are none). */
export function medianRatio(ratios: readonly number[]): string {
  if (ratios.length === 0) return '-';
  const a = [...ratios].sort((x, y) => x - y);
  const m = a.length % 2 ? a[(a.length - 1) / 2]! : (a[a.length / 2 - 1]! + a[a.length / 2]!) / 2;
  return m.toFixed(1);
}

export const BUILD_LABEL = 'M4c 1 (M4c-1 7 Dec, sides (D97): TO BATTLE! asks for your side; PIRATE (black flag, pirate bots are friends, every nation a prize), NAVY (a nation drawn by the battle seed, its ships are friends, pirates and the rest enemies), RENEGADE (black flag against all, as before); friends are your team and fight the nearest enemy; goals by side (D99): pirate sinks 3 ships or takes a prize, navy sinks a pirate or 3 enemies; the first message and a log line name the side; the boarding screen shows your own flag). Before: M4f 3 (M4f-3 7 Dec, responsive windows: a small phone (568 x 320) no longer gets a canvas bigger than the screen (the CSS size was left at the first guess 640 x 360 when the zoom stayed 1), so the messages, results, plunder and pause windows are whole; two 4 h arenas close M3c and M4). Before: M4f 2 (M4f-2 6 Dec, your test of M4f-1: the world no longer turns by default (the Tuning switch stays); 15 s cease-fire between two ships after a boarding that ends without a capture (parted, ransom, thrown back, left: no hits between the pair, bots do not fire at each other); a result card in the middle of the boarding screen after every wave (killed, lost, men left, ropes, stock; a tap, Enter or 6 s closes it); the ship console (I, a click on your ship panel, a long press on a phone): crew, reserve, veterancy, ropes, items, chain and grape; the end banner wraps its lines inside the plate; the Solo battle is kept in the session storage every 4 s and when the page is hidden, the page picks it up again after a reload (paused, SESSION RESTORED log line), and the game pauses when the page goes to the background). Before: M4f 1 (M4f-1 6 Dec, your test of 5c: the world turns around your ship (it stays in the middle, bow to the north-east; the sea, islands, ships and shots turn, the HUD and the ship pictures stay upright; compass, minimap frame, edge arrows, double-tap aim and auto zoom follow the turn); a Tuning switch "world turns (not the ship)" brings back the old look (kept in the browser; the arena always keeps the sea still); new binoculars icon in a half turn with sea-green glass). Before: M4e 5c (M4e-5c 6 Dec, phone pass: binoculars at the right edge above the gun strip (no frame; the PC icon too), the gear a button of the top panel, no angle and range panel on touch screens, cannon pictures on the fire buttons (the seconds over a faint gun while reloading), pinch zoom works like the wheel (spreading past the widest zoom opens the spyglass; iOS page gestures blocked; two fingers never fire a double tap), the splash asks to turn an upright phone and lays out again when turned (no stale title line); boarding veterancy (bots born with up to 0.4 by gunnery, traders 0.15; +0.05 for a fought boarding won; snipers aim better, line power x (1 + 0.2 x vet); vet in the skills log line; your gain on the boarding log); boarding sounds musket, steel, roar (tools/make_sounds.py); pause table without the class column, closer lines on a low screen; brigantine and frigate strike less: class factor 0.7 -> 0.15, target 10-25% of their lost fights). Before: M4e 5b (M4e-5b 6 Dec, your test of 5a: taking a prize as your ship sends the old one to port as your prize with a prize crew (sold there), or scuttles it when too few men are left (OLD SHIP log line, no more "sunk by the shore guns"); your prizes are green on the chart and the minimap and do not hold the time back; time x2 / x4 slows to x1 for a ship within 450 m (was 600); the boarding screen: ships fill the scene (the bigger one sets the scale), 1.5 x wider, flags on staffs apart from the ships, crews by nation (pirates in four kinds of clothes, Spanish soldiers in morion and breastplate, sailors; officers and captains in black and gold hats), boarding nets, debris in the water after the first wave, big muzzle flashes, grenade bursts and smoke that drifts with the wind, BOARDED! on a red header blinking yellow, a sound button, the log also after the fight, a tip on every control (mouse rest 1 s or long press)). Before: M4e 5a (M4e-5a 6 Dec: text on the boarding screen always fits its box (steps down in size, shorter wordings, cut as a last resort); pictograms for ropes / boarders / snipers / holders / items / presets / AUTO / ransom / leave / strike / attack / hold / pay / refuse / log; texts snap to whole pixels (ship bars no longer step with the heading, range-ring labels, distance labels and port names no longer tremble); the title plate is as tall as its lines; boarding waves sound; WAVE log lines name both styles and the crossing). Before: M4e 4 (M4e-4 5 Dec: the boarding screen for your defence in Solo: LINE 1 / LINE 2 / SNIPERS / CUTTERS, NETS / GRENADES / ARMOUR / RUM, HOLD!, their ransom demand as a PAY / REFUSE card (AUTO answers by the bots rule), OFFER a ransom (a bot attacker takes half with poor odds, three quarters with fair ones, all only when strong and shaken), STRIKE with a second tap to confirm; log lines STRIKES and RANSOM REFUSED; the defeat banner waits for CONTINUE). Before: M4e 3 (M4e-3 5 Dec: the boarding screen for your grapple in Solo: the ships side by side, crews, ropes, flags and officers, sliders ROPES / BOARDERS / SNIPERS / HOLDERS, STYLE, items, RUSH / BALANCED / CAREFUL, AUTO, RANSOM, LEAVE, ATTACK!, a wave animation and the boarding log; your defence stays AUTO until M4e-4; WITHDRAWS and LIFEBOAT LOST log lines; a boat is taken by a hull within 15 m going at most 6 m/s, with a SLOW DOWN: LIFEBOAT hint; BOARD warns FEW MEN!; the events of your own commands reach the log (your BOARDS line)). Before: M4e 2b (audit 5 Dec: the arena and the gear ask for the code of the day in every build, one right code opens both until the page is reloaded; boarding v2 calibrated (more ropes for small crews, the decks fight line 2 and half the reserve, decks taken = ship taken, a wider roll, repelled by losses only while losing the exchange, after 4 waves a defender outnumbered 1.6 to 1 gives up, no defender bonus in a wave); no wave after a paid ransom; the bar says WAVE n/4; phone: a double tap on the open sea shows the fire buttons for 10 s, the next one fires toward the tap). Before: M4e 2 (M4e-1 + M4e-2, 5 Dec: the splash screen (TO BATTLE! / HOW / ARENA, A GAME BY AZAP, TAP TO SET SAIL on a touch screen) and the arena code of the day WORD-DD (tools/arena_code.py); boarding v2: waves every 6 s of game time (snipers, ropes and cutters, the clash with line 1, a breakthrough to the decks, morale, styles RUSH > VOLLEY > HOLD > RUSH, presets and the bot planner, ransom, ropes and items from the ship stock, WAVE / PARTED / RANSOM log lines). Before: M4d 9 (auction 2, 5 Dec: the sold prize melts away; in Solo it comes back under its new flag with a second ring flash and the bell; in the arena it stays hidden until it is given back elsewhere). Before: M4d 8b (5 Dec: the game is renamed Cane, Salt & Gunpowder, by AZap; data/about.json, the log header names the game and its author). Before: M4d 8 (M4d-8 5 Dec, audit fixes: phone shot button always shown; double tap gives the guns back to the hand-set angle after the salvo; bots do not rescue boats while chasing or fighting; prize voyage clock stops in port water; prize on the block stops dead, heading normalised; iPad keeps fire buttons). Before: M4d 7 (M4d-7 4 Dec: a double tap aims 8% far; phone fire buttons only in contact with an enemy (700 m, fainter); lifeboats: 25% of the crew, at most 12 men, min 2 (a sloop now gets a boat); STRUCK line says whether the winner has the men to board). Before: M4d 6 (M4d-6 4 Dec: a double tap (phone) or double click (computer) on an enemy ship you can see fires the gun side that points at it, at the elevation that reaches it; out of range = nothing). Before: M4d 5b (M4-12b 4 Dec: the auction waits until the prize reaches the centre circle, turns once each way (5 s + 5 s), the ring flickers faster, then flashes white and bursts into sparks; M4-11b: lifeboats are drawn from the world (taken aboard = gone), they rock, pulse a ring and blink at the end; a green ring at the rescuer). Before: M4d 5 (M4-11 / M4-12 4 Dec: bots sail to lifeboats in sight and take the men aboard (rescueSeekM 700 m); a prize in port water is auctioned for 10 s (it turns three times clockwise and back, a glowing ring, AUCTION, three bells, a flash at the sale) before it is sold; AUCTION: log line). Before: M4d 4 (M4d-4 4 Dec: phone: rudder arrows bigger in the bottom corners, sail and gun strips at the screen edges, GOALS [+] in the bottom band beside MESSAGES; arena results table uses the measured line height so it stays clear of the buttons). Before: M4d 3 (M4d-3 4 Dec: chart zoom (pinch, wheel, [+] [-], drag); shot menu on a long press of L / R / B / S; sail and gun strips with notches on a phone; goal line folded with foes and gold inside ([+]); target card: class only, distance and speed on one line with Y; no speed on the chevron). Before: M4d 2 (M4d-2 4 Dec: phone top buttons in a sliding panel (chevron, 4 s); MESSAGES strip top left on a computer, steps aside on a phone while a toast / window / banner shows; big messages window [+] with Solo paused; foes list folded on a computer ([+]); target speed on the card (Y)). Before: M4d 1 (M4d-1 4 Dec: the MESSAGES strip (a tap opens a list of the last messages, drag or wheel to scroll): boarding, rescue and prize messages are kept in a log). Before: M4 10 (M4-10 4 Dec: bold pirates board with 0.9 x the crew, brigantine and frigate strike x0.7; a defender strikes in a boarding only when it has fewer men (boardStrikeRatio); log splits strikes at sea / in a boarding; arena results table with scroll; waving flags; phone toast at the bottom; no N key; rescue and prize-sold messages). Before: M4 9 (M4-9 3 Dec: the caravel strikes less (class factor 0.35); bold pirates (50% of pairs, crew 1.2 x) board a sound target, so some boardings are repelled). Before: M4 8 (M4-8 3 Dec: the log summary counts surrenders per lost fight (sunk + taken) by class; 4 h arena check). Before: M4 7 (M4-7 3 Dec: more Solo ships (6-8); shelling your own prize -10% per hit over 2 in 10 s; sinking a beaten ship salvages 5% gold + 1% crew; sold prize shows the port flag, no black sails; win / lost-men toast 10 s; gold + ship price line; chaser diamonds only with a foe in the arc; chart click sets route; bigger lifeboat; final screen spacing). Before: M4 6b (your test 3 Dec: the player boards: G or the BOARD button when alongside (hull gap 15 m, relative speed 5 m/s; the hint says CLOSE IN / SLOW DOWN), a fight bar BOARDING 34 vs 12 and grapple ropes, a plunder window after a capture (1 take the ship, 2 send as prize, 3 sink it, 4 let it go; the sea waits), taking a ship moves you into it (the old hull sinks, your id, flag, skills and gold stay), a ship you take counts for the goal like a sunk one, your prizes are no foes; a PLUNDER WINDOW log line); M4 3 (D94 prizes: after a capture the captor sends a prize (prize crew, captor flag and team, sails to a port, sold for half its value, can be retaken), scuttles it or releases it (bot rule); arena counts a capture as a win and gives the ship back when its prize voyage ends; your test 3 Dec: traders throw cargo only with the hunter within 450 m, 30% of what is left, 45 s apart, barrels and crates float, crates by the flag show the hold; H screen: struck / boarding / prize / crew / gold / hold per ship and the game counters; the (+) arena table fits as many rows as the screen holds, columns C (captures) and GOLD); M4 2 (D93 boarding: command board within 15 m hull gap and 5 m/s, ships locked, 2 s rounds (up to 6), losses k x the other power, defender x1.1, a beaten crew x0.7; capture when the defender strikes or has no men; repelled at 25% crew or half the boarders lost, 30 s wait; D94 plunder gold and cargo, 5% of the beaten crew join (D64), then scuttled (prize choices in M4-3); bots board struck enemies, pirates board slow weakly manned ones; BOARDS / REPELLED / CAPTURED log lines); M4 1 (D92 surrender: a bot ship strikes its colours after losing men (chance 0 at 40% crew, 1 at 20%, x trader, black flag, poor odds, fear; a sound hull holds on), a hopeless trader strikes to a black flag close by; struck: sails down, no fire, white flag, re-hoists after 90 s with no captor within 500 m; STRUCK / REHOISTS log lines); M3b 3ae (your wish 2 Dec: ten more fishing villages, a picture only: Cuba north-west, north-east and south-west, Grand Cayman north and south, Isla de la Juventud south, Jamaica south, Saona, Turks, Tortuga north); M3b 3ad (your notes 2 Dec 21:05: breastworks of sandbags and stones round shore guns (a mighty one on the Gonave gun), Port Royal outpost with 2 barracks and a small pier, Leogane south gun at the shore, Santo Domingo west gun nearer the shore, Tortuga guns spread on both shores of the bay, Gonave light at the island centre); M3b 3ac (your notes 2 Dec: few ships in the haven and Havana: a port stop counts inside 150 m, pirates route to the haven; guns, circles, markets and Leogane hall moved per port); M3b 3ab (your notes 2 Dec: towns reach farther inland (large 95 houses, medium 56, streets to 170 m, more cross streets); the pirate haven has a fort with bastions and a moat round its gun); M3b 3aa (your test 2 Dec 19:48: no turning beam, only a burning light in the lantern; the ships at the quays lie half-turned (45 degrees) in a 3/4 view; shore guns within 260 m of the town where the shore allows; the 4th gun of Leogane stands on Gonave); M3b 3z (your wishes 2 Dec: a big lighthouse with a turning light and a rocky cliff on the Havana spit and on Gonave opposite Leogane, a 4th gun on the east shore of Leogane aimed at the harbour, forest and hills cleared round the towns, fields of sugar cane inland of Havana, Santiago, Santo Domingo and San Juan); M3b 3y (your questions 2 Dec: the pirate haven has 3 shore guns and an intruder in its safe water (a ship of a nation, or a trader that is not a smuggler: 12% of the traders by ship id) is outlawed at once; the ships at the quays are the real fluyt and caravel pictures, standing still along the piers, with their own sail colour and the port flag); M3b 3x (your wish 2 Dec: two big ships at the quay of every medium town (Santiago, Tortuga, Leogane), a picture only); M3b 3w (your decision 2 Dec: the pirate haven on Isla de la Juventud, D86: Pirate Haven in the lagoon, no shore guns, 2 berths, 90% repair, safe water for all; renegades and pirate-flag ships may use it, other ships may not, it is a small harbour (ships up to 70 m); no renegade is outlawed there); M3b 3v (your wish 2 Dec: two villages and a lagoon with a channel on Isla de la Juventud (the future pirate haven, a picture only), a bigger Tortuga (760 x 180 m, a medium town)); M3b 3u (your wish 2 Dec: Havana bay an oval west-east (920 x 480 m) with a 320 m strait that is wider to the east, Santiago the same (840 x 400 m, strait 320 m), guns moved to the new mouths; the mask is tools/maps/caribbean-mask.png = your naval_map_base_2000x1300.png); M3b 3t (your idea 2 Dec: every port counts traders (and those with cargo), warships, offenders and offenders sunk since the start; shown under the port name in the arena (Tuning > Auto-bot > port counters) and in the log summary); M3b 3s (4 h log 2 Dec 14:38: a hunter that has waited 4 min outside a port for the same enemy gives it up for 10 min and goes back to its cruise; SIEGE: log line); M3b 3r (your log 2 Dec 12:37: a name label for every ship of the arena (32 slots, it was 12 for 20 bots), PORT: log lines and a ports summary per port); M3b 3q (your test 2 Dec 10:14: labels over every ship (24 slots, it was 8), snow only on the deck and ice on the top of the sides (none on sails, masts, yards), a ship that lies against a shore closer than its length no longer turns its bow into the land, a ship sails a wider angle when the straight course to its goal is slow for the wind; M3c: Cuba is 7.4 km long (it was 11), Havana and Santiago lie in round bays behind a 220-240 m strait, Isla de la Juventud with the Canarreos islets, the Cayman islands; world 17.6 x 8.2 km); M3b 3p (your wish 2 Dec: the world grows to 21.4 x 8.2 km so all of Cuba lies inside the map and can be sailed round, with a seventh port, Havana (Spain, large town, 3 guns); M3b 3o (your log 1 Dec 18:47: a fleeing ship that works free twice in the same trap first sails to an open-water point by a planned way (escapePoint, escapeSeconds), the Port Royal fluyt that ran aground 24 times); 3n (your test 1 Dec 18:47: snow only on the deck rail, the top of the sides and a few spars, never on sails; no elves, no wreath; a Santa hat to the right of the bars; a * in the arena table and the foes list; Acklins: big frozen lakes, snow mountain ranges free of trees, penguins redrawn); 3m (your test 1 Dec: Christmas look 2: snow on the sails, two elves and a Santa hat on the decorated ships (a hat in the foes list too), bigger baubles resting on the top edge of the panels with fir sprigs, Acklins under snow with firs, frozen lakes, ice and penguins); 3l (your test 1 Dec: bots no longer pick a target that slips in and out of a port\'s safe water (targetFringeM, no more chase / idle flip-flop at Port Royal), the shore guard also steers ships on a route and ships coming into a port (groundings at the Leogane bend); Christmas look 1 Dec - 7 Jan: snow and baubles on the panels, minimap and chart, a garland on PAUSED / ARENA RESULTS, snow and a wreath on 10% of the ships, a Tuning switch); 3k (your test 30 Nov: a renegade in any port\'s safe water is an offender there at once (shore guns, no repair), bots hold fire near law-abiding ships in safe water (bystanderClearM), warships patrol under full sail, a shore guard keeps fighting ships off the land (shoreGuardM)); 3j (review 30 Nov: route room to the shore rounded UP to the hull reach (a fluyt had 30 m for a 32.5 m reach) plus routeMarginM 8 with a fallback in harbours, a second grounding in the same place starts working free at once, the arena summary counts separate groundings); 3i (your test 30 Nov: a bot waiting off a port no longer sails to the far shore of the bay (waiting point in open water), a slow touch of hulls scrapes (scrapeHull), a ship at the sea end of the pier is docked and mended (quay), a bot under the black flag uses no ordinary port, port names in the world, towns with streets, squares, a churchyard away from the shore, warehouses, no trees in towns; M3b 3h (your test 29 Nov 16:07: shore guns, houses, church, watch tower and forts from above with a little depth (pseudo-3D), guns aimed at the harbour entrance and no crew, a town hall and nobles houses in large ports, a church with a spire; M3b 3g (your test 29 Nov 13:33: houses with an east wall and shadows, guns, piers, boats and the watch tower in the same side view (boats upright), no gun or tower on a house, no church over houses (buildings keep their roof room), the watch tower stands behind its gun; M3b 3f (your test 29 Nov 12:38: houses, church, town hall, watch towers and trees drawn in a three-quarter side view, a walled fort with bastions in the big ports (no star), shore guns inside an earth bank, guns of Santo Domingo and San Juan round the safe-water circle, no cliffs near ports, fishing villages on the islands, a bot avoiding a harbour no longer turns onto the shore (caravels south of Leogane); M3b 3e (your wishes 29 Nov: islands with palms, cactus, bay cedar, lignum vitae and rocky peaks, cliffs on the rocky shore, rich port towns with piers, boats, roads, church, star forts, towers and shore guns with crews, gulls, flashes at the muzzle, Santo Domingo and San Juan harbours cut into the land, big ships keep more room to the shore); M3b 3d (your test 29 Nov: a bot in port waters no longer beats against the wind: straight to the anchorage inside the tow circle, full sail while beating, sails off 10% sooner; Santiago inside its round bay (tow 330 m); the chart fills a touch screen (cross to close, long press = route), port and island names never overlap; hold + / - (or W / S) = gas pedal for the sails); M3b 3c (your log 29 Nov: the shore turn never points the bow into the wind (frigates lay in irons among the rocks), working free again at the same place is longer and takes another heading, routes keep 90 m off the storm band, the map closes strips under 260 m between a coast and the storm band, the aground log line shows mode / heading / route); M3b 3b (review 28 Nov: long trips start and end on the open sea, first and last legs planned on the fine grid; Tortuga channel wider; Port Royal inside its harbour, the Palisadoes joined to Jamaica; smoother coasts; port towns, owner flags and shore guns drawn; 3 guns a port; trees, bushes and rocks on the land; port names and flags on the chart); M3b 3 (the Caribbean map, D48 / D83: Windward Passage 15.2 x 7.2 km, 6 ports with owners, storm band at the edge, land drawn in tiles, bots plan long trips on a coarse grid, 20 bots in the arena, your start in Solo comes from the map); M4b 5b-3 (sail colours, D78: a separate cloth layer tinted canvas / cream / grey-brown, tanned on some traders, black only for renegades); M4b 5b-2b3 (test switch Tuning > Solo: pirates hide (false flag); the battle log names a false flag at the start); M4b 5b-2b2 (review fixes: only deliberate rams count, a respawn gets its birth flag back, the screen shows the flag your ship believes, integer hash for false flags); M4b 5b-2b (renegades and false flags, D82: an offender or the bot with the most rams hoists the black flag for good; a bot with no sinking for 10 min may turn pirate under its old flag; a false flag shows beyond 300 m; RENEGADE / PIRATE (hidden) log lines); M4b 5b-2a2 (time x2/x4 slows to x1 only for a ship within 600 m; the game stops while the win / lose banner is up); M4b 5b-2a (Solo test aids: time x1/x2/x4 held at x1 while a ship is in view, T or the new button; the autopilot sets the sails; TEST switch bots hunt me); M4b 5b-1 (default routes: 3 stops by lot, sailed round; traders port to port, warships and pirates island to island, D79; ROUTE log line); M3b 2b (chart buttons big at the sides on touch screens; the goal is in the battle log); M3b 2 (a goal in Solo: sink the named pirate or 3 ships, D77); M3b 1b (DONE closes the chart; a route point is picked up with a tap and put down with the next; phone buttons as in your mock-up; arena results list in two columns); D73 autopilot (your route on the chart, N; rudder only; tacks against a headwind), the bosun below half the hull, at least one pirate in a battle; M4b step 5d2 (bots start 1100-2000 m away in a battle too, PORT BLOCKED log line, loser: player); M4b step 5d (a bot gives up a port after 3 groundings or working free near it and tries another, D74; foes list in a battle, mode and target over bots in the arena, bots start 1100-2000 m away, smaller ship panel on a computer, D75); M4b step 5c (a ram hurts again only after 2 s apart; shore guns fire only at what the port sees: fog, range, heard shots (D72); bots steer with a dead band and a slow helm; every bot mode change is logged); M4b step 5a (fog banks for the rules, a shot reveals the shooter within 1200 m, rough hull at 200-450 m, no smoke of unseen ships, wrecks hidden by land); M4b step 4 (arena switch: everything / what the watched bot sees, key B; log lines SIGHTED / LOST SIGHT for every pair); M4b review 22 Nov (search ends at the last known place, flag and deck ranges fixed); M4b step 3 (the screen shows only what your ship knows: ships out of sight are not drawn, a dot at the edge, arrows and the target card by sight); M4b step 2 (bots decide only from their contacts: no shot at what they cannot see, a search at the last known place, a cruise when nothing is known); M4b step 1 (perception lists); M3 step 8b + 8 (camera in the middle, smoke and gun-port fire, Space fires the bow chaser, out of the inlet along its line, trade stops off the mouth; 7f: chasers not trained, stern bar at the bottom, one-line arena table, arena size 4-10; 7e: 10 bots, chaser bars, wheel look-out, phone layout; wrecks fade, solo speed; bow chasers, ESC pause, minimap view, bot skills: seamanship, gunnery, courage, loner/pack; runners pick their course) after 7b + 7d, 21 Nov 2026';
/** M3b 3j: a grounding this soon after the ship's last one counts as a repeat of the same trap. */
const REPEAT_AGROUND_SECONDS = 60;

/** A ship aground longer than this is "stuck": it gets a line of its own. */
export const STUCK_SECONDS = 20;
/** A ship that spawns closer to land than this gets a WARNING line. */
export const SPAWN_LAND_WARN_M = 60;

/** Keep at most this many lines (about 1 MB; M4b step 4: the sight lines add about 1,000 an hour); the oldest go first. */
export const LOG_MAX_LINES = 12000;
/** A table of the scores every this many game seconds. */
export const STANDINGS_EVERY_SECONDS = 120;

/** M4b step 4: the sight levels as words (1 something there, 2 silhouette, 3 flag, 4 hull / sails / crew). */
export const SIGHT_LEVEL_WORDS = ['', 'a sail', 'silhouette', 'flag', 'deck'] as const;

/** "SIGHTED: #1 A (sloop) sees #4 B (frigate): silhouette, 870 m" (`again`: it was in view before). */
export function sightedLine(world: World, watcherId: number, otherId: number, level: number, distance: number, again: boolean, heard = false): string {
  // M4b step 5a: `heard` = it gave itself away by firing (behind land or in fog).
  return `SIGHTED${again ? ' again' : ''}: ${who(world, watcherId)} ${heard ? 'hears the guns of' : 'sees'} ${who(world, otherId)}: ${heard ? 'gunfire' : SIGHT_LEVEL_WORDS[level] ?? '?'}, ${Math.round(distance)} m`;
}

/** "LOST SIGHT: #1 A (sloop) loses #4 B (frigate) behind land, 520 m, last seen at (x, y)". */
export function lostSightLine(world: World, watcherId: number, otherId: number, x: number, y: number, distance?: number, why?: 'land' | 'range'): string {
  const how = why === 'land' ? ' behind land' : why === 'range' ? ' out of sight range' : '';
  return `LOST SIGHT: ${who(world, watcherId)} loses ${who(world, otherId)}${how}${distance !== undefined ? `, ${distance} m` : ''}, last seen at (${x}, ${y})`;
}

/** "mm:ss" (or "h:mm:ss") of game time. */
export function clock(seconds: number): string {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const two = (n: number): string => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${two(m)}:${two(s % 60)}`;
}

/** "the port of Isla Verde" for a port index. */
export function portName(port: number): string {
  return `the port of ${PORTS[port]?.name ?? '?'}`;
}

/** A short fingerprint of a piece of data (FNV-1a, 32 bits, in hex): equal data, equal fingerprint. */
export function fingerprint(value: unknown): string {
  const text = JSON.stringify(value);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** "N 045 (NE)" for a wind that comes from this direction. */
function windText(fromRad: number, strength: number): string {
  const b = Math.round(headingRadToBearingDeg(fromRad));
  return `from ${String(b).padStart(3, '0')}\u00b0 ${compassPoint(b)}, strength ${strength.toFixed(2)}`;
}

/** Where a ship is, and how far the nearest land and port are: "(x, y), land 310 m (Gull Rock), port 1200 m". */
export function placeText(x: number, y: number): string {
  const land = distanceToLand(x, y, ISLANDS);
  const port = nearestPort(x, y);
  const landText = land.distance === 0 ? `ON LAND (${land.name})` : `land ${Math.round(land.distance)} m (${land.name})`;
  return `(${Math.round(x)}, ${Math.round(y)}), ${landText}${port ? `, port ${Math.round(port.distance)} m` : ''}`;
}

/**
 * The top of the log: which code and which data made it. When the developer's islands or numbers
 * differ from the ones in the workspace, the fingerprints differ, and that is the first thing to check.
 */
export function headerLines(world: World, seed: number): string[] {
  const lines = [
    `build: ${BUILD_LABEL}`,
    `data fingerprints: islands ${ISLANDS.length} shapes ${fingerprint(ISLANDS)}, ships ${fingerprint(SHIP_CLASSES)}, guns ${fingerprint(GUNS)}, damage ${fingerprint(DAMAGE)}, bots ${fingerprint(BOTS)}, shore ${fingerprint(SHORE)}, arena ${fingerprint(ARENA)}, wind ${fingerprint(WIND)}, world ${fingerprint(WORLD)}`,
    `sea: x ${WORLD.minX}..${WORLD.maxX}, y ${WORLD.minY}..${WORLD.maxY}, reef ${WORLD.reefWidth} m; wind ${windText(world.wind.fromRad, world.wind.strength)}`,
    `ports: ${PORTS.map((p) => `${p.name} at (${Math.round(p.x)}, ${Math.round(p.y)}), ${p.guns?.length ?? 0} guns`).join('; ') || 'none'}`,
    `seed ${seed}`,
  ];
  return lines;
}

/** "#3 Black Gull (brigantine)"; a ball owner below 0 is a shore battery: "the shore guns of ...". */
export function who(world: World, shipId: number): string {
  if (shipId < 0) return `the shore guns of ${PORTS[-shipId - 1]?.name ?? 'a port'}`;
  const pilot = world.arena?.pilots.find((p) => p.shipId === shipId);
  const ship = world.ships.find((s) => s.id === shipId);
  if (pilot) return `#${pilot.number} ${pilot.name} (${ship?.shipClass ?? '?'})`;
  // M3 step 7d: a battle against bots has no names: YOU, or the class and number.
  if (!world.arena && ship) return ship.id === BATTLE_PLAYER_ID ? `YOU (${ship.shipClass})` : `${battleName(ship, BATTLE_PLAYER_ID)}${ship.nation ? ` [${ship.nation}]` : ''}`;
  return `ship ${shipId}`;
}

/** The score table, best first. */
export function standings(arena: ArenaState, world: World): string[] {
  const rows = [...arena.pilots].sort((a, b) => pilotScore(b) - pilotScore(a) || a.losses - b.losses);
  return rows.map((p) => {
    const hitRate = p.balls > 0 ? (p.hullHits / p.balls).toFixed(2) : '-';
    return `   ${who(world, p.shipId).padEnd(32)} score ${pilotScore(p).toFixed(1).padStart(5)}  wins ${String(p.wins).padStart(3)}  escapes ${String(p.escapes ?? 0).padStart(3)}  losses ${String(p.losses).padStart(3)}  balls ${String(p.balls).padStart(4)}  hull hits ${String(p.hullHits).padStart(4)}  hits/ball ${hitRate}`;
  });
}

export class ArenaLog {
  private lines: string[] = [];
  private nextStandings = STANDINGS_EVERY_SECONDS;
  private dropped = 0;
  private readonly max: number;

  // What the log keeps count of, for the summary at the end (not stored between visits).
  private classes = new Map<string, ClassTally>();
  private agroundSince = new Map<number, number>();
  private lastAgroundAt = new Map<number, number>();
  private stuckWarned = new Set<number>();
  private finishDecisions = 0;
  private finishAttacks = 0;
  private finishKills = 0;
  private finishGoing = new Map<number, { enemyId: number; since: number }>(); // who went in to finish whom, and when
  private escapes = 0;
  private strikes = 0; // M4-1: ships that struck their colours
  private rehoists = 0;
  private boardings = 0; // M4-2
  private captures = 0;
  private repelled = 0;
  private contested = 0; // M4e-2: grapples of a ship that had not struck
  private contestedCaptures = 0;
  private contestedRatios: number[] = []; // audit 5 Dec: attacker men / defender men of each contested grapple
  private parted = 0;
  private ransoms = 0;
  private ransomGold = 0;
  private waves = 0;
  private plunderGold = 0;
  private joinedMen = 0;
  private prizeChoices: Record<string, number> = {}; // M4-3
  private prizesSold = 0;
  private prizeGold = 0;
  private prizesLost = 0;
  private retaken = 0;
  private lifeboats = 0; // M4-5
  private rescued = 0;
  private berthWaits = 0;
  private sieges = 0; // 3s
  private ramDecisions = 0;
  private ramTries = 0;
  private ramHits = 0;
  private rammers = 0;
  private onLandWarned = new Set<number>();
  private nextWatch = 0;
  private lastWind: { fromRad: number; strength: number } | null = null;
  private collisions = 0;
  private ammoHits: Record<string, number> = { round: 0, chain: 0, grape: 0 };
  private menLost = 0;
  private sailsTorn = 0;
  private collisionDamage = 0;
  private warnings = 0;
  // M3 step 7b
  private leaves: Record<string, number> = { fear: 0, odds: 0, trader: 0 };
  private jettisons = 0;
  private desperateRams = 0;
  private sternSalvos = 0;
  private bowShots = 0;
  /** M3 step 7c: wins and losses by skill level (low / mid / high seamanship and gunnery). */
  private readonly skillWins: Record<string, { wins: number; losses: number }> = {};
  private landHits = 0;
  // M4b step 1 (perception): how often ships saw, lost and forgot each other (counted, not written line by line).
  private sightFirst = 0;
  private sightBetter = 0;
  private sightAgain = 0; // M4b step 4: back in view after it was lost
  private sightLost = 0;
  private sightForgotten = 0;
  private sightSamples = 0; // how many updates of the lists were counted
  private sightVisible = 0; // ... and how many ships were in view in all of them
  private escapePoints = 0;
  // 3r: who is in a port's safe water now, and the visits and crowding per port (index = PORTS index).
  readonly portStats = new PortStats(PORTS.length); // 3t
  private inPort = new Map<number, number>();
  private portVisits: number[] = [];
  private portCrowdSeconds: number[] = []; // ship-seconds spent within CROWD_M of the port (safe water included)
  private portCrowdMax: number[] = [];
  // M3 step 7d (a battle against bots): balls and hull hits per ship, and the result
  private shots = new Map<number, { balls: number; hits: number; hullLost: number }>();
  private sunkShips: string[] = [];


  constructor(max = LOG_MAX_LINES) {
    this.max = max;
  }

  private tally(shipClass: string): ClassTally {
    let t = this.classes.get(shipClass);
    if (!t) {
      t = { ships: 0, wins: 0, escapes: 0, strikes: 0, strikesInBoarding: 0, captures: 0, captured: 0, losses: 0, lifeSeconds: 0, shoreDeaths: 0, agroundCount: 0, agroundRepeats: 0, agroundSeconds: 0, stuck: 0, unsticks: 0 };
      this.classes.set(shipClass, t);
    }
    return t;
  }

  /** A line that needs a person's eyes: it is counted and shown in the summary. */
  warn(seconds: number, text: string): void {
    this.warnings++;
    this.add(seconds, `WARNING: ${text}`);
  }

  add(seconds: number, text: string): void {
    this.lines.push(`${clock(seconds).padStart(8)}  ${text}`);
    const over = this.lines.length - this.max;
    if (over > 0) {
      this.lines.splice(0, over);
      this.dropped += over;
    }
  }

  /** M3 step 7c: count a win or a loss for the skill levels of this ship (ships without skills are left out). */
  private skillTally(ship: ShipState | undefined, what: 'wins' | 'losses'): void {
    if (!ship || ship.seamanship === undefined) return;
    const sea = ship.seamanship < 0.97 ? 'low' : ship.seamanship > 1.08 ? 'high' : 'mid';
    const gun = ship.battleSkill < 4 ? 'low' : ship.battleSkill > 6 ? 'high' : 'mid';
    for (const key of [`sea ${sea}`, `gun ${gun}`]) (this.skillWins[key] ??= { wins: 0, losses: 0 })[what]++;
  }

  get size(): number {
    return this.lines.length;
  }

  /** M4f-2: the lines, for the session save; and putting them back after the page loaded again (the summary counters start again). */
  exportLines(): string[] {
    return [...this.lines];
  }

  importLines(lines: readonly string[]): void {
    this.lines = [...lines];
  }

  /** Read what happened in this frame's events and write the lines worth keeping. */
  record(world: World, events: readonly SimEvent[]): void {
    this.portStats.record(events, world.ships);
    const now = world.tick * (1 / 30);
    const arena = world.arena;
    if (world.sight && world.tick % 10 === 0) {
      for (const s of world.sight) {
        this.sightSamples++;
        this.sightVisible += s.contacts.filter((c) => c.visible).length;
      }
    }
    for (const e of events) {
      if (e.type === 'hit') {
        this.ammoHits[e.ammo] = (this.ammoHits[e.ammo] ?? 0) + 1;
        this.menLost += e.crewLost;
        this.sailsTorn += e.sailsLost;
        if (e.zone === 'hull') this.shotsOf(e.byShipId).hits++;
        this.shotsOf(e.shipId).hullLost += e.hullLost;
      }
      if (e.type === 'gunFired') {
        this.shotsOf(e.shipId).balls += e.balls ?? 1;
        if (e.side === 'stern') this.sternSalvos++;
        if (e.side === 'bow') this.bowShots++;
      }
      if (e.type === 'landHit') this.landHits++;
      if (e.type === 'sighted') {
        if (e.first) this.sightFirst++;
        else if (e.again) this.sightAgain++;
        else this.sightBetter++;
        // M4b step 4: a line when a ship comes into view (first time or again), not for a better level.
        if (e.first || e.again) this.add(now, sightedLine(world, e.shipId, e.otherId, e.levelNow ?? e.level, e.distance, !e.first, e.heard));
      }
      if (e.type === 'lostSight') {
        this.sightLost++;
        this.add(now, lostSightLine(world, e.shipId, e.otherId, e.x, e.y, e.distance, e.why));
      }
      if (e.type === 'forgotten') this.sightForgotten++;
      if (e.type === 'targetChosen') {
        // A trader (M3 step 7b) does not hunt: it keeps an eye on the nearest danger.
        const trader = SHIP_CLASSES[world.ships.find((x) => x.id === e.shipId)?.shipClass ?? '']?.trader === true;
        this.add(now, `${who(world, e.shipId)} ${trader ? 'keeps an eye on' : 'goes after'} ${who(world, e.targetId)}, ${Math.round(e.distance)} m away`);
      }
      else if (e.type === 'sunk' && e.byShipId === -2) {
        // M4e-5b: an empty old hull left by the player (the OLD SHIP line says why); no killer, nobody's win.
      }
      else if (e.type === 'sunk') {
        const winner = arena?.pilots.find((p) => p.shipId === e.byShipId);
        const by = world.ships.find((s) => s.id === e.byShipId);
        const full = by ? hullOf(world, by.id) : 0;
        const left = by && full > 0 ? ` (the winner has ${Math.round((100 * by.hull) / full)}% of its own hull left)` : '';
        const wins = !arena ? '' : e.byShipId < 0 ? `Nobody's win, ${arena.totalWins} in all` : `Wins: ${winner?.wins ?? 0} for it, ${arena.totalWins} in all`;
        if (!arena) this.sunkShips.push(`${clock(now)} ${who(world, e.shipId)} by ${who(world, e.byShipId)}`);
        // M3 step 7a fix: the killer is often already an offender ('outlaw') when its last ball lands
        // (the port law marks it in the same step), so the attack is remembered from its decision.
        const going = this.finishGoing.get(e.byShipId);
        const finished = world.bots.find((b) => b.shipId === e.byShipId)?.mode === 'finish' || (going !== undefined && going.enemyId === e.shipId && now - going.since <= BOTS.finishSeconds + 5);
        if (finished) this.finishGoing.delete(e.byShipId);
        if (finished) this.finishKills++;
        this.add(now, `SUNK: ${who(world, e.shipId)} sunk by ${who(world, e.byShipId)}${left}${finished ? ' (a finishing attack in safe water)' : ''}. ${wins}`);
        this.lines.push(`            ${this.sinkDetails(world, e)}`);
        const loser = world.ships.find((x) => x.id === e.shipId);
        const pilot = arena?.pilots.find((x) => x.shipId === e.shipId);
        if (loser) {
          const t = this.tally(loser.shipClass);
          t.losses++;
          t.lifeSeconds += pilot?.sinceSeconds ?? 0;
          if (e.byShipId < 0) t.shoreDeaths++;
        }
        if (by) this.tally(by.shipClass).wins++;
        this.skillTally(by, 'wins');
        this.skillTally(loser, 'losses');
        this.endAground(now, e.shipId, false, world);
      } else if (e.type === 'skills') {
        this.add(now, `${who(world, e.shipId)} skills: ${skillsText(world.ships.find((sh) => sh.id === e.shipId), world.bots.find((b) => b.shipId === e.shipId))}`);
      } else if (e.type === 'respawn') {
        const land = distanceToLand(e.x, e.y, ISLANDS);
        const skills = skillsText(world.ships.find((sh) => sh.id === e.shipId), world.bots.find((b) => b.shipId === e.shipId));
        this.add(now, `${who(world, e.shipId)} is back at sea at ${placeText(e.x, e.y)}${skills ? `; ${skills}` : ''}`);
        if (land.distance < SPAWN_LAND_WARN_M) this.warn(now, `${who(world, e.shipId)} appeared only ${Math.round(land.distance)} m from land (${land.name})`);
      }
      else if (e.type === 'offender') {
        const how = e.reason === 'fired' ? 'fired in its safe water' : e.reason === 'outlaw' ? 'came into its safe water under the black flag (a renegade)' : 'hit a ship in its safe water';
        this.add(now, `PORT LAW: ${who(world, e.shipId)} ${how}: an offender of ${portName(e.port)}, the shore guns open fire`);
      } else if (e.type === 'pardoned') this.add(now, `PORT LAW: ${who(world, e.shipId)} is pardoned by ${portName(e.port)}`);
      else if (e.type === 'escaped') {
        this.escapes++;
        const ship = world.ships.find((x) => x.id === e.shipId);
        if (ship) this.tally(ship.shipClass).escapes++;
        this.escapePoints += e.points ?? 0.5;
        this.add(now, `ESCAPED: ${who(world, e.shipId)} got away from ${who(world, e.byShipId)} ${e.how === 'port' ? 'into safe water' : 'out of reach'} (+${e.points ?? 0.5} of a win)${ship ? ` [${conditionText(ship)}]` : ''}`);
      } else if (e.type === 'peace') this.add(now, `PEACE after ${e.totalWins} wins: nobody attacks any more; hurt ships sail to port`);
      // Bots (M3 step 4c / 5).
      else if (e.type === 'botUnstick') {
        const ship = world.ships.find((x) => x.id === e.shipId);
        if (ship) this.tally(ship.shipClass).unsticks++;
        const mode = world.bots.find((b) => b.shipId === e.shipId)?.mode ?? '?';
        this.add(now, `${who(world, e.shipId)} made no way for ${BOTS.stuckCheckSeconds} s (mode ${mode}${ship?.aground ? ', aground' : ''}): works free heading ${Math.round(headingRadToBearingDeg(e.headingRad))}\u00b0 at ${placeText(e.x, e.y)}`);
      } else if (e.type === 'finishDecision') {
        this.finishDecisions++;
        if (e.go) {
          this.finishAttacks++;
          this.finishGoing.set(e.shipId, { enemyId: e.enemyId, since: now });
        }
        const why = e.canFinish ? `can sink it (expects ${Math.round(e.expected)} damage, it has ${Math.round(e.enemyHull)} hull)` : `cannot sink it (expects ${Math.round(e.expected)}, it has ${Math.round(e.enemyHull)})`;
        this.add(now, `FINISH? ${who(world, e.shipId)} vs ${who(world, e.enemyId)} in safe water: ${why} -> ${e.go ? (e.canFinish ? 'GOES IN' : 'GOES IN anyway (reckless)') : 'waits outside'}`);
      } else if (e.type === 'ramDecision') {
        this.ramDecisions++;
        if (e.go) this.ramTries++;
        if (e.desperate) this.desperateRams++;
        this.add(now, e.desperate ? `RAM! ${who(world, e.shipId)} cannot get away from ${who(world, e.enemyId)} (${Math.round(e.distance)} m): turns and rams in despair` : `RAM? ${who(world, e.shipId)} vs ${who(world, e.enemyId)} at ${Math.round(e.distance)} m -> ${e.go ? 'RAMS' : 'keeps firing'}`);
      } else if (e.type === 'rammerLearned') {
        this.rammers++;
        this.add(now, `${who(world, e.shipId)} rammed ${who(world, e.enemyId)} on purpose: it is a RAMMER now (chain, grape, ram)`);
      } else if (e.type === 'botLeaves') {
        this.leaves[e.reason] = (this.leaves[e.reason] ?? 0) + 1;
        const why = e.reason === 'fear' ? `its crew is afraid (fear ${e.fear.toFixed(2)})` : e.reason === 'odds' ? `the odds are poor (${e.odds.toFixed(2)})` : `a trader does not fight (odds ${e.odds.toFixed(2)})`;
        const ship = world.ships.find((x) => x.id === e.shipId);
        this.add(now, `LEAVES: ${who(world, e.shipId)} turns away from ${who(world, e.enemyId)}: ${why}${ship ? ` [${conditionText(ship)}]` : ''}`);
      } else if (e.type === 'struck') {
        this.strikes++;
        const ship = world.ships.find((x) => x.id === e.shipId);
        if (ship) this.tally(ship.shipClass).strikes++;
        if (ship && e.reason === 'boarded') this.tally(ship.shipClass).strikesInBoarding++;
        const why = e.reason === 'hopeless' ? 'a hopeless chase under the black flag' : e.reason === 'boarded' ? 'boarded' : `men lost, chance ${Math.round(e.chance * 100)}%`;
        this.add(now, `STRUCK: ${who(world, e.shipId)} strikes its colours to ${who(world, e.byShipId)} (${why}; crew ${Math.round(e.crewShare * 100)}%, hull ${Math.round(e.hullShare * 100)}%)${captorNote(world, e.byShipId)}`);
      } else if (e.type === 'boarding') {
        this.boardings++;
        if (!e.struck) {
          this.contested++;
          this.contestedRatios.push(e.attackers / Math.max(1, e.defenders));
        }
        this.add(now, `BOARDS: ${who(world, e.shipId)} grapples ${who(world, e.targetId)}${e.struck ? ' (struck: taken without a fight)' : ''} (${e.attackers} men against ${e.defenders})`);
      } else if (e.type === 'boardWave') {
        this.waves++;
        this.add(now, `WAVE ${e.wave}: ${who(world, e.shipId)} against ${who(world, e.targetId)}: lost ${e.lostAttackers} / ${e.lostDefenders} men, ropes cut ${e.ropesCut}, ${e.ropesLeft} hold${e.report ? `; styles ${e.report.styleA} / ${e.report.styleD}${e.report.styleWinner ? ` (${e.report.styleWinner} edge)` : ''}, ${e.report.crossed} crossed${e.report.decks ? ', decks reached' : ''}${e.report.broke ? ', a line broke' : ''}` : ''}`);
      } else if (e.type === 'parted') {
        this.parted++;
        this.add(now, `PARTED: every rope of ${who(world, e.shipId)} was cut by ${who(world, e.targetId)} after ${e.waves} waves`);
      } else if (e.type === 'ransom') {
        this.ransoms++;
        this.ransomGold += e.gold;
        this.add(now, `RANSOM: ${who(world, e.targetId)} pays ${who(world, e.shipId)} ${e.gold} gold after ${e.waves} waves`);
      } else if (e.type === 'repelled') {
        this.repelled++;
        this.add(now, `REPELLED: ${who(world, e.shipId)} is thrown back from ${who(world, e.targetId)} after ${e.rounds} rounds (lost ${e.lostAttackers} men, killed ${e.lostDefenders})`);
      } else if (e.type === 'captured') {
        this.captures++;
        if (e.rounds > 0) this.contestedCaptures++;
        this.plunderGold += e.gold;
        this.joinedMen += e.joined;
        const w = world.ships.find((x) => x.id === e.byShipId);
        const v = world.ships.find((x) => x.id === e.shipId);
        if (w) this.tally(w.shipClass).captures++;
        if (v) this.tally(v.shipClass).captured++;
        this.add(now, `CAPTURED: ${who(world, e.shipId)} taken by ${who(world, e.byShipId)} (${e.rounds} rounds, lost ${e.lostAttackers} / ${e.lostDefenders} men; plunder ${e.gold} gold, ${e.cargoT} t cargo; ${e.joined} men join)${e.retaken ? ' RETAKEN from a prize crew' : ''}`);
        if (e.retaken) this.retaken++;
      } else if (e.type === 'prizeAsk') {
        this.add(now, `PLUNDER WINDOW: ${who(world, e.byShipId)} decides about ${who(world, e.shipId)} (take / prize / sink / release)`);
      } else if (e.type === 'yielded') {
        this.add(now, `STRIKES: ${who(world, e.shipId)} strikes to ${who(world, e.byShipId)} after ${e.waves} waves of boarding`);
      } else if (e.type === 'parleyRefused') {
        this.add(now, `RANSOM REFUSED: ${who(world, e.shipId)} refuses ${Math.round(e.share * 100)}% (${e.from === 'attacker' ? 'asked by' : 'offered by'} ${who(world, e.targetId)})`);
      } else if (e.type === 'withdrew') {
        this.add(now, `WITHDRAWS: ${who(world, e.shipId)} casts off from ${who(world, e.targetId)} after ${e.waves} waves`);
      } else if (e.type === 'lifeboatLost') {
        this.add(now, `LIFEBOAT LOST: nobody took the ${e.men} men of ${who(world, e.shipId)} in time`);
      } else if (e.type === 'lifeboat') {
        this.lifeboats++;
        this.add(now, `LIFEBOAT: ${e.men} men of ${who(world, e.shipId)} row away`);
      } else if (e.type === 'rescued') {
        this.rescued += e.men;
        this.add(now, `RESCUED: ${who(world, e.byShipId)} takes ${e.men} men of ${who(world, e.shipId)} aboard`);
      } else if (e.type === 'oldShipSold') {
        this.add(now, `OLD SHIP SOLD: ${who(world, e.byShipId)} sold the old ${e.shipClass} for ${e.gold} gold (took the prize as its ship)`);
      } else if (e.type === 'oldShipSent') {
        this.add(now, `OLD SHIP: ${who(world, e.byShipId)} sends its old ${e.shipClass} to port as a prize (${e.men} men, ~${e.gold} gold when sold): ${who(world, e.shipId)}`);
      } else if (e.type === 'oldShipScuttled') {
        this.add(now, `OLD SHIP: ${who(world, e.byShipId)} scuttles its old ${e.shipClass} (too few men to sail her to port)`);
      } else if (e.type === 'prizeChoice') {
        this.prizeChoices[e.choice] = (this.prizeChoices[e.choice] ?? 0) + 1;
        const what = e.choice === 'prize' ? `sends it as a prize to port (${e.prizeCrew} men)` : e.choice === 'sink' ? 'scuttles it' : e.choice === 'release' ? 'lets it go' : 'moves to it';
        this.add(now, `PRIZE: ${who(world, e.byShipId)} ${what}: ${who(world, e.shipId)}`);
      } else if (e.type === 'salvage') {
        this.add(now, `SALVAGE: ${who(world, e.byShipId)} sinks the beaten ${who(world, e.shipId)} and salvages ${e.gold} gold and ${e.men} men`);
      } else if (e.type === 'auction') {
        this.add(now, `AUCTION: ${who(world, e.shipId)} (prize of ${who(world, e.byShipId)}) is on the block at ${PORTS[e.port]?.name ?? 'a port'}`);
      } else if (e.type === 'prizeSold') {
        this.prizesSold++;
        this.prizeGold += e.gold;
        this.add(now, `PRIZE SOLD: ${who(world, e.shipId)} reached ${PORTS[e.port]?.name ?? 'a port'}: ${e.gold} gold to ${who(world, e.byShipId)}`);
      } else if (e.type === 'prizeLost') {
        this.prizesLost++;
        this.add(now, `PRIZE LOST: ${who(world, e.shipId)} did not reach a port in time`);
      } else if (e.type === 'rehoisted') {
        this.rehoists++;
        this.add(now, `REHOISTS: ${who(world, e.shipId)} hoists its colours again (${who(world, e.byShipId)} did not come to take it)`);
      } else if (e.type === 'jettison') {
        this.jettisons++;
        this.add(now, `${who(world, e.shipId)} throws cargo over the side (${Math.round(e.cargo * 100)}% of the hold, ${Math.round(e.left * 100)}% left) to run faster`);
      } else if (e.type === 'siegeEnded') {
        this.sieges++;
        this.add(now, `SIEGE: ${who(world, e.shipId)} gives up waiting for ${who(world, e.enemyId)} outside the port`);
      } else if (e.type === 'berthWait') {
        this.berthWaits++;
        this.add(now, `${who(world, e.shipId)} finds the berths of ${e.port} full (${e.occupied}/${e.berths}): waits off the port`);
      } else if (e.type === 'routePlanned') {
        this.add(now, `ROUTE: ${who(world, e.shipId)} sails ${e.kind === 'ports' ? 'port to port' : 'island to island'}: ${e.stops.map((s) => `(${Math.round(s.x)}, ${Math.round(s.y)})`).join(' > ')}`);
      } else if (e.type === 'pirateTurn') {
        this.add(now, e.renegade
          ? `RENEGADE: ${who(world, e.shipId)} (${e.was}) ${e.reason === 'law' ? 'broke a port\'s law' : 'rams more than anybody'}: black flag up, it hunts anyone now`
          : `PIRATE (hidden): ${who(world, e.shipId)} sank nobody for 10 minutes and turns pirate under a false ${e.falseFlag} flag`);
      } else if (e.type === 'portBlocked') {
        this.add(now, `PORT BLOCKED: ${who(world, e.shipId)} gives up ${e.port} for ${Math.round(e.seconds)} s (D74: failed to get in)`);
      }
      else if (e.type === 'collision' && (e.damageA > 0 || e.damageB > 0)) {
        this.collisions++;
        this.collisionDamage += e.damageA + e.damageB;
        if (world.bots.some((b) => b.mode === 'ram' && (b.shipId === e.shipA || b.shipId === e.shipB))) this.ramHits++;
        this.add(now, `collision: ${who(world, e.shipA)} (-${Math.round(e.damageA)}) and ${who(world, e.shipB)} (-${Math.round(e.damageB)})`);
      }
    }
    this.watch(world, now);
    if (arena && now >= this.nextStandings) {
      this.nextStandings += STANDINGS_EVERY_SECONDS;
      this.add(now, `standings (wins so far: ${arena.totalWins}):`);
      for (const row of standings(arena, world)) this.lines.push(row);
    }
  }

  /** What a sinking looked like: where, how the loser was sailing, how far the killer was. */
  private sinkDetails(world: World, e: Extract<SimEvent, { type: 'sunk' }>): string {
    const loser = world.ships.find((s) => s.id === e.shipId);
    const killer = world.ships.find((s) => s.id === e.byShipId);
    const bot = world.bots.find((b) => b.shipId === e.shipId);
    const parts = [`at ${placeText(e.x, e.y)}`];
    if (loser) {
      const twa = Math.round(twaDeg(loser.headingRad, world.wind.fromRad));
      const lParams = SHIP_CLASSES[loser.shipClass];
      parts.push(`loser: ${bot?.mode ?? 'player'}, speed ${(e.speedBefore ?? loser.speed).toFixed(1)} m/s, sails set ${Math.round((e.sailLevelBefore ?? loser.sailLevel) * 100)}%, sails left ${Math.round(sailShare(loser) * 100)}%, crew ${crewOf(loser)}, ammo ${loadableAmmo(loser)}${lParams ? `, speed left ${Math.round(damageSpeedFactor(loser, lParams) * 100)}%` : ''}, wind angle ${twa}\u00b0${loser.aground ? ', AGROUND' : ''}${loser.offender ? ', offender' : ''}`);
    }
    if (killer && loser) {
      const kBot = world.bots.find((b) => b.shipId === killer.id);
      const full = SHIP_CLASSES[killer.shipClass]?.hullPoints ?? 1;
      parts.push(`killer: ${kBot?.mode ?? 'player'}, ${Math.round(Math.hypot(killer.x - loser.x, killer.y - loser.y))} m away, hull ${Math.round((100 * killer.hull) / full)}%, ${killer.speed.toFixed(1)} m/s`);
    }
    return parts.join('; ');
  }

  /**
   * 3r (your log 2 Dec: Havana got 6 lines in 2 h): a line `PORT:` when a ship comes into a port's safe water and when it
   * leaves, and a count of the ships round each port (within CROWD_M) for the summary: seconds and the most at one time.
   */
  private watchPorts(world: World, now: number): void {
    const near: number[] = PORTS.map(() => 0);
    for (const ship of world.ships) {
      const was = this.inPort.get(ship.id);
      if (ship.sunk) {
        if (was !== undefined) this.inPort.delete(ship.id);
        continue;
      }
      let at: number | undefined;
      PORTS.forEach((port, k) => {
        const d = Math.hypot(port.x - ship.x, port.y - ship.y);
        if (d <= CROWD_M) near[k]!++;
        // Inside the safe water; leaving needs 20 m more, so that a ship on the edge does not flicker.
        if (d <= DAMAGE.port.safeRange + (was === k ? 20 : 0)) at = k;
      });
      if (at !== was) {
        if (was !== undefined) this.add(now, `PORT: ${who(world, ship.id)} leaves the safe water of ${PORTS[was]?.name ?? '?'}`);
        if (at !== undefined) {
          this.portVisits[at] = (this.portVisits[at] ?? 0) + 1;
          this.portStats.enter(ship, at);
          this.add(now, `PORT: ${who(world, ship.id)} comes into the safe water of ${PORTS[at]?.name ?? '?'}`);
          this.inPort.set(ship.id, at);
        } else this.inPort.delete(ship.id);
      }
    }
    near.forEach((n, k) => {
      this.portCrowdSeconds[k] = (this.portCrowdSeconds[k] ?? 0) + n; // watch() runs once a second
      if (n > (this.portCrowdMax[k] ?? 0)) this.portCrowdMax[k] = n;
    });
  }

  /** Aground and on-land checks, and the wind, once a second of game time. */
  private watch(world: World, now: number): void {
    if (now < this.nextWatch) return;
    this.nextWatch = now + 1;
    this.watchPorts(world, now);
    for (const ship of world.ships) {
      if (ship.sunk) {
        this.endAground(now, ship.id, false, world);
        continue;
      }
      if (ship.aground && !this.agroundSince.has(ship.id)) {
        this.agroundSince.set(ship.id, now);
        this.tally(ship.shipClass).agroundCount++;
        const lastAt = this.lastAgroundAt.get(ship.id);
        if (lastAt !== undefined && now - lastAt <= REPEAT_AGROUND_SECONDS) this.tally(ship.shipClass).agroundRepeats++;
        this.lastAgroundAt.set(ship.id, now);
        const bot = world.bots.find((b) => b.shipId === ship.id);
        const how = bot ? ` [mode ${bot.mode}, heading ${Math.round((ship.headingRad * 180) / Math.PI + 360) % 360}°, ${bot.route ? 'on a route' : 'no route'}]` : '';
        this.add(now, `${who(world, ship.id)} runs aground at ${placeText(ship.x, ship.y)}${how}`);
      } else if (!ship.aground) this.endAground(now, ship.id, true, world);
      const since = this.agroundSince.get(ship.id);
      if (since !== undefined && now - since > STUCK_SECONDS && !this.stuckWarned.has(ship.id)) {
        this.stuckWarned.add(ship.id);
        this.tally(ship.shipClass).stuck++;
        const mode = world.bots.find((b) => b.shipId === ship.id)?.mode ?? '?';
        this.warn(now, `${who(world, ship.id)} is stuck aground for over ${STUCK_SECONDS} s (mode ${mode}, hull ${Math.round(ship.hull)}) at ${placeText(ship.x, ship.y)}`);
      }
      // A ship whose hull touches land without being "aground": it was put there (a spawn) or the collision test missed it.
      const params = SHIP_CLASSES[ship.shipClass];
      const onLand = !!params && !ship.aground && touchesLand(ship, params, ISLANDS);
      if (onLand && !this.onLandWarned.has(ship.id)) {
        this.onLandWarned.add(ship.id);
        this.warn(now, `${who(world, ship.id)} is ON LAND, not aground, at ${placeText(ship.x, ship.y)}, heading ${Math.round(headingRadToBearingDeg(ship.headingRad))}\u00b0`);
      } else if (!onLand) this.onLandWarned.delete(ship.id);
    }
    // The wind: a line when it has turned 15 degrees or changed by 0.1 since the last line.
    const w = world.wind;
    const last = this.lastWind;
    if (!last || Math.abs(twaDeg(w.fromRad, last.fromRad)) >= 15 || Math.abs(w.strength - last.strength) >= 0.1) {
      this.lastWind = { fromRad: w.fromRad, strength: w.strength };
      this.add(now, `wind now ${windText(w.fromRad, w.strength)}`);
    }
  }

  private endAground(now: number, shipId: number, floated: boolean, world?: World): void {
    const since = this.agroundSince.get(shipId);
    if (since === undefined) return;
    this.agroundSince.delete(shipId);
    this.stuckWarned.delete(shipId);
    const kind = world?.ships.find((s) => s.id === shipId)?.shipClass;
    const seconds = now - since;
    if (kind) this.tally(kind).agroundSeconds += seconds;
    if (floated && world && seconds >= 3) this.add(now, `${who(world, shipId)} floats free after ${Math.round(seconds)} s aground`);
  }

  /** Bot modes: a line when they change (M4b 5c: all of them, so that a bot that circles can be explained). */
  modeChanged(world: World, shipId: number, mode: string): void {
    const now = world.tick * (1 / 30);
    const ship = world.ships.find((s) => s.id === shipId);
    const state = ship ? ` [${conditionText(ship)}]` : '';
    if (mode === 'flee') this.add(now, `${who(world, shipId)} flees${state}`);
    else if (mode === 'finish') this.add(now, `${who(world, shipId)} goes into safe water to finish its enemy${state}`);
    else if (mode === 'ram') this.add(now, `${who(world, shipId)} turns to ram its enemy${state}`);
    else if (mode === 'port') this.add(now, `${who(world, shipId)} sails to port for repairs${state}`);
    else if (mode === 'outlaw') this.add(now, `${who(world, shipId)} runs from the shore guns${state}`);
    else this.add(now, `${who(world, shipId)} MODE ${mode}${state}`); // M4b 5c: every other change (chase, engage, idle, trade, repair), to find out why a bot circles
  }

  /** Wins, losses, life and trouble per ship class: the table for balancing the classes. */
  classSummary(world: World): string[] {
    const arena = world.arena;
    // Count the ships of each class and add the balls and hits of their pilots.
    const rows = new Map<string, { ships: number; balls: number; hits: number }>();
    for (const ship of world.ships) {
      const r = rows.get(ship.shipClass) ?? { ships: 0, balls: 0, hits: 0 };
      r.ships++;
      const pilot = arena?.pilots.find((p) => p.shipId === ship.id);
      r.balls += pilot?.balls ?? 0;
      r.hits += pilot?.hullHits ?? 0;
      rows.set(ship.shipClass, r);
    }
    const out = ['by class (all lives, since the log began):'];
    for (const [kind, r] of rows) {
      const t = this.tally(kind);
      const life = t.losses > 0 ? `${Math.round(t.lifeSeconds / t.losses)} s` : '-';
      out.push(
        `   ${kind.padEnd(12)} ships ${r.ships}  wins ${String(t.wins).padStart(3)}  escapes ${String(t.escapes).padStart(3)}  struck ${String(t.strikes).padStart(3)}  took ${String(t.captures).padStart(3)}  taken ${String(t.captured).padStart(3)}  losses ${String(t.losses).padStart(3)}  mean life ${life.padStart(6)}  balls ${String(r.balls).padStart(4)}  hits/ball ${r.balls > 0 ? (r.hits / r.balls).toFixed(2) : '-'}  shore deaths ${t.shoreDeaths}  aground ${t.agroundCount}x (${t.agroundCount - t.agroundRepeats} separate) ${Math.round(t.agroundSeconds)} s  stuck ${t.stuck}  worked free ${t.unsticks}x`,
      );
    }
    // M4-7: how often a lost fight (the ship was sunk or taken) went through a surrender: traders aim at 40-60%, warships at 10-25%.
    for (const [kind] of rows) {
      const t = this.tally(kind);
      const lost = t.losses + t.captured;
      const atSea = t.strikes - t.strikesInBoarding;
      const pct = (n: number): number => (lost > 0 ? Math.round((100 * n) / lost) : 0);
      out.push(`   lost fights ${kind.padEnd(12)} ${String(lost).padStart(3)} (sunk ${t.losses}, taken ${t.captured}); struck at sea ${String(atSea).padStart(3)} = ${pct(atSea)}%, in a boarding ${t.strikesInBoarding} = ${pct(t.strikesInBoarding)}%`);
    }
    out.push(`   hits by ammunition: round ${this.ammoHits.round}, chain ${this.ammoHits.chain}, grape ${this.ammoHits.grape}; men lost ${Math.round(this.menLost)}, sail points torn ${Math.round(this.sailsTorn)}`);
    out.push(`   collisions ${this.collisions} (hull points lost ${Math.round(this.collisionDamage)}), warnings ${this.warnings}`);
    out.push(`   surrender: ${this.strikes} ships struck their colours, ${this.rehoists} hoisted them again`); // M4-1
    out.push(`   boarding: ${this.boardings} grapples, ${this.captures} captures, ${this.repelled} repelled; plunder ${this.plunderGold} gold, ${Math.round(this.joinedMen)} men joined`); // M4-2
    const c = Math.max(1, this.contested);
    const pc = (n: number): string => `${Math.round((100 * n) / c)}%`;
    out.push(`   boarding waves (M4e-2): ${this.contested} contested grapples, ${this.waves} waves: captured ${this.contestedCaptures} = ${pc(this.contestedCaptures)}, repelled ${this.repelled} = ${pc(this.repelled)}, parted ${this.parted} = ${pc(this.parted)}, ransom ${this.ransoms} = ${pc(this.ransoms)} (${this.ransomGold} gold); bots grapple at a median of ${medianRatio(this.contestedRatios)} : 1 (the odds by strength are in sim/boardingCalibration.test.ts)`);
    out.push(`   lifeboats: ${this.lifeboats} launched, ${this.rescued} men taken aboard`); // M4-5
    out.push(`   prizes: sent ${this.prizeChoices['prize'] ?? 0}, scuttled ${this.prizeChoices['sink'] ?? 0}, released ${this.prizeChoices['release'] ?? 0}; sold ${this.prizesSold} (${this.prizeGold} gold), lost ${this.prizesLost}, retaken ${this.retaken}`); // M4-3
    out.push(`   rams: tried ${this.ramTries} of ${this.ramDecisions} chances, ${this.ramHits} collisions while ramming, ${this.rammers} bots became rammers`);
    out.push(`   finishing attacks in safe water: ${this.finishAttacks} of ${this.finishDecisions} chances, ${this.finishKills} sank their enemy; waits for a berth: ${this.berthWaits}; sieges given up: ${this.sieges}`);
    const levels = ['low', 'mid', 'high'].map((lv) => {
      const sea = this.skillWins[`sea ${lv}`] ?? { wins: 0, losses: 0 };
      const gun = this.skillWins[`gun ${lv}`] ?? { wins: 0, losses: 0 };
      return `${lv} sea ${sea.wins}/${sea.losses} gun ${gun.wins}/${gun.losses}`;
    });
    out.push(`   skills (wins/losses): ${levels.join('; ')}  (sea low < 0.97 < mid < 1.08 < high; gun low < 4 < mid < 6 < high)`);
    out.push(`   spirit: left a fight ${this.leaves['fear'] ?? 0}x from fear, ${this.leaves['odds'] ?? 0}x on poor odds, traders ran ${this.leaves['trader'] ?? 0}x; desperate rams ${this.desperateRams}; cargo thrown over the side ${this.jettisons}x; stern salvos ${this.sternSalvos}; bow chaser shots ${this.bowShots}; balls stopped by the land ${this.landHits}; escape points ${this.escapePoints.toFixed(2)}`);
    // 3r: visits and crowding per port.
    out.push(`   ports (visits into the safe water / ship-minutes within ${CROWD_M} m / most ships there at once): ${PORTS.map((p, k) => `${p.name} ${this.portVisits[k] ?? 0} / ${Math.round((this.portCrowdSeconds[k] ?? 0) / 60)} / ${this.portCrowdMax[k] ?? 0}`).join('; ')}`);
    out.push(`   port service since the start (traders, of them loaded / warships / offenders, of them sunk): ${PORTS.map((p, k) => { const c = this.portStats.counts[k]; return `${p.name} ${c?.traders ?? 0} (${c?.loaded ?? 0}) / ${c?.warships ?? 0} / ${c?.offenders ?? 0} (${c?.offendersSunk ?? 0})`; }).join('; ')}`);
    out.push(`   sight (M4b): ships sighted ${this.sightFirst}x (a better level ${this.sightBetter}x, back in view ${this.sightAgain}x), lost from view ${this.sightLost}x, forgotten ${this.sightForgotten}x; a ship had on average ${(this.sightSamples > 0 ? this.sightVisible / this.sightSamples : 0).toFixed(1)} others in view`);
    return out;
  }

  /** The whole log as one text file: a header, the lines, and the scores now. */
  text(world: World, startedAt: string): string {
    const arena = world.arena;
    const head = [
      arena ? `${ABOUT.title} — auto-bot arena log` : `${ABOUT.title} — battle log (you against bots)`,
      creditLine(),
      `started ${startedAt}, game time now ${clock(world.tick / 30)}`,
      this.dropped > 0 ? `(the oldest ${this.dropped} lines were dropped: the log keeps the last ${this.max})` : '',
      '',
    ].filter((l, i) => l !== '' || i === 4);
    const tail = arena ? ['', `standings now (wins so far: ${arena.totalWins}${arena.peace ? ', PEACE' : ''}):`, ...standings(arena, world), '', ...this.classSummary(world)] : ['', ...this.battleSummary(world)];
    return [...head, ...this.lines, ...tail].join('\n') + '\n';
  }

  private shotsOf(shipId: number): { balls: number; hits: number; hullLost: number } {
    let s = this.shots.get(shipId);
    if (!s) {
      s = { balls: 0, hits: 0, hullLost: 0 };
      this.shots.set(shipId, s);
    }
    return s;
  }

  /** M3 step 7d: the end of a battle log: every ship, what it fired and hit, what it lost, who sank. */
  battleSummary(world: World): string[] {
    const out = ['battle summary:'];
    for (const ship of world.ships) {
      const s = this.shotsOf(ship.id);
      const bot = world.bots.find((b) => b.shipId === ship.id);
      const mode = bot ? `, mode ${bot.mode}${bot.fear ? `, fear ${bot.fear.toFixed(2)}` : ''}${bot.personality.courage !== undefined ? `, courage ${bot.personality.courage.toFixed(2)}` : ''}` : '';
      out.push(`   ${who(world, ship.id).padEnd(30)} ${ship.sunk ? 'SUNK' : 'afloat'}  balls ${String(s.balls).padStart(4)}  hull hits ${String(s.hits).padStart(3)}  hits/ball ${s.balls > 0 ? (s.hits / s.balls).toFixed(2) : '-'}  hull lost ${Math.round(s.hullLost)}  [${conditionText(ship)}${mode}]`);
    }
    out.push(`   sunk: ${this.sunkShips.length > 0 ? this.sunkShips.join('; ') : 'none'}`);
    out.push(...this.classSummary(world).slice(-3));
    return out;
  }

  /** For storing in the browser between visits. */
  toJson(): string {
    return JSON.stringify({ lines: this.lines, dropped: this.dropped });
  }
}

interface ClassTally {
  ships: number;
  wins: number;
  escapes: number; // M3 step 7a: got away alive, hurt
  strikes: number; // M4-1: struck its colours
  strikesInBoarding: number; // M4-10: of them, in a boarding round (the end of a lost boarding, not a surrender at sea)
  captures: number; // M4-2: ships it took by boarding
  captured: number; // M4-2: taken by boarding
  losses: number;
  lifeSeconds: number;
  shoreDeaths: number;
  agroundCount: number;
  /** M3b 3j: groundings of a ship within REPEAT_AGROUND_SECONDS of its last one (the same trap again): count minus repeats = separate incidents. */
  agroundRepeats: number;
  agroundSeconds: number;
  stuck: number;
  unsticks: number; // times a bot made no way and worked free (M3 step 4c)
}

/** "hull 40%, sails 80%, crew 55%, speed left 70%, cargo 60%, (x, y), land ..., port ..." */
function conditionText(ship: ShipState): string {
  const params = SHIP_CLASSES[ship.shipClass];
  const full = params?.hullPoints ?? 1;
  const cond = params ? `, sails ${Math.round(sailShare(ship) * 100)}%, crew ${Math.round(crewShare(ship) * 100)}%, speed left ${Math.round(damageSpeedFactor(ship, params) * 100)}%` : '';
  const cargo = ship.cargo !== undefined ? `, cargo ${Math.round(ship.cargo * 100)}%` : '';
  return `hull ${Math.round((100 * ship.hull) / full)}%${cond}${cargo}, ${placeText(ship.x, ship.y)}`;
}

function hullOf(world: World, shipId: number): number {
  const ship = world.ships.find((s) => s.id === shipId);
  return ship ? (SHIP_CLASSES[ship.shipClass]?.hullPoints ?? 0) : 0;
}

/** M4d-7: can the winner board the ship that struck? (your question 4 Dec: a trader sailed on from a struck pirate) */
function captorNote(world: World, id: number): string {
  const ship = world.ships.find((x) => x.id === id);
  const params = ship ? SHIP_CLASSES[ship.shipClass] : undefined;
  if (!ship || !params) return '';
  const need = params.sailCrew + 4;
  const crew = Math.round(crewOf(ship));
  return `; winner has ${crew} men, needs ${need} to board${crew < need ? ': TOO FEW' : ''}`;
}
