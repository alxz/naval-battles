// The auto-bot arena log (M3 step 2): plain lines a person can read, kept to a fixed size.
// Pure: no Phaser and no browser here; the scene stores it and offers it as a download.

import { dayNumber } from '../sim/daylight';
import { lightNow } from '../sim/daylight';
import { isPirate } from '../sim/nation';
import { ABANDONED, seaCause } from '../sim/causes';
import { villageOfOwner, villageOwnerId } from '../sim/villageGuns';
import { VILLAGES } from '../sim/villages';
import { allied } from '../sim/fireLine';
import { ABOUT, creditLine } from './about';
import { skillsText } from '../sim/skills';
import { loadableAmmo } from '../sim/ammo';
import { crewOf, crewShare, sailShare, wholeCrew } from '../sim/condition';
import { damageSpeedFactor } from '../sim/step';
import { ARENA, pilotScore } from '../sim/arena';
import { CONVOY, escortNear, stragglerM } from '../sim/convoy';
import { compassPoint, headingRadToBearingDeg, twaDeg } from '../sim/angles';
import { BOTS, DAMAGE, GUNS, ISLANDS, SHIP_CLASSES, SHORE, WIND, WORLD } from '../sim/data';
import { distanceToLand, touchesLand } from '../sim/land';
import { nearestPort, PORTS } from '../sim/port';
import { PortStats } from './portStats';
import { relationOf } from '../sim/relations';
import type { ArenaState, ShipState, SimEvent, World } from '../sim/types';

/** 3r: the ring round a port in which ships are counted as crowding it (the safe water and the approach). */
const CROWD_M = 700;

/** Your ship in a battle against bots (the log names it YOU). */
export const BATTLE_PLAYER_ID = 1;

/** MP-3: the ship the log calls YOU. Solo and the host's first captain: ship 1; a LAN client: the ship the host gave him. */
let youShipId = BATTLE_PLAYER_ID;
export function setLogYou(shipId: number): void {
  youShipId = shipId;
}

/** Which build wrote the log. Change it with every delivery, so a log says which code it came from. */
const villageName = (world: World, id: number): string => world.villages?.find((v) => v.id === id)?.name ?? `village ${id}`;

/** Audit 5 Dec: the median of the strength ratios, one decimal ("-" when there are none). */
export function medianRatio(ratios: readonly number[]): string {
  if (ratios.length === 0) return '-';
  const a = [...ratios].sort((x, y) => x - y);
  const m = a.length % 2 ? a[(a.length - 1) / 2]! : (a[a.length / 2 - 1]! + a[a.length / 2]!) / 2;
  return m.toFixed(1);
}

export const BUILD_LABEL = 'LAN-1 the town works in a LAN game: the board shows its jobs, several captains may take the same job or pay for the same rumour and the first one has it, the others are told who was faster; a fast guard passes a strait after her merchant and does not turn round; AUD-1c: bots keep the speed they want in LAN and Solo too (harbours, caravans, fights), and a bot that sends a beaten ship to port as a prize gets the price on the head of a pirate, a pirate who takes a merchant is wanted; AUD-1b: rules hear what commands did: a hunted ship you take and scuttle ends the job, the price on a head is paid for a ship that struck, villages give treasure maps; village guns bear the same to both sides, the kraken and the whirlpool have their own names, debt and price stay with the captain on a prize and after a loss while gold sinks, a port pays duty on what it really pays, a waterspout can sink, goals name only ships afloat, bots judge their lanterns by their own eyes; AUD-1a: a Solo battle comes back after the page was loaded again (with the chart you found and the rudder amidships), the LAN host checks every field of every order, a broken message or address no longer ends it, serve starts a crashed host again, pages of other sites may not stop the host, port money stays on after a restart, x8 watching without false breaks; UI-9: TAB shows the goals and SHIFT TAB the messages, only important messages are kept in MESSAGES; TAV-4 GOALS wheel never zooms the sea, a task can be given up, port button at the pier, two different tavern windows and one moon, leaving the tavern returns to the port card, zoom of the tavern scene and of its letters; TAV-3: the tavern tables are clickable with rumours and prices, a passing guest whose talk changes, the keeper nods, the cat sleeps on the counter at night. TAV-2 tavern picture 40 percent, three letter sizes, bigger port card, letters in the chase window, night rumour prices; TAV-1 the tavern: the room by day and night, free talk, two people who sell true rumours that become tasks with pins; SO-2 (the standing order attack: the helmsman lies broadside on and the bosun fires at a merchant, a warship, a pirate or a legend; below 60 percent hull he breaks off; a struck or beaten ship he brings alongside, boarding stays yours; a village: he silences its guns, or silences them and stops for your boats) / UI-8 (your test 22 Dec: the orders sheet takes every press, Solo waits under it, big letters; TAB opens MESSAGES in pages, B aims; icons with no frame; the ship card on parchment; quieter waves; the helmsman calls friends once a fight) / SO-1 (your idea 22 Dec: standing orders for the helmsman on a route from the chart: go on, evade, stop with an alarm, the way round villages that fire, a call to the friends; a ship without lanterns is 35% slower at night outside lit places) / HC-8 (your wish 22 Dec: a phone has two crosses: the movement pad at the left, left and right turn, up and down set the sails; the guns at the right, port, shot kind, starboard, bow, stern; the sail strip and the corner arrows are gone) / JOB-1 (your wish 22 Dec: numbered gold pins of your goal and job on the chart, the minimap, the sea and the screen edge; a hunted ship is pinned where the port said she was or where you saw her last; epics after three jobs; a small light target card with the presumed class, a click opens a window with what is known of her and CHASE HER Y / N, on a phone it stands at the bottom over the LAN button; CURRENT GOALS and MESSAGES are parchment pages with a title and a table; guns from the side on the gun strip; a wave and a ship bell on the title screen) / LIFE-1 (your wish 22 Dec: Solo and LAN sail with 24-28 bots of four nations and the pirates at war (relations.json), the Dutch are neutral; warships escort convoys in Solo too; a lost ship is replaced free after 60 s from the nearest port of her flag with a new name from shipNames.json; a new goal comes 20 s after the last one ended; a bot no longer waits for a repair it cannot pay; finds are born at sea only; port card 90 / 95 percent, the BOARD table in two columns, PAUSED with a button column and a scrolling list; HC-6b: a thin gun strip on the computer with key hints on hover; the target card names the ship) / HC-7 (your wish 21 Dec: a game message over a target fades only to 65 percent, not 30, so its text stays readable) / QB-4 (your wish 21 Dec: QB-2 spies: an AGENT abroad counts only in the circle at a foreign port centre, some only in the dark, a SCOUT meets the pirates at a village pier; QB-3: a HUNT names an outlaw ship afloat, sink or take her for gold, the port tells where she was; QB-4 epics after five jobs: THE PIRATES MAP (fetch it at a pirate village pier and every pirate and renegade hunts you, bring it home for 2200-3000 gold and a treasure map) and THE KRAKEN BEAK (the kraken is called in the far north, take a share in her death, bring the beak home for 1800-2600 gold)) / QB-2 (your wish 21 Dec: spy jobs on the quest board: an AGENT abroad goes to a port of another nation and counts only inside the circle at the port centre, some only in the dark (the contact waits by day and you are told once), they pay more; a SCOUT goes to a pirate village pier and meets the pirates there slowly; havens and the arena offer none; the job names the goal in the messages and the job line) / HC-6 (your design 21 Dec: on a phone the readiness of the guns is drawn round the ship: half arcs ahead (bow guns), astern (stern guns) and on each side (the broadside), one piece per gun, yellow when loaded, empty after a shot and filling as it loads, see-through; the scatter ovals at the range of the guns show abeam while the elevation slider moves and for 3 s after; on a phone a plain tap aims, a long press (0.6 s) on free sea sets the course, on an enemy a chase) / QB-1 (your test 21 Dec: the autopilot stops at the last point of a route (sails furled); at night the bow and stern lanterns light the sea about a hull length round the ship and a ship without lights sees less; lightning in squalls and heavy rain with a screen flash near the storm; the goal earn gold counts job pay, legend rewards, convoys, bounties and village plunder; a job pay is held back from the giving port treasury when the job is taken (escrow) so it is paid in full; the quest board changes each game day, done jobs leave for 3 days and return with pay 85-125 percent, the board counts your jobs) / TS-1 (your wish 21 Dec: the new title screen: a sunset sea, a WANTED scroll with the pirate captain on the left and a royal PATENT scroll with the naval officer on the right, a black three-quarter ship in the waves, the black-neon Flying Dutchman patrolling the horizon between the scrolls and turning round at each, the big name, bottom buttons SOLO / LAN / ARENA / HOW, SOLO opens a pop-up PIRATE / NAVY / RENEGADE / RANDOM, a loading bar, pictures made by tools/make_title.py) / HC-5 (your test 21 Dec: the FRAME ERROR in snow was the ice floes drawn with 0 points (fillEllipse smoothness 0), fixed, and the weather picture can no longer stop a frame; CTRL / Command + click sends the helmsman to that point round the land you know, CTRL + SHIFT + click adds a point (up to 4); a click on an enemy out of reach is a CHASE (a new course every half second aimed ahead of her, A or D stops); ESC or the X melts a card or message away in 0.3 s and ESC closes the top one first; a game message moves to the top or the bottom edge, to where no target or your own ship stands, and fades if one still stands under it) / HC-4 (your test 21 Dec: an interface shield - a press that begins on a card, window, message X or the chart never steers or fires, and for 0.3 s after a window closes either; the wheel over a card does not zoom the sea; a plain click through a game message still fires; a port card opens only on the buoy, the town and the name, not in the whole ring; on a computer a course needs CTRL + click, a plain click on empty sea does nothing, the wheel cursor shows with CTRL) / HC-3 (your test 21 Dec: a route set on the chart (M) wipes the course of a click (line and ring) and a click not yet sent is dropped; with the chart or any window open the cursor is the usual arrow; a faint dashed line in the game window shows the way the helmsman takes along the chart route, round the land he knows, up to a screen away) + HC-1 (your idea 20 Dec: a click on the sea sets a course, the helmsman holds it and beats to windward along it, A D or the rudder take it back; a click on an enemy or gun the guns reach fires, out of reach it closes in, a friend is never fired at; a double click fires at the point; cursor crosshair or wheel; dashed course line and COURSE note; pause window CLICK: COURSE or FIRE; phone: tap the sea = course, tap a target = aim, round see-through fire buttons fire at the aim) + GN-2d (your test 20 Dec: the X of the messages works (its click box sat off the X), gold X with a hand cursor; a plain click in port water never fires (SHIFT + click or a double tap does); right click fires one gun; half of a gun error goes into range; phone: the shot menu opens from your ship; build number in the middle of the gun panel; port card: text size, jobs by a tap with YES NO and a pile of doubloons, the town gazette) + GN-2c (review of the gunnery 19 Dec: a dot shows where the balls fall on a locked ship; the guns settle by one sim rule for you and the bots, a sweep of the aim or a turn of the ship unsettles them, SHIFT over an enemy locks on her, a pause no longer settles; the aim ellipse shows the real spread and the strip of the battery; chain and grape owed by share of the battery that fired) + LS-8 (your test 19 Dec 21:15: every message window has an X and only one shows at a time; mystic messages are neon cards; the Dutchman legend card has her captain picture, a shimmer and a laugh; stronger hit flashes; a ship in a harbour is safe from waterspouts; lamps hang outside the hull) + GN-2b (your test 19 Dec 18:31: a click behind the gun panel or the ship panel now fires (only a real button under the pointer takes the click; the far side below the ship was dead); the gun circles sit on a ring round the Q / E disc with the letter in the middle, no extra outline; the legend link on the Dutchman card also works from the footer line [ TAP HERE: READ THE LEGEND ], every card shows a time strip; a hit on the Dutchman gives a bigger neon flash, ring and sparks and a new zap sound instead of the bell; her end a big neon burst, a screen flash and a new boom) / GN-2 (GN-1b + GN-2 + LS-7b 19 Dec: your test of GN-1: clicks on the lower half of the sea are no longer thrown away (the dead side), a refused click leaves a red cross and a reason and a log line, the elevation reads AUTO in aimed fire; the guns of a side now fire PARALLEL (a strip of balls along the ship, each gun its own range); SHIFT held (PC) shows the cross, the arc of the serving side and a scatter oval that narrows as the guns settle (1.4 s less 0.1 per Battle level), a click without SHIFT is a hasty shot with 1.7x scatter; phone: a tap sets the aim for 5 s (a tap on a ship locks it), a tap on the aim fires, a double tap is a volley; a circle per gun on the gun panel in a ring that turns green when the side is ready; bots wait for the guns to settle; Dutchman: neon glow on the card, sounds, neon sparks on hits and a neon burst when she sinks, the curse lasts 15 minutes and every pirate and renegade at sea hunts you, cards in the middle for the curse and for a job taken or done) / GN-1 (GN-1 19 Dec: gunnery: AIMED fire is the default: a click or tap on the sea trains every gun of the side that faces the point (arcs: broadside 30 degrees, bow and stern 20, wider with the Battle skill) and each fires when it is loaded; a double click is a volley; every gun has its own reload; the shot leads a moving target by the gunners skill and allows for your own motion; the scatter, range and ammo rules stay; bots fire the same way; TAB or the FIRE button of the pause window switches to the old whole-side BROADSIDE) / LS-7 (LS-7 18 Dec: the GOALS scroll stays open (the tap that opened it no longer closes it), lists only the ship a goal names and shows your quest board job; the pale sea-floor ghost is now THE DROWNED; the real Flying Dutchman: an empty black ship under torn black sails, 32-picture sheet (tools/make_dutchman.py), lookout and bosun card with her picture, 3 minutes to sink her for a map + grape x2 + chain + gold, else pirates and renegades hunt you for 10 minutes). LS-6 (LS-6 18 Dec: the quest board: a BOARD tab in the port card with three jobs a port (valuables, a spy, a VIP) drawn per 10 game minutes, paid from the giving port treasury, one job a ship, CONTRACT log lines); LS-5c (LS-5c 18 Dec: the watcher page can no longer lose its frame loop (FRAME ERROR / PAGE ERROR log lines), a new Solo game starts in the south-east and a LAN captain in the easternmost port of his side, MESSAGES and GOALS are parchment scrolls with the [a: A] switch, carry goals (valuables, spy, VIP), bigger colourful flotsam, the three legend sounds); LS-5b (LS-5b 18 Dec: your test of LS-5: snow is thick and white flakes fill the screen, ice floes lie round a ship in snow and a trail of them stays behind her for 14 s, snow slows the ship (x0.8) and the guns (reload x1.2), rain and squalls slow her a little (wet sails), rain and squalls are rare in the north and the snow gets more cells there in the Christmas season; messages tell the place by a name and a distance from a port or an island (about 1500 m ahead, 1.5 K north of Port Royal) instead of coordinates; the chart shows a whirlpool, the kraken and a near ghost ship for as long as they last; messages are old paper scrolls with rolls, a cord and a wax seal; the arena log counts pirates every 10 minutes) / LS-5 (LS-5 18 Dec: light legends: a whirlpool (the sea turns, 20 s warning, a pull and a swirl, the core tears the hull, sails and men), the Flying Dutchman at night (a pale green glowing frigate; an omen is harmless and fades after 3 minutes of following and leaves a map, a cursed one can be sunk for 700-1000 gold: near her the guns load slower, men leap overboard, a ghostly salvo; the crew cries in terror) and the kraken in the far north (six tentacles that grab a ship, shoot and cut them, three cut and it dives and shares 800 gold by the damage); bots keep clear of all three; LS-4b 18 Dec: a bot no longer shoots a merchant that has struck her colours (the escort judged her by her hidden flag), a white flag is seen from 2 contact levels, the log tells how many sank after striking; the Ice Cove of Acklins: penguins and the chest on the beach, not in the water, and out of the Christmas season a wandering isle of palms and a castaway king cache instead of ice) / LS-4 (LS-4 18 Dec: treasure maps (from a captured ship, a stormed village or a bottle) show a circle on your chart, your lookout sees the X on the beach from 150 m, G digs it for 40 s while the ship lies still (a chest of gold, sometimes a cask; sometimes pirates hear the spades, sometimes an empty hole with a clue map); secret places found by sailing near them: a smugglers cove that mends your hull to 60 percent, a sunken galleon to dive on once for 400-900 gold, the Ice Cove of Acklins with penguins and Santa lost cargo; a new Solo and LAN goal find the treasure; a pirate bot with a map sails to dig it) / LS-3b (LS-3b 18 Dec: your remarks on LS-3: weather cells live 5-10 min and the arena chart shows them with their signs, messages stay twice as long on a surer panel, ships carry 2 / 3 / 4 lanterns by class and a lit ship is seen farther, one without lights much less, harbour lamps and lighthouses burn by themselves in the evening and at night (a lighthouse lamp is at the top of its tower; poor ports have them dark or dim, villages none), the guns of a port and village see by night as ships do (a dark ship may pass), a big town reaches farther by day and less at night, a night landing meets a weaker garrison, a lantern button beside the binoculars and a sky dial) / LS-3 (LS-3 17 Dec: weather: rain and squalls drift down the wind (snow in the north in the Christmas season): eyes reach less far, the powder is damp and the guns reload slower, a squall blows harder and swings in gusts and splits the canvas of a ship under more than 75% sail, a strong squall may raise a waterspout that mauls a ship it touches; bots shorten sail in a squall and keep clear of a spout; rain streaks, snow, dark patches, spouts and lightning at night on the screen); LS-2 (LS-2 17 Dec: night and day: a day of 12 minutes, at night ships are seen at 40% of the day range, lit lanterns show a ship far off as a light, ports and lighthouses keep their water lit, a gun flash is seen farther, bots light or put out their lanterns, the key K or the moon icon for your own lanterns, a dark veil, lanterns, town windows and lighthouse beams on the screen, the port card picture by night; village guns now stand low enough to be hit from the sea); LS-1 (LS-1 17 Dec, the Living Sea begins: finds at sea: wreckage with gold and powder, bottles with a letter that marks another find on the chart, castaways on the beaches of small islands who join the crew; lookouts see them, bots sail to what they saw, a new Solo and LAN goal rescue castaways); UI-7 (UI-7 17 Dec: the port card with big letters and a visible scroll bar, tabs Port / Services / Trade for the player and a Dev tab with all details for the developer, the key U opens only a port on the screen (arena: also a tap on a town of the chart), the (i) button at the bottom on a phone, clearer binoculars); E2-4 (E2-4 16 Dec: bounties: an outlaw who sinks or takes a merchant gets a price on his head (60 gold each, up to 600); a nation warship that sinks or takes him is paid the price by the nearest port of its flag, with the prize money for a sinking); UI-6 (UI-6 16 Dec: the port card: a tap on a port name or its ring, the (i) button or U opens a framed window with a picture of the port made by code and tabs with live numbers (30 s); the money tabs only in the arena or by the debug switch, the host keeps the money back from battles; E2-3 16 Dec: the Crown: money comes from Europe for sugar and coffee (Crown duty 20%), the Crown taxes rich ports and helps poor ones, own warships on the Crown warrant, repair for gold by the price list, credit for a captain of the port flag, a free patch to 30%, fences buy prizes at a haven (60%), HOW page Rules of the world; no production a minute any more; E2-2 (E2-2 16 Dec: Santo Domingo is French (Hispaniola French, Cuba and Puerto Rico Spanish, Jamaica and Antigua English); Phaser in its own build file; E2-1b (E2-1b 16 Dec: traders cruise under full sail, a caravan leader keeps the pace of her slowest follower; host arena time x1-x8 from the admin page at once or by a watcher alone; E2-1 (E2-1 16 Dec: the ports pay: a port buys prizes and cargoes out of its treasury, makes 12 gold a minute from its production and pays the upkeep of its guns and garrison, keeps its own warships (repair, powder, hands) and is weak when poor; E1-5c (E1-5c 16 Dec: a prize crew works free when the prize runs aground again and again; the host log no longer repeats STATUS lines when nobody is on board; E1-5 (E1-5 16 Dec: powder (chain and grape shot) and new hands are sold by the port for gold, by the class and the flag of the ship; repair stays free; E1-5b (E1-5b 15 Dec: the host can run a bots-only arena that people only watch, admin mode battle or arena; E1-4d 15 Dec: trade wind sector widened to NW-SE through N and NE, merchants less shy of upwind ports; E1-5a (E1-5a 15 Dec: the host admin page /admin and saved host settings; E1-4c (E1-4c 15 Dec: a stuck bot is towed after 45 s, 60 m from land, and the wind base stays in the trade wind sector; E1-4b 15 Dec: the followers of a caravan keep their station also while an enemy is known and the leader waits for stragglers, a second escort for every three traders, a follower that cannot enter the leader port leaves the caravan (a log of 4000 new voyages in two minutes), a merchant throws cargo over only when the enemy really closes on her and never in the safe water of a port, merchants like ways against the wind less, Solo merchants get their Dutch flags, the help page has pages with all keys and the gears menu, the arena log counts the voyages) / E1-4 (E1-4 15 Dec: English Harbour on Antigua is the second English port and San Juan lies on the north coast of Puerto Rico; a canal joins Leogane to the south sea (no more dead end); a port sees every ship as own (dues half), friend (Dutch, plain dues), neutral or enemy (dues x3, hull and sails mended but no powder and no new hands) and the fee grows with the class; traders favour the cheaper ports; the LAN and Solo host worlds now give the merchants their Dutch flags; a bot aground for 90 s is towed to open water by the harbour boats; the economy window P (or the gears item) shows the money of every nation and port for 30 s; a cross closes the chart on a computer; the LAN button on the start page, npm run serve and the gears item restart server) / E1-3 (the Dutch only trade, port duties, insurance, prize money) / E1-2b (E1-2b 14 Dec: a capture counts as a success and at most a quarter of the warships turn pirate; a renegade takes two breaches of port law; two traders per warship; the port pays the escort; freight x5; havens pay double and smugglers are 25 percent) / E1-2 (E1-2 14 Dec: every merchant belongs to a home port and carries sugar, coffee, guns, powder or tobacco to a port that does not make it; on arrival the port she loaded at earns, more for longer ways; Havana, Santo Domingo and San Juan make sugar and coffee; cargo taken from somebody is sold in the next port; a merchant bought in a pirate haven flies a nation flag); E1-1 (E1-1 14 Dec: every port has a treasury (500 gold) and takes 20 gold from a ship that comes into its safe water, then 5 minutes of free in and out; with no gold no repair and no powder, crew hired only up to 60 percent; the treasury shows in the port counters (U) and in the log); MP 19 (MP-19 14 Dec: a captured ship shows the winner flag to all who had seen the old one; a ball down by a protected ship in safe water is a shot at her, hit or miss, and a gun going off inside the safe water breaks the peace; traders fight only the ship that fired on them, a pirate on a merchant hull is rare and hidden; the ships of Port Royal lie east of the anchorage, off the entrance; port counters are off until U (or a tap on a port name) shows them for 30 s, PORTS button in the pause window keeps them on); MP 18b (MP-18b 14 Dec: a village with fewer men no longer keeps the picture of its third gun); MP 18 (MP-18 13 Dec: cannons look like cannons: a naval gun and a field gun with spoked wheels drawn in 16 directions for ports and villages, new guns on all ship pictures, on the fire buttons and in the village storm picture); MP 17 (MP-17 13 Dec: village guns part 2: round shot wrecks a gun after 3 hits, it is back after 3 minutes, working guns add 12 percent each to the garrison in a storm, village lines in the battle log summary); MP 16 (MP-16 13 Dec: village guns, first version: a village that flies a flag has 2 or 3 light guns at its shore that fire at armed ships of an enemy side within 220 m to seaward (little damage, few men), a red dashed arc shows their reach, a message and a log line when they open fire; they cannot be destroyed yet); MP 15 (MP-15 13 Dec: upwind is faster (4 m/s bow to the wind, 6 at the no-go edge, fore-and-aft 0.5 at 50 deg), second pirate haven Cutlass Cove in the north-east, quay ships leave the lane to the pier free, Ile-a-Vache strait widened, wave plan wait 30 s, GOAL logged once, client logs sent gzipped, short build line in the log header); MP 14 (MP-14 12 Dec: villages kept 1000 m from the ports (two crowded ones dropped), villages by the pirate haven are pirate with a flag, news of an attack on your village shows near the ship for 15 s, the ship card has an icon in the top row of a computer, stays open and live in port water and lists side / bow / stern guns, key C or the flag button calls the friends you see within 1000 m, the ships at the quays are solid hulls (two to four by the size of the port); MP 13b (MP-13b 12 Dec: an enemy warship in sight no longer switches the autopilot off: the route stays and the helmsman sets 75% of his sails while the enemy is within 700 m (data/autopilot.json enemySailsFactor), one ENEMY IN SIGHT note; MP 13 (MP-13 12 Dec: every captain of a LAN game has a goal kept by the host (the Solo goals plus take one or two villages; the next goal comes 20 s after one ends), a goal reached is told to all in a message in the middle of the screen with the table of points of people and bots, closes after 10 s or at X, and goes to every log; VIL 5 (VIL-5 12 Dec: the village picture is alive, boats, men, barricades, guns, smoke, flag hoisted; VIL-4b 12 Dec: veterans in the landing party, APPLY feedback, window 60 s, hint hidden by the chart; VIL-4 12 Dec: a village storm is fought in waves, up to 4, with the boarding styles rush volley hold and the garrison answering; withdraw rows the survivors back; bots go on or call off by their guess; VIL-3 11 Dec: bots raid villages and the owner ships answer the alarm; the village window after a win shows what you get and sends men back to the ship; your own village can be visited with few men; the VIL 2 build before it: MP-12b + VIL-1 + VIL-2 11 Dec: the villages of the map can be taken: lie slowly inside the gold ring at a village pier, G or LAND puts the boats ashore, the village screen shows the defenders as a guess (+-25%, no flag: locals or hidden pirates), STORM with men and items in one wave (defenders +15%) or WITHDRAW and pay a small fee; a taken village flies your flag, gathers gold for you and grows a man every 3 min, your side sees villages on the chart as last seen; from a LAN page the arena and a Solo battle open in a new tab; an English and a Dutch bot are no friends any more for the fire line and the credit); MP 12 (MP-12 11 Dec: winning points by contribution: a sinking is shared by the damage each enemy did (hull + sails + crew as shares of what the ship had), the last ball adds a bonus share, a friend gets nothing, no gold for a sinking; the biggest share is the win; a capture by boarding is a whole point; bots share too; the log has CREDIT lines and a credit summary); MP 11 (MP-11 11 Dec: bots look before they fire: a friend (a bot or a human captain) on the line of fire holds the shot back, unless the bot is bold and careless enough to fire all the same (courage x lack of care; a human friend halves the chance); a held-back bot keeps its course and after 6 s turns a little away from the friend; the log has HOLDS FIRE, FIRES THROUGH, FRIENDLY FIRE lines and a friendly fire count); MP 10 (MP-10 11 Dec: a prize waits for her captor: while a plunder window is open nobody else may board that ship (in your log 11 Dec a friendly bot took a struck brigantine 5 s after you had won her and was paid for her); the logs page of the host is light, shows the start of every session and saves files as csgp-all-date.txt, csgp-NAME-date.txt, csgp-host-date.txt; the LAN menu folds by itself after 10 s; the host removes logs older than 5 days (option --keep-days)); MP 9 (MP-9 11 Dec: the logs of all browsers on one page of the host: every LAN client posts its battle log to the host every minute and when its page is hidden, the host shows the host log and all client logs at /logs (one text file at /logs/all); a small LAN button in the corner of a LAN client opens LOGS, SEND MY LOG NOW and NEW SEA (tap twice, fix list F5)); MP 8 (MP-8 10 Dec: the host sends only what changed since the last snapshot (a patch: 1.5 KB instead of 11 KB, a whole world every 5 s and for a new captain; the browser asks for one if it misses a patch), 30 snapshots a second instead of 15 (host option --snap 2 for 15), the picture is about 33 ms fresher, a late snapshot no longer freezes the ships (they go on along their last way for up to 4 steps), the LAN: log line counts the frames drawn ahead of the newest snapshot, the host warms up its code before it listens (F3), the LAN lobby shows the full splash with the name of the game and the panel below it); MP 7 (MP-7 10 Dec: ship speed in a LAN game x1.5 (data/net.json speedScale, host option --speed; Solo plays x1.15 and may run time x2, the LAN is always x1), the LAN lobby stands on the splash sunset sea with the name of the game instead of the jumble of the world); MP 6 (MP-6 10 Dec: the lobby leader chooses the side of the whole crew before START: Spanish / French / English navy or pirates (button SIDE in the lobby, default the Spanish navy, host options --side / --nation set the start), so nobody has to sail from the far pirate haven; the host sends 15 snapshots a second instead of 10 (picture about 33 ms fresher); a captain that fires in the safe water of his own haven is still shot by its guns, see fix list F6); MP 5 (MP-5 10 Dec: review of the LAN code: the same name on a new connection takes the place of the old one (a reloaded page or a woken phone gets its ship back at once, also in the lobby), a heartbeat on the host cuts dead sockets after 10-20 s, a client whose line dropped asks /status every 3 s and loads the page again by itself, a TRY AGAIN no longer throws away the new snapshots as old ones, the host survives a broken address and one bad message and writes a crash line to its log); MP 4 (MP-4 + MP 3b + D108, 10 Dec: the LAN lobby: ?join opens a panel with the name box and the list of captains, the first one presses START, a game already running takes new people at once, NEW SEA (or POST /new) sends everybody back to the lobby with a new seed; names of people in yellow over their ships, in the foes list and in the help window (H); the picture of the other ships no longer jerks (snapshot buffer about 140 ms behind, clock follows the host) and the snapshot is 3 times smaller (the route memory of the bots and far sight lists stay on the host, fog only every 5 s, numbers with 3 decimals; --deflate on the host for a slow link); the LAN: ping line adds picture delay and frame times; SUNK lines name another person); MP 3 (MP-3 10 Dec: the LAN host (npm run host: Node, the same sim rules, ws): one world for 2-4 captains, snapshots 10 times a second, a browser opened with ?join plays as a captain of the host (orders only for its own ship, the host sails the bots and gives a sunk captain a new sloop after 30 s, a captain who left keeps a friendly bot ship and gets it back by name); the log has a LAN: ping line every 30 s and the host has its own log at /log); MP 2 (MP-2 10 Dec: LAN rules (world.net, data/net.json): the sea never stops for one person, the plunder window decides by the bot rule after 20 s, a late wave plan fights AUTO after 10 s, an unanswered ransom is refused after 15 s, time x1 only, a new sloop in port 30 s after a loss; Solo test switch: URL ?net or Tuning > Solo > LAN rules); MP 1 (MP-1 10 Dec: a list of living captains instead of the one player: each captain has his own boarding mode and his own plunder window, friends come to every captain, sides set for all captains, old session saves turn into a list of one; Solo plays as before); UI 5 (UI 5 10 Dec: ordinary pirates do not fight each other (only a renegade does), falling crew sprites on the boarding screen, a prize is never an offender and a taken renegade turns ordinary, caravans that reach port are paid (escorts that fought double) and counted; UI 4 10 Dec: a true renegade has black sails and an inverted flag, YOUR SIDE / ENEMY on the boarding screen, falling bodies, broadside aim crosses only near a foe or after a double tap, no ammo button on touch, traders wait 360 s for an escort, a re-born prize and her old captor spare each other; UI 3 10 Dec: no ransom without gold, men always rounded down, a caravan trader keeps her course while the escorts go for the attacker, an escort that turns pirate leaves the caravan, pocket-watch clock with struck-through watches when time is held at x1); UI 2 (UI 2 10 Dec: the time-speed clock is a row of wristwatches (one at x1, two at x2, four at x4 and at the arena x8 in red) in Solo and in the arena, on a phone and on a computer; a click cycles the speed); UI 1 (Squadrons 3c and UI 1 9 Dec: caravans keep together: the leader slows to 30% sails when a member is 600 m behind, followers seek the leader, a follower lost for 10 min falls out; the log has caravan cohesion and pace lines; the minimap stands on the dashboard line in an old map scroll frame, see-through under ships; a wristwatch icon with x2 / x4 on the dial replaces the speed text, in the top icon row on a computer, above the binoculars on a phone); Sq 3 (Squadrons 3 9 Dec: a caravan badge (circle with the number, ? while waiting in port) right of the bars of every ship, the [C3] tag and a colour in the lists, the help list (H) scrolls; caravans in Solo (enemy side only, teams untouched, your friends keep their own work), 50% more bots in Solo for tests); Sq 2b (Squadrons 2b 9 Dec: ships of one nation are no longer enemies in the arena, the black flag is no friendship); Sq 2 (Squadrons 2 9 Dec: caravans: a trader lies in port up to 3 min for an escort, more traders of a flag join her, the escorts come to the port, a lost leader is replaced, caravans merge and form again after a voyage, new traders are born in ports; the CONVOY: log lines); Sq 1 (Squadrons 1 9 Dec: convoys in the arena: every second trader sails with a warship escort of her side that keeps a station astern and answers threats near her, a trader with her escort at hand keeps her course; the CONVOY: log line); M4g 6 (M4g-6 9 Dec: two more Solo goals (D99): survive 6/8/10 minutes, sink the biggest enemy ship; goal kind is now seed mod 6); M4g 5 (M4g-5 9 Dec: boarding hang fixed (a bot ransom asked in the step of your plan left the screen waiting): the ways out (LEAVE / STRIKE, RANSOM / OFFER) work at any moment and a waiting step frees itself after 1.5 s, the open boarding log in 16 px, the turn-device card over the boarding screen, GOALS above MESSAGES as icons in a column on a phone and a computer, spyglass sees 15% more; M4g-4 9 Dec: boarding items retuned (nets, grenades, armour), a computer: MESSAGES list and GOALS fold by themselves after 12 s, GOALS is a flag icon beside MESSAGES, a phone: TEXT BIG / STD in the pause window; M4g-3 8 Dec: two more Solo goals (D99): earn 1500 / 2500 / 4000 gold, reach a named port (the haven for pirates and renegades, a port of your nation for the Navy), the goal kind from seed mod 4, the goal end in the battle log; M4g-2 8 Dec: no new boarding during the pause after one; your friends never turn pirate in Solo; nation warships take slow pirates and traders as prizes; prize clock stops while the prize nears a port; SAIL AGAIN goes to the title screen; M4g-1 8 Dec: the helmsman goes round the land he knows (your chart + his lookout), plans the route round islands, gives the helm back for an enemy warship / no way / aground 3 times; M4c-9 8 Dec: D101 first version: bounty on black-flag prizes sold in a port of a nation, captives refill a short crew; M4c-8 8 Dec: a prize that hoists your flag is no target for your friends; a new ship after a loss appears in the centre of the nearest port of your side (a renegade: open sea out of the guns); M4c-7 7 Dec: boarding screen and phone fixes from your iPhone test (buttons in columns under the cards, result card on top, MESSAGES newspaper icon, minimap under end cards); M4c-6 7 Dec: your friends come to your fight (sim/friends.ts); M4c-5c 7 Dec: the pause after a boarding also covers collisions and lasts 30 s; ship card in 16 px pages; short words on the phone sliders; narrower tips; older steps: see docs/dev-log-*.md)';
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
/**
 * 13d: BUILD_LABEL keeps the notes of every step (they grow with each version; the logs of three devices printed them three times).
 * The header prints only the newest note: the text up to the start of the previous step's "NAME (".
 */
export function shortBuildLabel(label: string = BUILD_LABEL): string {
  return label.split(/; (?=[A-Z][\w -]{0,14} \()/)[0] ?? label;
}

export function headerLines(world: World, seed: number): string[] {
  const lines = [
    `build: ${shortBuildLabel()}`,
    `data fingerprints: islands ${ISLANDS.length} shapes ${fingerprint(ISLANDS)}, ships ${fingerprint(SHIP_CLASSES)}, guns ${fingerprint(GUNS)}, damage ${fingerprint(DAMAGE)}, bots ${fingerprint(BOTS)}, shore ${fingerprint(SHORE)}, arena ${fingerprint(ARENA)}, wind ${fingerprint(WIND)}, world ${fingerprint(WORLD)}`,
    `sea: x ${WORLD.minX}..${WORLD.maxX}, y ${WORLD.minY}..${WORLD.maxY}, reef ${WORLD.reefWidth} m; wind ${windText(world.wind.fromRad, world.wind.strength)}`,
    `ports: ${PORTS.map((p) => `${p.name} at (${Math.round(p.x)}, ${Math.round(p.y)}), ${p.guns?.length ?? 0} guns`).join('; ') || 'none'}`,
    `seed ${seed}`,
  ];
  for (const b of world.bots) if (b.escortOf !== undefined) lines.push(`CONVOY: ${who(world, b.shipId)} escorts ${who(world, b.escortOf)}`); // Squadrons 1
  return lines;
}

const NATION_ADJ: Record<string, string> = { spain: 'Spanish', france: 'French', england: 'English', netherlands: 'Dutch', pirates: 'pirate' };
const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/** GN-2d: a ship as the town gazette names her: "the Black Gull", "your sloop", "a Spanish brigantine". */
export function calledShip(world: World, shipId: number): string {
  if (seaCause(shipId)) return seaCause(shipId)!;
  if (shipId < 0) return villageOfOwner(shipId) > 0 ? 'village guns' : `the guns of ${PORTS[-shipId - 1]?.name ?? 'a fort'}`;
  const ship = world.ships.find((s) => s.id === shipId);
  const pilot = world.arena?.pilots.find((p) => p.shipId === shipId);
  if (pilot) return `the ${pilot.name}`;
  if (!ship) return 'a ship';
  if (!world.arena && ship.id === youShipId) return `your ${ship.shipClass}`;
  const captain = world.captains?.find((c) => c.shipId === ship.id);
  if (captain) return `Captain ${captain.name}'s ${ship.shipClass}`;
  const adj = ship.nation ? NATION_ADJ[ship.nation] : undefined;
  if (ship.name) return `the ${adj ? `${adj} ` : ''}${ship.shipClass} ${ship.name}`; // LIFE-1
  return `${adj ? (/^[aeiou]/i.test(adj) ? 'an' : 'a') : /^[aeiou]/i.test(ship.shipClass) ? 'an' : 'a'} ${adj ? `${adj} ` : ''}${ship.shipClass}`;
}

/** "#3 Black Gull (brigantine)"; a ball owner below 0 is a shore battery: "the shore guns of ...". */
export function who(world: World, shipId: number): string {
  const village = villageOfOwner(shipId);
  if (village > 0) return `the guns of ${world.villages?.find((v) => v.id === village)?.name ?? 'a'} village`;
  if (seaCause(shipId)) return seaCause(shipId)!;
  if (shipId < 0) return `the shore guns of ${PORTS[-shipId - 1]?.name ?? 'a port'}`;
  const pilot = world.arena?.pilots.find((p) => p.shipId === shipId);
  const ship = world.ships.find((s) => s.id === shipId);
  if (pilot) return `#${pilot.number} ${pilot.name} (${ship?.shipClass ?? '?'})`;
  // M3 step 7d: a battle against bots has no names: YOU, or the class and number.
  if (!world.arena && ship) {
    if (ship.id === youShipId) return `YOU (${ship.shipClass})`;
    const captain = world.captains?.find((c) => c.shipId === ship.id); // MP-3: another living captain is called by his name
    if (captain) return `${captain.name} (${ship.shipClass}) [${ship.nation ?? '?'}]`;
    return `${ship.shipClass.toUpperCase()} ${ship.id}${ship.name ? ` ${ship.name.toUpperCase()}` : ''}${ship.nation ? ` [${ship.nation}]` : ''}`;
  }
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

/** SO-1: the helmsman's standing orders at work, for the log. */
function helmOrderWords(what: string, kind?: string, whom?: string): string {
  if (what === 'evade') return `ORDER (${kind ?? 'enemy'}): evades ${whom ?? 'her'}, full sails`;
  if (what === 'alarm') return `ORDER (${kind ?? 'legend'}): stops with an alarm: ${whom ?? 'danger'}`;
  if (what === 'attack') return `ORDER (${kind ?? 'village'}): attacks ${whom ?? 'her'}`;
  if (what === 'breakoff') return 'ORDER: breaks off the attack, the hull is too weak';
  if (what === 'alongside') return `ORDER: comes alongside ${whom ?? 'the prize'}`;
  if (what === 'silenced') return `ORDER: the guns of ${whom ?? 'the village'} are silent`;
  if (what === 'giveUp') return 'ORDER: gives up the attack, back to the route';
  if (what === 'persist') return 'ORDER: cannot shake her off, makes for the next point under full sails';
  if (what === 'round') return `ORDER: goes round ${whom ?? 'the danger'}`;
  return 'ORDER: all clear, back on the route';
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
  private census: { min: number; pirates: number; renegades: number; all: number }[] = []; // LS-5b: the pirate census (your question 18 Dec: are there fewer pirates?)
  private struckSunk = 0; // LS-4b: ships sunk after they had struck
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
  private convoyPaid = { trader: 0, escort: 0, fought: 0, gold: 0 }; // UI 5: caravan rewards
  private prizeGold = 0;
  private prizesLost = 0;
  private retaken = 0;
  private lifeboats = 0; // M4-5
  private finds: Record<string, { born: number; seen: number; byHuman: number; byBot: number; lost: number; gold: number; men: number }> = {}; // LS-1
  private rumours = 0;
  private nights = 0; // LS-2
  private readonly weatherCount: Record<string, number> = {}; // LS-3
  private readonly treasureCount = { maps: 0, seenX: 0, digs: 0, stopped: 0, chests: 0, empty: 0, ambushes: 0, gold: 0, places: 0, salvage: 0, mends: 0 }; // LS-4
  private splits = 0;
  private spouts = 0;
  private spoutHits = 0;
  private legend = { whirlpool: 0, wpHits: 0, omen: 0, cursed: 0, cries: 0, salvos: 0, leaps: 0, faded: 0, destroyed: 0, ghostGold: 0, kraken: 0, grabs: 0, tentacleHits: 0, slain: 0, krakenGold: 0, dives: 0, dutchman: 0, dutchMet: 0, dutchSunk: 0, curses: 0 }; // LS-5
  private darkBots = 0;
  private readonly nightSightings: number[] = [];
  private readonly findSeen = new Set<number>();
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
  private friendlyHits = 0; // MP-11: balls that hit a ship of the shooter's own team
  private friendlyHull = 0;
  private holdsFire = 0; // MP-11: shots held back because a friend stood on the line of fire
  private throughShots = 0; // MP-11: shots fired through a friend all the same
  private holdLogAt = new Map<number, number>();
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
  private villageStorms = 0; // VIL-1
  private villageWaves = 0; // VIL-4
  private villageAlarms = 0; // VIL-3
  private villageOpened = 0; // VIL-6: times village guns opened fire
  private villageShots = 0;
  private villageSilenced = 0; // VIL-7: village guns wrecked
  private villageGunHits = 0;
  private villageHits = 0;
  private villageHull = 0;
  private villageSank = 0;
  private villageTaken = 0;
  private tollsPaid = 0; // VIL-8
  private chestGold = 0; // VIL-9
  private chestCalls = 0; // VIL-9
  private tollGold = 0;
  private tollsRefused = 0;
  private crownTaxLines = 0; // E2-3: taxes are not written one by one (every minute)
  private postOrders = 0;
  private creditLines = 0; // MP-12: sinkings shared by contribution
  private creditNotLast = 0; // ... of which the biggest share did not go to the last ball's shooter
  private readonly skillWins: Record<string, { wins: number; losses: number }> = {};
  private landHits = 0;
  // M4b step 1 (perception): how often ships saw, lost and forgot each other (counted, not written line by line).
  private sightFirst = 0;
  private sightBetter = 0;
  private sightAgain = 0; // M4b step 4: back in view after it was lost
  private sightLost = 0;
  private sightForgotten = 0;
  private guardState = new Map<number, boolean>(); // Squadrons 2: trader id -> had an escort at hand in the last second
  private guardSeconds = { guarded: 0, alone: 0 }; // trader-seconds with and without an escort at hand
  private guardLost = { guarded: 0, alone: 0 }; // traders sunk or taken in either state
  private voyageStart = new Map<number, number>(); // E1-4b: the game second a merchant took her load aboard
  private voyages: { km: number; min: number; east: boolean; name: string }[] = []; // ... and the voyages that ended (straight-line km, minutes, going east)
  private spread = { escort: [0, 0, 0, 0, 0], follower: [0, 0, 0, 0, 0] }; // Squadrons 3c: member-seconds by distance to the leader: <=300, <=700, <=1500, <=3000, beyond (m)
  private slowSeconds = 0; // leader-seconds with her sails eased for a straggler
  private reach = new Map<number, { since: number; reached: boolean }>(); // escort id -> when it got its caravan / did it reach it yet
  private reachTimes: number[] = []; // seconds an escort needed to come within 400 m of its caravan
  private convoyCount: Record<string, number> = {}; // Squadrons 2: counts of the caravan notes by kind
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

  /** Squadrons 3c: once a second, how far the members of the caravans are from their leaders, and how long an escort needs to reach its caravan. */
  /** LS-5b: how many ships sail under the black flag now (pirates by flag, renegades by a bot flag), out of all that float. */
  private censusPirates(world: World, now: number): void {
    const afloat = world.ships.filter((x) => !x.sunk && !x.prizeOf);
    const pirates = afloat.filter((x) => isPirate(x)).length;
    const renegades = afloat.filter((x) => !isPirate(x) && world.bots.some((b) => b.shipId === x.id && b.renegade)).length;
    this.census.push({ min: Math.round(world.tick / 1800), pirates, renegades, all: afloat.length });
    this.add(now, `CENSUS: ${pirates} pirates and ${renegades} renegades of ${afloat.length} ships afloat`);
  }

  private sampleCaravans(world: World, now: number): void {
    const bucket = (d: number): number => (d <= 300 ? 0 : d <= 700 ? 1 : d <= 1500 ? 2 : d <= 3000 ? 3 : 4);
    const live = new Set<number>();
    for (const b of world.bots) {
      const leaderId = b.escortOf ?? b.caravanOf;
      if (leaderId === undefined) continue;
      const m = world.ships.find((s) => s.id === b.shipId);
      const l = world.ships.find((s) => s.id === leaderId);
      if (!m || !l || m.sunk || l.sunk) continue;
      const d = Math.hypot(m.x - l.x, m.y - l.y);
      const lb = world.bots.find((x) => x.shipId === leaderId);
      if (lb?.wait) continue; // lying in port: not a voyage
      this.spread[b.escortOf !== undefined ? 'escort' : 'follower'][bucket(d)]!++;
      if (b.escortOf !== undefined) {
        live.add(b.shipId);
        const r = this.reach.get(b.shipId) ?? { since: now, reached: false };
        if (!r.reached && d <= 400) {
          r.reached = true;
          this.reachTimes.push(now - r.since);
          this.add(now, `CONVOY: escort ${who(world, b.shipId)} reaches the caravan of ${who(world, leaderId)} after ${Math.round(now - r.since)} s`);
        }
        this.reach.set(b.shipId, r);
      }
    }
    for (const id of [...this.reach.keys()]) if (!live.has(id)) this.reach.delete(id);
    for (const b of world.bots) {
      if (b.escortOf !== undefined || b.caravanOf !== undefined || b.wait) continue;
      const s = world.ships.find((x) => x.id === b.shipId);
      if (s && !s.sunk && stragglerM(world, s.id) > CONVOY.regroupM) this.slowSeconds++;
    }
  }

  /** Read what happened in this frame's events and write the lines worth keeping. */
  record(world: World, events: readonly SimEvent[]): void {
    this.portStats.record(events, world.ships);
    // GN-2d: fights at sea for the town gazettes
    for (const e of events) {
      if (e.type === 'sunk') this.portStats.addNews(`${cap(calledShip(world, e.shipId))} went down${e.byShipId >= 0 && e.byShipId !== e.shipId ? `, sunk by ${calledShip(world, e.byShipId)}` : ''}.`);
      else if (e.type === 'captured' && !e.retaken) this.portStats.addNews(`${cap(calledShip(world, e.shipId))} was taken by boarding by ${calledShip(world, e.byShipId)}.`);
    }
    const now = world.tick * (1 / 30);
    const arena = world.arena;
    if (world.sight && world.tick % 10 === 0) {
      for (const s of world.sight) {
        this.sightSamples++;
        this.sightVisible += s.contacts.filter((c) => c.visible).length;
      }
    }
    if (world.tick % 30 === 0) {
      for (const sh of world.ships) {
        if (!SHIP_CLASSES[sh.shipClass]?.trader || sh.sunk || sh.prizeOf || sh.struck) {
          this.guardState.delete(sh.id);
          continue;
        }
        const guarded = escortNear(world, sh.id);
        this.guardState.set(sh.id, guarded);
        this.guardSeconds[guarded ? 'guarded' : 'alone']++;
      }
    }
    if (world.tick % 30 === 0) this.sampleCaravans(world, now);
    if (world.tick % 18000 === 0 && world.tick > 0) this.censusPirates(world, now); // LS-5b: every 10 minutes
    for (const e of events) {
      if ((e.type === 'sunk' || e.type === 'captured') && this.guardState.has(e.shipId)) {
        const sh = world.ships.find((x) => x.id === e.shipId);
        if (sh && SHIP_CLASSES[sh.shipClass]?.trader && (e.type === 'captured' || !sh.prizeOf)) this.guardLost[this.guardState.get(e.shipId) ? 'guarded' : 'alone']++;
        this.guardState.delete(e.shipId);
      }
      if (e.type === 'hit') {
        const shooter = world.ships.find((x) => x.id === e.byShipId);
        const struck = world.ships.find((x) => x.id === e.shipId);
        if (shooter && struck && allied(world, shooter, struck) && shooter.id !== struck.id) {
          this.friendlyHits++;
          this.friendlyHull += e.hullLost;
          this.add(now, `FRIENDLY FIRE: ${who(world, e.byShipId)} hits ${who(world, e.shipId)} (-${Math.round(e.hullLost)} hull)`);
        }
        this.ammoHits[e.ammo] = (this.ammoHits[e.ammo] ?? 0) + 1;
        this.menLost += e.crewLost;
        this.sailsTorn += e.sailsLost;
        if (e.zone === 'hull') this.shotsOf(e.byShipId).hits++;
        this.shotsOf(e.shipId).hullLost += e.hullLost;
      }
      if (e.type === 'villageFired') {
        this.villageShots++;
        if (e.first) {
          this.villageOpened++;
          this.add(now, `VILLAGE: ${who(world, villageOwnerId(e.villageId))} open fire on ${who(world, e.targetId)}`);
        }
      }
      if (e.type === 'villageGunHit') {
        this.villageGunHits++;
        const name = world.villages?.find((x) => x.id === e.villageId)?.name ?? `village ${e.villageId}`;
        if (e.silenced) {
          this.villageSilenced++;
          this.add(now, `VILLAGE: ${who(world, e.shipId)} silences a gun of ${name} village (${e.left} still working)`);
        } else this.add(now, `VILLAGE: ${who(world, e.shipId)} hits a gun of ${name} village (${e.hits})`);
      }
      if (e.type === 'villageGunBack') this.add(now, `VILLAGE: a gun of ${world.villages?.find((x) => x.id === e.villageId)?.name ?? `village ${e.villageId}`} village is mended`);
      if (e.type === 'hit' && villageOfOwner(e.byShipId) > 0) {
        this.villageHits++;
        this.villageHull += e.hullLost;
      }
      if (e.type === 'sunk' && villageOfOwner(e.byShipId) > 0) this.villageSank++;
      if (e.type === 'holdFire') {
        if (e.through) this.throughShots++;
        else this.holdsFire++;
        const last = this.holdLogAt.get(e.shipId) ?? -1e9;
        if (e.through || now - last >= 10) {
          this.holdLogAt.set(e.shipId, now);
          this.add(now, e.through ? `FIRES THROUGH: ${who(world, e.shipId)} fires with ${who(world, e.friendId)} on the line` : `HOLDS FIRE: ${who(world, e.shipId)} (friend ${who(world, e.friendId)} on the line)`);
        }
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
        const dark = lightNow(world) < 0.5; // LS-2: sightings at night are marked and counted
        if ((e.first || e.again) && dark) this.nightSightings.push(e.distance);
        if (e.first || e.again) this.add(now, sightedLine(world, e.shipId, e.otherId, e.levelNow ?? e.level, e.distance, !e.first, e.heard) + (dark ? ' (night)' : ''));
      }
      if (e.type === 'lostSight') {
        this.sightLost++;
        this.add(now, lostSightLine(world, e.shipId, e.otherId, e.x, e.y, e.distance, e.why));
      }
      if (e.type === 'forgotten') this.sightForgotten++;
      if (e.type === 'convoy') {
        this.add(now, `CONVOY: ${who(world, e.shipId)} escorts ${who(world, e.traderId)}`);
        continue;
      }
      if (e.type === 'convoyNote') {
        const c = this.convoyCount;
        const key = e.what === 'depart' ? `depart ${e.text ?? ''}` : e.what === 'end' ? `end ${(e.text ?? '').split(' ')[0]}` : e.what;
        c[key] = (c[key] ?? 0) + 1;
        const o = e.otherId !== undefined ? who(world, e.otherId) : '';
        const line =
          e.what === 'wait' ? `${who(world, e.shipId)} lies in ${e.text} and waits for an escort`
          : e.what === 'escort' ? `${who(world, e.shipId)} ${e.text} of ${o} (${e.n} m away)`
          : e.what === 'join' ? `${who(world, e.shipId)} joins the ${e.text} of ${o} in port`
          : e.what === 'merge' ? `${who(world, e.shipId)} (${e.text}, ${e.n} ship${e.n === 1 ? '' : 's'}) merges into the caravan of ${o}`
          : e.what === 'depart' ? `the caravan of ${who(world, e.shipId)} sails (${e.n} trader${e.n === 1 ? '' : 's'}, ${e.m} escort${e.m === 1 ? '' : 's'}): ${e.text}`
          : e.what === 'leader' ? `${who(world, e.shipId)} leads the caravan now (${o} is gone; ${e.n} follower${e.n === 1 ? '' : 's'}, ${e.m} escort${e.m === 1 ? '' : 's'})`
          : `caravan of ${who(world, e.shipId)} ends: ${e.text}${o ? ` (${o})` : ''}`;
        this.add(now, `CONVOY: ${line}`);
        continue;
      }
      if (e.type === 'targetChosen') {
        // A trader (M3 step 7b) does not hunt: it keeps an eye on the nearest danger.
        const trader = SHIP_CLASSES[world.ships.find((x) => x.id === e.shipId)?.shipClass ?? '']?.trader === true;
        this.add(now, `${who(world, e.shipId)} ${trader ? 'keeps an eye on' : 'goes after'} ${who(world, e.targetId)}, ${Math.round(e.distance)} m away`);
      }
      else if (e.type === 'sunk' && e.byShipId === ABANDONED) {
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
        this.add(now, `SUNK: ${who(world, e.shipId)} sunk by ${who(world, e.byShipId)}${left}${finished ? ' (a finishing attack in safe water)' : ''}${e.struck ? ' (LS-4b: she had struck her colours)' : ''}. ${wins}`);
        if (e.struck) this.struckSunk++;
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
        this.add(now, `${who(world, e.shipId)} ${e.port ? `sails from ${e.port}, a new ship,` : 'is back at sea'} at ${placeText(e.x, e.y)}${skills ? `; ${skills}` : ''}`);
        if (land.distance < SPAWN_LAND_WARN_M) this.warn(now, `${who(world, e.shipId)} appeared only ${Math.round(land.distance)} m from land (${land.name})`);
      }
      else if (e.type === 'portFee') this.add(now, `PORT FEE: ${who(world, e.shipId)} pays ${e.gold} gold at ${portName(e.port)} as ${feeRelation(world, e.shipId, e.port)} (treasury ${world.economy?.ports[e.port]?.treasury ?? '?'})`);
      else if (e.type === 'cargoLoaded') {
        this.voyageStart.set(e.shipId, now);
        this.add(now, `VOYAGE: ${who(world, e.shipId)} carries ${e.tons} t of ${e.good} from ${portName(e.from)} to ${portName(e.to)}`);
      }
      else if (e.type === 'tradeDone') {
        const earns = e.guild ? `the Dutch guild earns ${e.gold} gold (purse ${world.economy?.guild?.treasury ?? '?'}), port duty ${e.duty ?? 0}` : `${portName(e.from)} earns ${e.gold} gold (treasury ${world.economy?.ports[e.from]?.treasury ?? '?'})`;
        const began = this.voyageStart.get(e.shipId);
        const a = PORTS[e.from];
        const b = PORTS[e.to];
        if (began !== undefined && a && b) this.voyages.push({ km: Math.hypot(a.x - b.x, a.y - b.y) / 1000, min: (now - began) / 60, east: b.x > a.x, name: `${a.name} - ${b.name}` });
        this.add(now, `TRADE: ${who(world, e.shipId)} brings ${e.tons} t of ${e.good} to ${portName(e.to)}: ${earns}`);
      } else if (e.type === 'insurance') this.add(now, `INSURANCE: ${e.port < 0 ? 'the Dutch guild' : portName(e.port)} pays ${e.gold} gold for ${who(world, e.shipId)}`);
      else if (e.type === 'bountyRaised') this.add(now, `WANTED PRICE: ${who(world, e.shipId)} now has ${e.gold} gold on his head (took ${who(world, e.victimId)})`);
      else if (e.type === 'bounty') this.add(now, `BOUNTY: ${portName(e.port)} pays ${who(world, e.byShipId)} ${e.gold} gold for ${who(world, e.shipId)}`);
      else if (e.type === 'prizeMoney') this.add(now, `PRIZE MONEY: ${portName(e.port)} pays ${who(world, e.byShipId)} ${e.gold} gold for ${who(world, e.shipId)}`);
      else if (e.type === 'rehomed') this.add(now, `HOME PORT: ${who(world, e.shipId)} leaves ${portName(e.from)} (no gold) for ${portName(e.to)}`);
      else if (e.type === 'cargoSold') this.add(now, `SALE: ${who(world, e.shipId)} sells ${e.tons} t of taken cargo in ${portName(e.port)} for ${e.gold} gold`);
      else if (e.type === 'toll') {
        this.tollsPaid++;
        this.tollGold += e.gold;
        this.add(now, `TOLL: ${who(world, e.shipId)} passes ${villageName(world, e.villageId)} village: ${e.port < 0 ? 'the Dutch guild' : portName(e.port)} pays ${e.gold} gold into its chest`);
      } else if (e.type === 'tollRefused') {
        this.tollsRefused++;
        this.add(now, `TOLL: ${e.port < 0 ? 'the Dutch guild' : portName(e.port)} has no gold for the toll of ${villageName(world, e.villageId)} village: its guns fire at ${who(world, e.shipId)}`);
      } else if (e.type === 'postOrder') {
        this.postOrders++;
        this.add(now, `POST: ${who(world, e.shipId)} is sent to take ${villageName(world, e.villageId)} village (held by ${world.villages?.find((v) => v.id === e.villageId)?.owner ?? '?'})`);
      }
      else if (e.type === 'crownAid') this.add(now, `CROWN: ${e.nation === 'pirates' ? 'the Brethren help' : `the ${e.nation} Crown helps`} ${portName(e.port)} with ${e.gold} gold`);
      else if (e.type === 'crownTax') this.crownTaxLines++;
      else if (e.type === 'debt') this.add(now, `CREDIT: ${who(world, e.shipId)} borrows ${e.gold} gold from the ${e.nation} Crown (owes ${e.total})`);
      else if (e.type === 'debtPaid') this.add(now, `CREDIT: ${who(world, e.shipId)} pays back ${e.gold} (owes ${e.left})`);
      else if (e.type === 'patched') this.add(now, `REPAIR: ${who(world, e.shipId)} has no gold: a free patch at ${portName(e.port)}`);
      else if (e.type === 'portUnpaid') this.add(now, `PORT FEE: ${who(world, e.shipId)} has no gold for the fee of ${portName(e.port)}: no repair`);
      else if (e.type === 'offender') {
        const how = e.reason === 'fired' ? 'fired in its safe water' : e.reason === 'outlaw' ? (PORTS[e.port]?.haven ? 'came into the pirate haven with no right to lie there (not a pirate, D86)' : 'came into its safe water under the black flag (a renegade)') : e.reason === 'shot' ? 'shot at a ship in its safe water (a miss counts too)' : 'hit a ship in its safe water';
        this.add(now, `PORT LAW: ${who(world, e.shipId)} ${how}: an offender of ${portName(e.port)}, the shore guns open fire`);
      } else if (e.type === 'pardoned') this.add(now, `PORT LAW: ${who(world, e.shipId)} is pardoned by ${portName(e.port)}`);
      else if (e.type === 'escaped') {
        this.escapes++;
        const ship = world.ships.find((x) => x.id === e.shipId);
        if (ship) this.tally(ship.shipClass).escapes++;
        this.escapePoints += e.points ?? 0.5;
        this.add(now, `ESCAPED: ${who(world, e.shipId)} got away from ${who(world, e.byShipId)} ${e.how === 'port' ? 'into safe water' : 'out of reach'} (+${e.points ?? 0.5} of a win)${ship ? ` [${conditionText(ship)}]` : ''}`);
      } else if (e.type === 'villageLanded' || e.type === 'villageStormed' || e.type === 'villageWithdraw' || e.type === 'villageCrew' || e.type === 'villageLeft') {
        // VIL-1: the landings at villages
        const v = world.villages?.find((x) => x.id === e.villageId);
        const at = `${v?.name ?? 'village ' + e.villageId}`;
        const by = who(world, e.shipId);
        if (e.type === 'villageLanded' && e.relation === 'own' && e.gold > 0) {
          this.chestCalls++; // VIL-9
          this.chestGold += e.gold;
        }
        if (e.type === 'villageLanded') this.add(now, `VILLAGE: ${by} lands at ${at} (${e.relation}, flag ${e.shown}, defenders guessed ${e.estimate}${e.gold > 0 ? `, treasury ${e.gold} gold aboard` : ''}${e.ammo ? ', ammunition refilled' : ''})`);
        else if (e.type === 'villageStormed') {
          this.villageStorms++;
          if (e.won) this.villageTaken++;
          this.add(now, `VILLAGE: ${by} storms ${at} (held by ${e.ownerBefore}) with ${e.men} men and ${e.items} items, chance ${Math.round(e.chance * 100)}%: ${e.won ? 'TAKEN' : 'REPELLED'}; lost ${e.lostAttackers}, defenders lost ${e.lostDefenders}${e.gold > 0 ? `, plunder ${e.gold} gold` : ''}`);
        } else if (e.type === 'villageWithdraw') this.add(now, `VILLAGE: ${by} calls the boats back from ${at}${e.fee > 0 ? `, pays ${e.fee} gold` : ''}`);
        else if (e.type === 'villageCrew') this.add(now, `VILLAGE: ${by} ${e.ashore > 0 ? `puts ${e.ashore} men ashore at` : `takes ${-e.ashore} men aboard from`} ${at}; garrison ${e.garrison}`);
        else if (e.reason !== 'done') this.add(now, `VILLAGE: ${by} leaves ${at} (${e.reason})`);
      } else if (e.type === 'villageWave') {
        // VIL-4: one wave of a storm
        const v = world.villages?.find((x) => x.id === e.villageId);
        this.villageWaves++;
        this.add(now, `VILLAGE: wave ${e.wave} at ${v?.name ?? 'village ' + e.villageId} by ${who(world, e.shipId)}: ${e.aStyle} v ${e.dStyle}, lost ${e.lostA} (${e.attackersLeft} left, veterans lost ${e.vetsLost}, ${e.vetsLeft} left), defenders lost ${e.lostD} (${e.defendersLeft} left) -> ${e.end}`);
      } else if (e.type === 'helpCalled') {
        // 13c: a call for help
        this.add(now, `CALL: ${who(world, e.shipId)} calls for help: ${e.refused ? 'refused (' + e.refused + (e.wait ? ', ' + e.wait + ' s' : '') + ')' : e.called + ' friend' + (e.called === 1 ? '' : 's') + ' sent'}`);
      } else if (e.type === 'villageAlarm') {
        // VIL-3: the owner's ships are called to a village with boats ashore
        const v = world.villages?.find((x) => x.id === e.villageId);
        this.villageAlarms++;
        this.add(now, `VILLAGE: ALARM at ${v?.name ?? 'village ' + e.villageId} (held by ${v?.owner ?? '?'}): boats of ${who(world, e.byShipId)} ashore, ${e.called} ship${e.called === 1 ? '' : 's'} called`);
      } else if (e.type === 'credit') {
        // MP-12: who gets the winning points of this sinking (the biggest share first; a bot or a person alike)
        this.creditLines++;
        const parts = e.shares.slice(0, 4).map((sh) => `${who(world, sh.id)} ${Math.round(sh.share * 100)}%`);
        const top = e.shares[0];
        const last = world.events.find((x) => x.type === 'sunk' && x.shipId === e.shipId);
        if (top && last && last.type === 'sunk' && last.byShipId !== top.id) this.creditNotLast++;
        this.add(now, `CREDIT: ${who(world, e.shipId)}: ${parts.join(', ')}${e.shares.length > 4 ? ', ...' : ''}`);
      } else if (e.type === 'peace') this.add(now, `PEACE after ${e.totalWins} wins: nobody attacks any more; hurt ships sail to port`);
      // Bots (M3 step 4c / 5).
      else if (e.type === 'towedFree') this.add(now, `TOWED FREE: ${who(world, e.shipId)} was aground ${e.seconds} s at ${placeText(e.x, e.y)}: the boats tow her to ${placeText(e.toX, e.toY)}`);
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
      } else if (e.type === 'netTimeout') {
        const what = e.what === 'plan' ? 'no wave plan in time: this wave is AUTO' : e.what === 'answer' ? 'no answer to the ransom in time: REFUSED' : 'no prize decision in time: the bot rule decides';
        this.add(now, `TIME UP (LAN): ${who(world, e.shipId)} vs ${who(world, e.otherId)}: ${what}`);
      } else if (e.type === 'parleyRefused') {
        this.add(now, `RANSOM REFUSED: ${who(world, e.shipId)} refuses ${Math.round(e.share * 100)}% (${e.from === 'attacker' ? 'asked by' : 'offered by'} ${who(world, e.targetId)})`);
      } else if (e.type === 'withdrew') {
        this.add(now, `WITHDRAWS: ${who(world, e.shipId)} casts off from ${who(world, e.targetId)} after ${e.waves} waves`);
      } else if (e.type === 'lifeboatLost') {
        this.add(now, `LIFEBOAT LOST: nobody took the ${e.men} men of ${who(world, e.shipId)} in time`);
      } else if (e.type === 'lifeboat') {
        this.lifeboats++;
        this.add(now, `LIFEBOAT: ${e.men} men of ${who(world, e.shipId)} row away`);
      } else if (e.type === 'helm') {
        const what = e.what === 'land' ? `LAND AHEAD: ${e.island ?? 'land'} on the way, the helmsman goes round` : e.what === 'enemy' ? 'ENEMY IN SIGHT: the autopilot keeps the route, sails 25% slower' : e.what === 'aground' ? 'AGROUND AGAIN: the helmsman gives up, the autopilot is off' : e.what !== 'noWay' ? helmOrderWords(e.what, e.kind, e.targetId ? who(world, e.targetId) : e.island) : 'NO WAY ROUND: the helmsman finds no way to the next point, the autopilot is off';
        this.add(now, `HELM: ${who(world, e.shipId)}: ${what}`);
      } else if (e.type === 'happeningBorn' || e.type === 'happeningSeen' || e.type === 'happeningTaken' || e.type === 'happeningLost') {
        // LS-1 (D110): finds at sea
        const f = (this.finds[e.kind] ??= { born: 0, seen: 0, byHuman: 0, byBot: 0, lost: 0, gold: 0, men: 0 });
        const what = e.kind === 'castaways' ? 'castaways' : e.kind === 'bottle' ? 'a bottle' : 'wreckage';
        if (e.type === 'happeningBorn') {
          f.born++;
          this.add(now, `SEA EVENT: ${what} #${e.id} at (${Math.round(e.x)}, ${Math.round(e.y)})`);
        } else if (e.type === 'happeningSeen') {
          // only the first lookout, and every human (30 bots would flood the log)
          const human = world.captains?.some((c) => c.shipId === e.shipId) ?? false;
          const first = !this.findSeen.has(e.id);
          this.findSeen.add(e.id);
          if (first) f.seen++;
          if (first || human) this.add(now, `SEA EVENT: ${who(world, e.shipId)} sights ${what} #${e.id}`);
        } else if (e.type === 'happeningTaken') {
          const human = world.captains?.some((c) => c.shipId === e.shipId) ?? false;
          if (human) f.byHuman++;
          else f.byBot++;
          f.gold += e.gold;
          f.men += e.men;
          const got = [e.gold > 0 ? `${e.gold} gold` : '', e.item ? `a cask of ${e.item} shot` : '', e.men > 0 ? `${e.men} men${e.vets ? ` (${e.vets} old hands)` : ''}` : ''].filter((x) => x !== '').join(', ');
          this.add(now, `SEA EVENT: ${who(world, e.shipId)} takes ${what} #${e.id}${got ? `: ${got}` : e.kind === 'bottle' ? ': a letter' : ''}`);
        } else {
          f.lost++;
          this.add(now, `SEA EVENT: ${what} #${e.id} is gone, nobody came`);
        }
      } else if (e.type === 'treasureMap' || e.type === 'treasureX' || e.type === 'digStart' || e.type === 'digStop' || e.type === 'treasureDug' || e.type === 'secretFound' || e.type === 'salvaged' || e.type === 'coveRepair') {
        // LS-4 (D110): treasure maps, digging, secret places
        const tr = this.treasureCount;
        if (e.type === 'treasureMap') {
          tr.maps++;
          this.add(now, `TREASURE: ${who(world, e.shipId)} gets a map (${e.source}) of spot #${e.spot}, circle at (${e.cx}, ${e.cy})`);
        } else if (e.type === 'treasureX') {
          tr.seenX++;
          this.add(now, `TREASURE: ${who(world, e.shipId)} sees the X of spot #${e.spot}`);
        } else if (e.type === 'digStart') {
          tr.digs++;
          this.add(now, `TREASURE: ${who(world, e.shipId)} ${e.what === 'dig' ? 'goes ashore to dig at spot' : 'dives on place'} #${e.target} (${e.seconds} s)`);
        } else if (e.type === 'digStop') {
          tr.stopped++;
          this.add(now, `TREASURE: ${who(world, e.shipId)} stops work (${e.why})`);
        } else if (e.type === 'treasureDug') {
          if (e.empty) tr.empty++;
          else tr.chests++;
          tr.gold += e.gold;
          if (e.ambushId > 0) tr.ambushes++;
          this.add(now, `TREASURE: ${who(world, e.shipId)} opens spot #${e.spot} (${e.name}): ${e.empty ? 'an empty hole' + (e.clue ? ', a clue map' : '') : e.gold + ' gold' + (e.item ? ' and a cask of ' + e.item : '')}${e.ambushId > 0 ? `; ${who(world, e.ambushId)} comes at the spades` : ''}`);
        } else if (e.type === 'secretFound') {
          tr.places++;
          this.add(now, `TREASURE: ${who(world, e.shipId)} finds ${e.name} at (${e.x}, ${e.y})`);
        } else if (e.type === 'salvaged') {
          tr.gold += e.gold;
          tr.salvage++;
          this.add(now, `TREASURE: ${who(world, e.shipId)} salvages ${e.gold} gold from the galleon`);
        } else {
          tr.mends++;
          this.add(now, `TREASURE: ${who(world, e.shipId)} is mended at the cove (${e.from} to ${e.to} hull points)`);
        }
      } else if (e.type === 'weatherBorn' || e.type === 'weatherGone' || e.type === 'sailsSplit' || e.type === 'spoutBorn' || e.type === 'spoutHit' || e.type === 'spoutGone') {
        // LS-3: weather
        const words: Record<string, string> = { rain: 'rain', squall: 'a squall', snow: 'a snow squall' };
        if (e.type === 'weatherBorn') {
          this.weatherCount[e.kind] = (this.weatherCount[e.kind] ?? 0) + 1;
          this.add(now, `WEATHER: ${words[e.kind]} #${e.cellId} at (${e.x}, ${e.y}), ${e.radiusM} m across the half`);
        } else if (e.type === 'weatherGone') this.add(now, `WEATHER: ${words[e.kind]} #${e.cellId} blows over`);
        else if (e.type === 'sailsSplit') {
          this.splits++;
          this.add(now, `WEATHER: a gust splits the sails of ${who(world, e.shipId)} (-${e.sails} sail points: too much canvas in a squall)`);
        } else if (e.type === 'spoutBorn') {
          this.spouts++;
          this.add(now, `WEATHER: a waterspout #${e.spoutId} rises at (${e.x}, ${e.y})`);
        } else if (e.type === 'spoutHit') {
          this.spoutHits++;
          this.add(now, `WEATHER: waterspout #${e.spoutId} strikes ${who(world, e.shipId)}: -${e.sails} sails, -${e.hull} hull, ${e.men} men lost`);
        } else this.add(now, `WEATHER: waterspout #${e.spoutId} falls apart`);
      } else if (e.type === 'whirlpoolBorn' || e.type === 'whirlpoolHit' || e.type === 'whirlpoolGone' || e.type === 'ghostBorn' || e.type === 'ghostCry' || e.type === 'ghostSalvo' || e.type === 'ghostLeap' || e.type === 'ghostFaded' || e.type === 'ghostDestroyed' || e.type === 'ghostGone' || e.type === 'dutchmanBorn' || e.type === 'dutchmanMet' || e.type === 'dutchmanSunk' || e.type === 'dutchmanGone' || e.type === 'dutchmanCurse' || e.type === 'curseEnded' || e.type === 'krakenBorn' || e.type === 'krakenGrab' || e.type === 'krakenHit' || e.type === 'krakenSlain' || e.type === 'krakenGone') {
        // LS-5: whirlpool, the Flying Dutchman, the kraken
        const L = this.legend;
        if (e.type === 'whirlpoolBorn') {
          L.whirlpool++;
          this.add(now, `LEGEND: a whirlpool #${e.id} opens at (${e.x}, ${e.y}) in ${e.activeInSeconds} s`);
        } else if (e.type === 'whirlpoolHit') {
          if (e.men > 0) {
            L.wpHits++;
            this.add(now, `LEGEND: the whirlpool tears at ${who(world, e.shipId)} (-${e.hull} hull a second, ${e.men} man lost)`);
          }
        } else if (e.type === 'whirlpoolGone') this.add(now, `LEGEND: whirlpool #${e.id} closes`);
        else if (e.type === 'ghostBorn') {
          L[e.kind === 'cursed' ? 'cursed' : 'omen']++;
          this.add(now, `LEGEND: the DROWNED #${e.id} (${e.kind === 'cursed' ? 'CURSED, can be hurt' : 'an OMEN, harmless'}) rises at (${e.x}, ${e.y})`);
        } else if (e.type === 'ghostCry') L.cries++;
        else if (e.type === 'ghostSalvo') {
          L.salvos++;
          this.add(now, `LEGEND: the ghostly salvo hits ${who(world, e.shipId)}: -${e.hull} hull, ${e.men} men`);
        } else if (e.type === 'ghostLeap') L.leaps++;
        else if (e.type === 'ghostFaded') {
          L.faded++;
          this.add(now, `LEGEND: the omen fades before ${e.shipId !== undefined ? who(world, e.shipId) : 'nobody'}${e.clue ? ' and leaves a map' : ''}`);
        } else if (e.type === 'ghostDestroyed') {
          L.destroyed++;
          L.ghostGold += e.gold;
          this.add(now, `LEGEND: ${who(world, e.shipId)} sinks the Drowned: ${e.gold} gold${e.clue ? ' and a map' : ''}`);
        } else if (e.type === 'ghostGone') this.add(now, `LEGEND: the Drowned #${e.id} is gone`);
        else if (e.type === 'dutchmanBorn') {
          L.dutchman++;
          this.add(now, `LEGEND: the FLYING DUTCHMAN #${e.id} (empty, black sails) sails at (${e.x}, ${e.y})`);
        } else if (e.type === 'dutchmanMet') {
          L.dutchMet++;
          this.add(now, `LEGEND: ${who(world, e.shipId)} sees the Dutchman: ${e.graceSeconds} s to sink her`);
        } else if (e.type === 'dutchmanSunk') {
          L.dutchSunk++;
          this.add(now, `LEGEND: ${who(world, e.shipId)} sinks the Dutchman${e.fast ? ' FAST' : ''}: ${e.gold} gold, ${e.grape} grape, ${e.chain} chain${e.clue ? ', a map' : ''}`);
        } else if (e.type === 'dutchmanGone') this.add(now, `LEGEND: the Dutchman #${e.id} melts away${e.cursed ? ' (time lost)' : ' (nobody met her)'}`);
        else if (e.type === 'dutchmanCurse') {
          L.curses++;
          this.add(now, `LEGEND: THE CURSE: ${who(world, e.shipId)} is hunted for ${e.minutes} min (${e.hunters} outlaw warships told)`);
        } else if (e.type === 'curseEnded') this.add(now, `LEGEND: the curse on ${who(world, e.shipId)} ends (${e.why})`);
        else if (e.type === 'krakenBorn') {
          L.kraken++;
          this.add(now, `LEGEND: a kraken #${e.id} rises at (${e.x}, ${e.y}) in ${e.activeInSeconds} s`);
        } else if (e.type === 'krakenGrab') {
          L.grabs++;
          this.add(now, `LEGEND: a tentacle takes ${who(world, e.shipId)}`);
        } else if (e.type === 'krakenHit') {
          L.tentacleHits++;
          if (e.cut) this.add(now, `LEGEND: ${who(world, e.shipId)} cuts a tentacle of the kraken`);
        } else if (e.type === 'krakenSlain') {
          L.krakenGold += e.gold;
          this.add(now, `LEGEND: the kraken dives wounded; ${who(world, e.shipId)} gets ${e.gold} gold`);
        } else {
          if (e.slain) L.slain++;
          else L.dives++;
          this.add(now, `LEGEND: the kraken #${e.id} sinks ${e.slain ? '(slain)' : '(nobody fought it)'}`);
        }
      } else if (e.type === 'daylight') {
        // LS-2: night and day
        if (e.phase === 'night') this.nights++;
        if (e.phase === 'night' || e.phase === 'morning') this.add(now, e.phase === 'night' ? 'NIGHT: night falls; ships are seen at 40% of the day range, lit lanterns far off' : 'NIGHT: dawn breaks');
      } else if (e.type === 'lanterns') {
        if (world.captains?.some((c) => c.shipId === e.shipId)) this.add(now, `NIGHT: ${who(world, e.shipId)} ${e.on ? 'lights the lanterns' : 'puts out the lanterns'}`);
        else if (!e.on) this.darkBots++;
      } else if (e.type === 'rumour') {
        this.rumours++;
        this.add(now, `SEA EVENT: the letter of bottle #${e.fromId} tells ${who(world, e.shipId)} of ${e.kind === 'castaways' ? 'castaways' : 'wreckage'} #${e.targetId} at (${Math.round(e.x)}, ${Math.round(e.y)})`);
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
      } else if (e.type === 'convoyReward') {
        const c = this.convoyPaid;
        c[e.role]++;
        if (e.fought) c.fought++;
        c.gold += e.gold;
        this.add(now, `CONVOY REWARD: ${who(world, e.shipId)} (${e.role}${e.fought ? ', fought for the caravan' : ''}) brought ${e.traders} trader${e.traders === 1 ? '' : 's'} to ${e.port}: ${e.gold} gold`);
      } else if (e.type === 'prizeSold') {
        this.prizesSold++;
        this.prizeGold += e.gold;
        this.add(now, `PRIZE SOLD: ${who(world, e.shipId)} reached ${PORTS[e.port]?.name ?? 'a port'}: ${e.gold} gold to ${who(world, e.byShipId)}${e.bounty ? ` (bounty ${e.bounty})` : ''}`);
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
      const lPerson = loser.id !== youShipId ? world.captains?.find((c) => c.shipId === loser.id)?.name : undefined;
      parts.push(`loser: ${bot?.mode ?? (lPerson ? `captain ${lPerson}` : 'player')}, speed ${(e.speedBefore ?? loser.speed).toFixed(1)} m/s, sails set ${Math.round((e.sailLevelBefore ?? loser.sailLevel) * 100)}%, sails left ${Math.round(sailShare(loser) * 100)}%, crew ${crewOf(loser)}, ammo ${loadableAmmo(loser)}${lParams ? `, speed left ${Math.round(damageSpeedFactor(loser, lParams) * 100)}%` : ''}, wind angle ${twa}\u00b0${loser.aground ? ', AGROUND' : ''}${loser.offender ? ', offender' : ''}`);
    }
    if (killer && loser) {
      const kBot = world.bots.find((b) => b.shipId === killer.id);
      const full = SHIP_CLASSES[killer.shipClass]?.hullPoints ?? 1;
      const kPerson = killer.id !== youShipId ? world.captains?.find((c) => c.shipId === killer.id)?.name : undefined; // LAN: another person
      parts.push(`killer: ${kBot?.mode ?? (kPerson ? `captain ${kPerson}` : 'player')}, ${Math.round(Math.hypot(killer.x - loser.x, killer.y - loser.y))} m away, hull ${Math.round((100 * killer.hull) / full)}%, ${killer.speed.toFixed(1)} m/s`);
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
          this.portStats.enter(ship, at, calledShip(world, ship.id), dayNumber(world));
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
    out.push(...this.villageSummary(), ...this.tollSummary(world), ...this.moneySummary(world));
    out.push(`   credit by contribution: ${this.creditLines} sinkings shared; the biggest share went to someone other than the last ball's shooter in ${this.creditNotLast}`);
    out.push(`   friendly fire: ${this.friendlyHits} hits on a friend (${Math.round(this.friendlyHull)} hull points); shots held back ${this.holdsFire}, fired through a friend ${this.throughShots}`);
    out.push(`   collisions ${this.collisions} (hull points lost ${Math.round(this.collisionDamage)}), warnings ${this.warnings}`);
    if (this.census.length > 0) out.push(`   pirate census (LS-5b, every 10 min: pirates+renegades / ships): ${this.census.map((c) => `${c.min}m ${c.pirates}+${c.renegades}/${c.all}`).join(', ')}`);
    out.push(`   surrender: ${this.strikes} ships struck their colours, ${this.rehoists} hoisted them again, ${this.struckSunk} sunk after striking (LS-4b)`); // M4-1
    out.push(`   boarding: ${this.boardings} grapples, ${this.captures} captures, ${this.repelled} repelled; plunder ${this.plunderGold} gold, ${Math.round(this.joinedMen)} men joined`); // M4-2
    const c = Math.max(1, this.contested);
    const pc = (n: number): string => `${Math.round((100 * n) / c)}%`;
    out.push(`   boarding waves (M4e-2): ${this.contested} contested grapples, ${this.waves} waves: captured ${this.contestedCaptures} = ${pc(this.contestedCaptures)}, repelled ${this.repelled} = ${pc(this.repelled)}, parted ${this.parted} = ${pc(this.parted)}, ransom ${this.ransoms} = ${pc(this.ransoms)} (${this.ransomGold} gold); bots grapple at a median of ${medianRatio(this.contestedRatios)} : 1 (the odds by strength are in sim/boardingCalibration.test.ts)`);
    out.push(`   lifeboats: ${this.lifeboats} launched, ${this.rescued} men taken aboard`); // M4-5
    const findLine = (k: string): string => {
      const f = this.finds[k] ?? { born: 0, seen: 0, byHuman: 0, byBot: 0, lost: 0, gold: 0, men: 0 };
      return `${k} ${f.born} born / ${f.seen} seen / ${f.byHuman} by people / ${f.byBot} by bots / ${f.lost} lost`;
    };
    const all = Object.values(this.finds);
    const ns = this.nightSightings;
    out.push(`   legends (LS-5 / LS-7): the real Dutchman: ${this.legend.dutchman} born, ${this.legend.dutchMet} met, ${this.legend.dutchSunk} sunk in time, ${this.legend.curses} curses; whirlpools ${this.legend.whirlpool} (ships torn ${this.legend.wpHits}); the Drowned: ${this.legend.omen} omens, ${this.legend.cursed} cursed (cries ${this.legend.cries}, salvos ${this.legend.salvos}, men overboard ${this.legend.leaps}, faded ${this.legend.faded}, sunk ${this.legend.destroyed} for ${this.legend.ghostGold} gold); krakens ${this.legend.kraken} (grabs ${this.legend.grabs}, arms hit ${this.legend.tentacleHits}, slain ${this.legend.slain} for ${this.legend.krakenGold} gold, dived alone ${this.legend.dives})`);
    out.push(`   weather (LS-3): rain ${this.weatherCount['rain'] ?? 0}, squalls ${this.weatherCount['squall'] ?? 0}, snow ${this.weatherCount['snow'] ?? 0}; sails split in gusts ${this.splits}; waterspouts ${this.spouts}, ships struck ${this.spoutHits}`);
    out.push(`   treasure (LS-4): maps ${this.treasureCount.maps}, X seen ${this.treasureCount.seenX}, digs ${this.treasureCount.digs} (stopped ${this.treasureCount.stopped}), chests ${this.treasureCount.chests}, empty holes ${this.treasureCount.empty}, ambushes ${this.treasureCount.ambushes}, gold ${this.treasureCount.gold}; places found ${this.treasureCount.places}, galleon dives ${this.treasureCount.salvage}, cove mends ${this.treasureCount.mends}`);
    out.push(`   night and day (LS-2): ${this.nights} nights fell; bots put out their lanterns ${this.darkBots} times; sightings at night ${ns.length} (median ${ns.length ? [...ns].sort((a, b) => a - b)[Math.floor(ns.length / 2)] : 0} m)`);
    out.push(`   sea events (LS-1): ${['flotsam', 'bottle', 'castaways'].map(findLine).join('; ')}; letters told of ${this.rumours} finds; gold found ${all.reduce((a, f) => a + f.gold, 0)}, castaways taken aboard ${all.reduce((a, f) => a + f.men, 0)}`);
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
    const eco = world.economy;
    if (eco) out.push(`   port money (treasury / fees taken / calls paid / calls with no gold / paid to escorts): ${PORTS.map((p, k) => { const m = eco.ports[k]; return `${p.name} ${m?.treasury ?? 0} / ${m?.fees ?? 0} / ${m?.paid ?? 0} / ${m?.unpaid ?? 0} / ${m?.guards ?? 0}`; }).join('; ')}`);
    if (eco) out.push(`   port trade (gold earned / cargoes arrived): ${PORTS.map((p, k) => { const m = eco.ports[k]; return `${p.name} ${m?.trade ?? 0} / ${m?.cargoes ?? 0}`; }).join('; ')}`);
    {
      const cp = this.convoyPaid;
      out.push(`   caravan rewards (UI 5): ${cp.trader} traders and ${cp.escort} escorts paid (${cp.fought} escorts had fought for the caravan), ${cp.gold} gold`);
      const st = Object.entries(world.convoyStats ?? {}).map(([id, s]) => ({ id: Number(id), ...s })).filter((s) => s.joined > 0).sort((a, b) => b.done - a.done || b.joined - a.joined).slice(0, 12);
      for (const s of st) out.push(`      ${who(world, s.id).padEnd(32)} caravans ${String(s.joined).padStart(3)}  brought home ${String(s.done).padStart(3)}  fought for ${String(s.defended).padStart(3)}  reward ${s.gold} gold`);
    }
    {
      // E1-4b (your note 15 Dec: far ports take for ever): how long a merchant needs for a voyage, by the straight way
      const v = this.voyages;
      const avg = (xs: number[]): number => (xs.length > 0 ? xs.reduce((x, y) => x + y, 0) / xs.length : 0);
      const speed = (xs: typeof v): string => (xs.length > 0 ? `${((avg(xs.map((x) => x.km)) * 1000) / (Math.max(0.1, avg(xs.map((x) => x.min))) * 60)).toFixed(1)} m/s` : '-');
      const row = (name: string, xs: typeof v): string => `${name} ${xs.length} (${avg(xs.map((x) => x.km)).toFixed(1)} km in ${avg(xs.map((x) => x.min)).toFixed(0)} min, ${speed(xs)})`;
      const slow = [...v].sort((x, y) => y.min - x.min).slice(0, 3).map((x) => `${x.name} ${x.min.toFixed(0)} min / ${x.km.toFixed(1)} km`).join('; ');
      out.push(`   voyages (E1-4b, straight line km, minutes, pace): ${row('all', v)}; ${row('going east', v.filter((x) => x.east))}; ${row('going west', v.filter((x) => !x.east))}; ${row('over 6 km', v.filter((x) => x.km > 6))}; slowest: ${slow || '-'}`);
    }
    out.push(`   caravans (Squadrons 2): ${Object.entries(this.convoyCount).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`);
    const sp = (a: number[]): string => { const t = a.reduce((x, y) => x + y, 0); return t > 0 ? `${['<=300 m', '<=700 m', '<=1500 m', '<=3000 m', 'beyond'].map((k, i) => `${k} ${Math.round((a[i]! * 100) / t)}%`).join(', ')} (of ${Math.round(t / 60)} member-minutes)` : 'none'; };
    out.push(`   caravan cohesion (Squadrons 3c): escorts from the leader: ${sp(this.spread.escort)}; followers: ${sp(this.spread.follower)}`);
    out.push(`   caravan pace (Squadrons 3c): leaders eased their sails ${Math.round(this.slowSeconds / 60)} min for a straggler; ${this.reachTimes.length} escorts reached their caravan, after ${this.reachTimes.length > 0 ? Math.round(this.reachTimes.reduce((x, y) => x + y, 0) / this.reachTimes.length) : 0} s on average (longest ${Math.round(Math.max(0, ...this.reachTimes))} s)`);
    const gs = this.guardSeconds;
    const rate = (n: number, sec: number): string => (sec > 0 ? ((n * 3600) / sec).toFixed(1) : '-');
    out.push(`   traders lost (Squadrons 2): with an escort at hand ${this.guardLost.guarded} in ${(gs.guarded / 3600).toFixed(1)} ship-hours (${rate(this.guardLost.guarded, gs.guarded)} per hour), alone ${this.guardLost.alone} in ${(gs.alone / 3600).toFixed(1)} ship-hours (${rate(this.guardLost.alone, gs.alone)} per hour)`);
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

  /** VIL: the villages' lines of a summary (arena results and a battle log). */
  private villageSummary(): string[] {
    const out: string[] = [];
    if (this.villageStorms > 0) out.push(`   villages: ${this.villageTaken} taken in ${this.villageStorms} storms in ${this.villageWaves} waves, ${this.villageAlarms} alarms`);
    if (this.villageShots > 0) out.push(`   village guns: opened fire ${this.villageOpened} times, ${this.villageShots} balls, ${this.villageHits} hits (${Math.round(this.villageHull)} hull points), ${this.villageSank} ships sunk`);
    if (this.villageGunHits > 0) out.push(`   village guns struck ${this.villageGunHits} times, silenced ${this.villageSilenced}`);
    return out;
  }

  /** E1-3: the guilds' purse and what was paid out. */
  private moneySummary(world: World): string[] {
    const eco = world.economy;
    if (!eco?.guild) return [];
    const g = eco.guild;
    const flags = world.ships.filter((s) => SHIP_CLASSES[s.shipClass]?.trader).reduce<Record<string, number>>((m, s) => ({ ...m, [s.nation ?? '?']: (m[s.nation ?? '?'] ?? 0) + 1 }), {});
    return [
      `   Dutch guild (purse / earned / cargoes / escorts / tolls / insurance): ${g.treasury} / ${g.trade} / ${g.cargoes} / ${g.guards} / ${g.tollsPaid} / ${g.insurance ?? 0}`,
      `   port payouts (treasury / duties in / insurance / prize money): ${PORTS.map((p, k) => `${p.name} ${eco.ports[k]?.treasury ?? 0} / ${eco.ports[k]?.duties ?? 0} / ${eco.ports[k]?.insurance ?? 0} / ${eco.ports[k]?.prizeMoney ?? 0}`).join('; ')}`,
      `   bounties (E2-4) paid per port: ${PORTS.map((p, k) => `${p.name} ${eco.ports[k]?.bounties ?? 0}`).join('; ')}; prices on heads now: ${world.ships.filter((s) => !s.sunk && (s.bounty ?? 0) > 0).length}`,
      `   crowns (E2-3) treasury / colonial duty / tax in / aid out / warrants / lent: ${Object.entries(eco.crowns ?? {}).map(([n, c]) => `${n} ${c.treasury} / ${c.colonial ?? 0} / ${c.crownTax ?? 0} / ${c.crownAid ?? 0} / ${c.warrants ?? 0} / ${c.lent ?? 0}`).join('; ')}; repair sold ${eco.ports.reduce((a, m) => a + (m.repairSold ?? 0), 0)}`,
      `   port budget (E2-1) made / upkeep / repairs of own fleet / freight paid / prizes bought: ${PORTS.map((p, k) => { const m = eco.ports[k]; return `${p.name} ${m?.produced ?? 0} / ${m?.upkeep ?? 0} / ${m?.repairs ?? 0} / ${m?.freightPaid ?? 0} / ${m?.prizesBought ?? 0}`; }).join('; ')}`,
      `   supplies sold (powder and hands, gold) per port (E1-5): ${PORTS.map((p, k) => `${p.name} ${eco.ports[k]?.supplies ?? 0}`).join('; ')}`,
      `   merchant flags now: ${Object.entries(flags).map(([n, c]) => `${n} ${c}`).join(', ')}`,
    ];
  }

  /** VIL-8: the toll posts: what was paid, who holds the passage villages, what each port got and paid. */
  private tollSummary(world: World): string[] {
    if (!world.villages || this.tollsPaid + this.tollsRefused + this.postOrders === 0) return [];
    const posts = world.villages.filter((v) => VILLAGES.toll.posts.includes(v.name));
    const out = [`   toll posts: ${this.tollsPaid} tolls paid (${this.tollGold} gold), ${this.tollsRefused} refused; ${this.postOrders} orders to take a post`];
    out.push(`   passage villages now: ${posts.map((v) => `${v.name} ${v.owner}${v.flagUp ? '' : ' (no flag)'} ${v.men} men`).join('; ')}`);
    const eco = world.economy;
    out.push(`   village chests: ${this.chestGold} gold fetched in ${this.chestCalls} calls; now ${world.villages.filter((v) => v.treasury >= 1).map((v) => `${v.name} ${Math.floor(v.treasury)}`).join(', ') || 'all empty'}`);
    if (eco) out.push(`   port tolls paid: ${PORTS.map((p, k) => `${p.name} ${eco.ports[k]?.tollsPaid ?? 0}`).join('; ')}`);
    return out;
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
    out.push(...this.villageSummary(), ...this.tollSummary(world), ...this.moneySummary(world));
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
  const crew = wholeCrew(ship);
  return `; winner has ${crew} men, needs ${need} to board${crew < need ? ': TOO FEW' : ''}`;
}

/** E1-4: how the port saw her flag when she paid (own / friend / neutral / enemy). */
function feeRelation(world: World, shipId: number, port: number): string {
  const ship = world.ships.find((s) => s.id === shipId);
  const p = PORTS[port];
  return ship && p ? relationOf(ship, p) : '?';
}
