# Squadrons 2: caravans (9 Dec 2026, `Sq 2`)
The developer's rules of 9 Dec (see the message "Squadrons 2"), first version, in the arena. Solo comes next (Squadrons 3).
- **Words:** a *caravan* = a leader (the first trader) + followers (more traders of her flag, her destination) + escorts (warships of her flag). `BotState.escortOf` = the leader an escort guards; `caravanOf` = the leader a follower sails with; `wait` = a trader lying in port for an escort (up to `waitS` 180 s); `waitCooldown` (240 s) stops a second wait at once; `escortAway` = seconds an escort is out of reach.
- **One step a second** (`stepConvoys` in `sim/convoy.ts`, called from `stepArena` every 30th tick):
  1. links are repaired: a gone leader (sunk, struck, taken, new life) is replaced by the follower with the lowest number (the others and the escorts follow her, one side `team` = her number); no trader left: the escorts are free (`dropLeader`);
  2. the voyage ends (the leader is within `portM` 400 m of the port that is her stop): the caravan breaks up;
  3. a trader in a port waits for an escort, but only when a free escort of her flag is in reach (`matchRangeM` 6000 m) or another trader of her flag waits there;
  4. waiting traders of one flag within `groupM` form a group; the one that waited longest leads (and she chooses the way: followers copy her `tradeTo` and keep station beside her, `stationPoint(..., follower)`);
  5. a leader without an escort gets the nearest free warship of her flag: a waiting one from `matchRangeM` (the escort sails to the port), a sailing one from `adoptM` 1200 m (in sight); at most `maxEscortShare` 0.5 of the warships escort at one time;
  6. sailing caravans / lone traders of one flag, within `joinTraderM` 1500 m and with stops within `sameDestM` 600 m, merge (the bigger keeps the lead); not inside a port (else a caravan that just broke up there merged again every second: found in the first 90-min arena, 122 "arrived" lines);
  7. a waiting caravan sails when an escort is within `meetM` 800 m or after `waitS`; the escort joins on the way;
  8. an escort that has been farther than `seekM` from its caravan for `giveUpS` 600 s is free again.
- **Free escort** (`canEscort`): of the same flag, not a pirate or renegade, not escorting, hull at least 60%, not in `engage / ram / finish / board / flee / repair / port / outlaw / breakOff`, no enemy within `busyEnemyM` 1500 m.
- **Escort on duty** (`onDuty`, `thinkBot`): it keeps its station, or sails to its caravan, unless the enemy is within 1500 m or within `guardRangeM` of a trader of the caravan, or its hull is under 50%. Before, an escort chased every contact and lost its caravan.
- **Cruise** (`cruise()`): `guideOf` gives the leader an escort or a follower keeps station on; an escort far from its caravan sails to the leader (she may lie in port); a trader in `wait` holds still (sails down, `holdInPort`; a hit ends the wait).
- **A trader with an escort at hand** (within `stayM`) keeps her course under threat; a follower counts the escorts of her leader's caravan.
- **New traders are born in ports** (`inPort` in `sim/arena.ts`): a random port her ship can use (not the haven), a free place within 300 m of the anchorage; and under a random flag of the four nations (a warship keeps its flag). A new trader waits there when an escort is in reach.
- **Test numbers:** arena `bots` 20 -> 30 (the developer: up to 50% more bots while caravans are tested; 10 names added). Temporary: set `data/arena.json` `bots` back to 20 when the tests are done.
- **Log:** `CONVOY:` lines for waiting, escort sent, joining, merging, leaving the port, the end of a caravan, a new leader; the summary has `caravans (Squadrons 2)` (counts) and `traders lost (Squadrons 2)` (lost with an escort at hand and alone, per ship-hour).
- **Measure** (6 arenas x 60 min and 2 x 90 min, 30 bots; the new `traders lost` line): traders lost per ship-hour 0.5 with an escort at hand (4 in 7.8 h) against 1.7 alone (155 in 92 h). Only about 8% of the ship-time is guarded, so the sample is small. Both 90-min arenas: `warnings 0`.
- **Known limits (first version):** an escort comes from far (3-6 km, 8-15 min), so most caravans leave "alone, the escort on its way" after 3 min and the escort catches them later (or loses them); the `waitS` is a number to tune. Followers copy the leader's stop only (no common speed beyond the station keeping). Pairs / packs of warships and loners by choice are still not done. No Solo.
- Tests: `sim/convoy.test.ts` (21).

## Sq 2b (9 Dec, from your arena log 1827)

- Finding: in the arena every ship was for itself (`team: id`), only a caravan shared a team, so ships of one flag shot at each other. Not a bug of the log, a hole in the rules.
- Fix: `sameFlag()` in `sim/nation.ts`; the arena's target choice skips a ship of the same nation (as the bot believes it: the flag it has seen) and drops a current enemy that turns out to be of its flag. The black flag is no friendship (pirates still fight pirates). A hidden pirate under a false flag is a friend only while it is not recognised; the real ship flag is used for a ship in view, so hidden pirates are still hunted as before.
- Other findings of the log: warnings 0; 11 of about 38 caravans end with "escort lost its caravan" (the escort is out of 2500 m for 600 s); only about 3% of trader time is spent with the escort at hand, so the loss rate with an escort (14.3 / ship-hour) is a tiny sample. Idea: wait by escort ETA (parked).

## Squadrons 3 (9 Dec, `Sq 3`): caravans in Solo

- `Simulation` calls `stepConvoys` once a second in Solo (the arena does it in `stepArena`).
- In Solo the team is the side (0 = your friends, 1 = enemies) and a caravan has one flag, so `setSide()` in `convoy.ts` never changes a team outside the arena. Your friends (team 0) are neither escorts nor convoyed traders (they keep to `friends.ts`); only the enemy side sails in caravans. No start escorts in Solo (they would change the flag): a free warship takes a sailing trader in sight under guard (adoptM), caravans merge on the way, a trader that reaches a port waits there.
- TEMPORARY: `TEST_MORE_BOTS = 1.5` in `sim/world.ts`: Solo has 50% more bots (the panel number and the random 6-8 both). Set it back to 1.
- Test: `convoySolo.test.ts` (12 bots, 15 minutes, teams stay 0 / 1). Caravans are rare at a Solo start because the bots hunt you.

### Sq 3 addition: the caravan badge and the lists (your note 9 Dec)

- sim: `numberCaravans()` (end of `stepConvoys`): every ship of a caravan (leader, followers, escorts) carries `bot.caravanNo`, the serial number of the caravan (`world.caravanSeq`); a merge keeps the older number, a lost leader keeps it, a ship out of any caravan loses it. For the eye only: no rule reads it. `caravanMarkOf()` gives `{no}`, `{wait}` (a trader in port waiting for an escort: "?") or null. Tests in `convoy.test.ts`.
- ShipBars: a circle with the number (or "?") right of the bars (after the hat), for a ship whose flag is seen; none for a ship outside a caravan; it follows the caravan's state each second. `view/caravanMark.ts`: eight colours, the number picks one.
- Lists: the tag `[C3]` / `[C?]` and the caravan's colour in the name over the ship, the arena table (a stripe at the row's edge), the foes list of Solo (the row's colour) and the help list (H: a stripe).
- The help list (H): shows as many lines as fit above the dashboard and scrolls: mouse wheel over it, PageUp / PageDown; the last line says which lines are shown; long lines are cut with "~".

### Sq 3c and UI 1 (9 Dec, `UI 1`): keeping together, the scroll minimap, the clock

- Your test: some members of a caravan were far from the others. Cause: traders did not wait for anyone; escorts that left a port late, or were chased off by a threat, were left behind. Escorts follow close behind the traders (a station astern) when they are at hand, which is realistic: a real convoy sailed at the pace of its slowest ship.
- `data/convoy.json`: `regroupM` 600, `slowSails` 0.3, `awaitM` 7000. `sim/convoy.ts` `stragglerM(world, leaderId)`: the distance of the farthest member. In `bot.ts` `cruise()` a leader with a member farther than `regroupM` eases to `slowSails`; a follower farther than `awaitM` is not waited for (and does not seek the leader beyond it); in step 8 of `stepConvoys` a follower lost for 600 s falls out (`releaseFollower`).
- Log (`arenaLog.ts`): "caravan cohesion" (share of member-minutes by distance from the leader, escorts and followers apart) and "caravan pace" (minutes a leader eased her sails, how long an escort took to reach her caravan).
- First arenas (seeds 5150 / 777, 90 min, 30 bots): warnings 0. Escorts within 300 m of the leader 23%, beyond 3 km 17-18%; followers mostly within 1500 m; leaders eased sails 177 / 118 min; escorts reached the caravan after 70 / 110 s on average. Escorts still lag when they leave late: to tune later (`regroupM`, escort speed).
- UI: the minimap (`view/hudLayout.ts`, `scenes/mapScroll.ts`, `scenes/Minimap.ts`) is in an old-map scroll frame (`mapFrame(height)`: 4 px sides, 6 px rods; compact phone 2 / 2), the box has the sea's ratio (`SEA_RATIO`), so on a computer the lower rod stands on the dashboard line; the frame is see-through like the map when a ship sails under it.
- Clock: a wristwatch icon (`scenes/icons.ts` `clockKey(speed, '' | 'r' | 'h')`) with x2 / x4 on the dial replaces the text note. Computer: in the top icon row after the lens; phone: above the binoculars at the right edge (compact phone: left of the binoculars). Tap / click it to change the speed (`onSpeed`). Removed: the text speed note, the unused `goalsAnchorPc`.
- Tests: `stragglerM`, follower fall-out, layout of the frame and the clock (1110 tests).

### UI 2 (10 Dec, `UI 2`): the clock as a row of watches

- Your test of UI 1 (phone fine): the clock shows on a computer and on a phone, in Solo and in the arena (before: Solo only), and the speed is told by the NUMBER of watches, not by digits: one watch at x1, two at x2, four at x4; the arena's x8 shows four in a red case. Gold case while time runs faster, orange when a ship in view holds it at x1.
- `scenes/icons.ts`: `clockKey(speed, state)`, `clockCount`, `clockWidth`, one texture per speed and state (a row of 16 px watches one pixel apart). Computer (`Hud.placeClock`): the row grows to the right from its place in the top row, the key hints follow it. Phone (`TouchControls.fitClock`): the row grows to the left from the right edge above the binoculars. A click / tap cycles the speed (`SeaScene.cycleClock`: Solo x1 / x2 / x4, arena x1 / x2 / x4 / x8); the clock stays on the phone in the arena (it was hidden with the ship buttons).
- Bug found on the way: the computer's clock icon called the arena's speed cycle in Solo (`nextSpeed`); both buttons now use `cycleClock`.

### UI 3 (10 Dec, `UI 3`): ransom, whole men, caravan manners, pocket watches

- Your Solo log 1114 and arena log 1141: (1) a bot asked a ransom of a player with 0 gold and PAY made a deal ("-0 gold"). Now `canPayRansom` (`sim/boarding.ts`): a ransom needs at least 1 whole gold after rounding; no gold, no demand (bots do not ask), no offer (`boardParley` ignored), an accept is ignored (`boardAnswer`), `payRansom` never takes more than the payer has. On the boarding screen PAY shows NO GOLD and counts as REFUSE, OFFER is greyed with an empty purse. (2) Men are rounded DOWN everywhere: `wholeCrew` floors (38.9 is 38), veterans floor, the "GRAPPLED!" line, the boarding header and the arena log use it. Casualties (lost / killed) stay rounded to the nearest. (3) A trader in a caravan (`inCaravan`: a follower, or a leader with followers or escorts) never switches to `engage`: she keeps her course (mode `trade`), her guns still answer, the escorts go for the attacker as before (`onDuty` / `guardBonus`). (4) Mixed flags in one caravan: a hidden pirate (false flag) that was an escort turned pirate while still in the caravan, so the true black flag showed beside a French trader. `stepConvoys` now releases any escort that is a pirate or a renegade ("the escort turned pirate and left the caravan"). (5) Clock: pocket watches on chains instead of wristwatches; when a ship in view holds time at x1 while x2 / x4 is chosen, the first watch is plain and the others are grey and struck through in red.
- Tests: `sim/ui3.test.ts` (ransom with no gold, whole men, `inCaravan`, pirate escort leaves); `prize` and `shipConsole` tests changed for rounding down.

### UI 4 (10 Dec, `UI 4`): renegade look, boarding labels and bodies, quiet aim marks, prize-farm rule

- Your Solo log 1218 and arena log 1256 (3 renegades hunting other pirates, nobody could tell who). A true renegade now always has black sails (the boarding screen too) and an inverted pirate flag (`renegade` in `view/flags.ts`: black frame, white field, black skull); the target card and the boarding screen use it. A sold, retaken or sunk renegade loses the mark (the bot loses `renegade`, the flag is the new owner's).
- Boarding screen: under the flags "YOUR SIDE" and "ENEMY"; in the clash phase killed sailors fall off the deck into the sea (a body and a head, a ripple, the body sinks and melts away): at most 4 per wave, nothing costly.
- Sea: the port / starboard landing crosses and ellipses show only when a foe is within `view.json sideMarkerRangeM` (800 m) or for `SEA_TAP_SHOW_SECONDS` after a double tap / double click on the sea (like the chasers); the ghost crosses of fired shots stay.
- Touch: the shot-kind button is removed (a long press on a fire button opens the menu; the kind shows in the guns panel).
- `convoy.json waitS` 180 -> 360: a trader waits twice as long for an escort.
- Prize-farm rule (`sim/truce.ts`: `startReborn`, `inReborn`, `stepReborn`; data `boarding.json wave.rebornSeconds` 300 and `rebornPortFactor` 2): a prize sold in Solo is born again; she and her old captor (both ways) may not board, hit or ram each other (balls fly through, bots do not fire) until she is 2 safe zones (510 m) from the port, or 5 minutes pass, or the captor has captured or sunk another ship. It reuses the `inTruce` hooks. Not in the arena (it respawns the ship itself).
- Tests: `sim/ui4.test.ts` (3 tests). Open: Blue Marlin "ON LAND" warning (parked); arena 30 bots and Solo `TEST_MORE_BOTS` stay for now.
