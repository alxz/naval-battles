# Cane, Salt & Gunpowder — Game Guide

**Game version: ST-3 · UI-11 · document of 27 December 2026 · game by AZap · lexdev101 [at] gmail.com**

This is a living document for testers. It tells you what is in the game and how to play it, so you can check every feature. If you find something in the game that is not described here, or this text differs from the game, please report it: that is also a test result. The names in brackets after headings (for example HC-5) are development steps; they are shown in the build number at the bottom of the screen, so **always give the build number in your report.**

> The Caribbean, 1650–1720. Top-down view, pixel art. You are the captain of a small sailing ship. Bots sail around you: the warships of the powers, merchants, pirates. Earn gold, sink and take ships, take villages, grow your captain and do not lose your ship.

**What is new since the last version (25 December).**

- **Helmsman manoeuvres (ST-3).** Six "stay beside the enemy" orders: 80 M, 140 M, 250 M, STERN, RUN, STOP; keys 5–9 and 0, a HELM button on the phone (section 3.4a).
- **Letter size (UI-11):** one SMALL / NORMAL / LARGE setting for the whole game (section 2).
- **Villages changed (VB-2b…2f).** Each road has its own terrain (forest, bushes, cliffs, lake), night with torches, field burning, ship guns and a field gun, relief and siege, spies, straw dummies, revolt and an informer in the tavern (section 9). There are now 27 villages.
- **Phone (MOB-1…5).** "Sailing" and "fight" modes, an eight-square menu, a **fire joystick**, the HELM button, invitations for friends over the internet (sections 3.5, 11, 12).
- **Career and interface.** The captain window and a star in the flag column, a port window with a CAPTAIN tab; skill points are spent only in a trading port or in a village of your own side (section 10).
- **Small things.** Gun readiness arcs and range ovals (GH-1), the navigator looks 14 seconds ahead and steers round other ships (NAV-1), fight reports in the log (LOG-1), three new villages in the north of Hispaniola.

**About the pictures.** All screenshots in this version were taken again in build ST-3. Pictures of "finds", "treasure" and "legends" (section 6) are removed for now and will return after new shots. Diagrams (grey and coloured drawings captioned `Diagram`) are drawn by a program and show rules, not the game screen. The game text itself is still in English, so the screenshots show English words.

---

## Contents

1. The game in brief
2. Game modes and how to start
3. Ship, wind, fight
4. Boarding
5. A captured ship: prize, ransom, auction
6. The living sea: finds, night, weather, treasure, legends
7. Ports, tavern, shipyard, money
8. Jobs: goals, board, special jobs, rumours
9. Villages: the village battle and your own village
10. Career: the free captain
11. LAN and friends over the internet
12. Keys and touch controls
13. Look and interface
14. What we ask you to test
15. Known limits
16. Document history

---

## 1. The game in brief

- **Genre:** a "sandbox" against bots, plus play over a network for 2–4 captains.
- **Place and time:** the Caribbean, 1650–1720. Ten ports, four powers (Spain, France, England, and Holland, which only trades), two pirate havens, **27 villages**.
- **Ships:** sloop, brigantine, caravel, fluyt, frigate. The sea is alive: 24–28 ships sail, trade, fight and change.
- **You start** with a sloop. After that play as you like: pirate, naval officer, renegade, free captain.
- **Saving:** in Solo the game remembers the last game on the device and offers CONTINUE; the Career saves itself.
- **Everything is drawn by code.** Ships, islands, sounds and people are made by programs, so the pictures are simple and "pixelated" by design.

![](art/guide/sea-day.png)

*Fig. 1. The usual game view on a computer (1280×720). Top: a row of icons (sound, chart, spyglass, lamps, ship card, clock); under it on the left the goals flag and the gazette. Bottom left: compass with wind, speed and sails; above it six HELM buttons (section 3.4a) because an enemy is near. Bottom centre: guns and ammunition; bottom right: minimap and time-of-day dial. Top right: a small target card showing `FRIGATE?`: a ship seen from afar.*

---

## 2. Game modes and how to start

![](art/guide/title-pc.png)

*Fig. 2. The title screen. Bottom: buttons CAREER, SOLO, LAN, ARENA, HOW. Over the horizon a black ship and a neon ghost; on the scrolls a pirate's wanted poster on the left, a navy patent on the right. Bottom right: the build number (`V ST-3`). If a battle is unfinished, a green CONTINUE YOUR BATTLE plate appears at the top (keys C or Enter).*

![](art/guide-en/d-modes.png)

*Diagram 1. The four modes.*

**Solo.** Press SOLO (or key S) and choose a side: **PIRATE**, **NAVY** (the navy of one power, drawn by lot in each fight), **RENEGADE** (outlaw, enemy of all) or **RANDOM**. Keys: 1–4, first letters or X (RANDOM). Your side decides friends, enemies and the voyage goal. In Solo you can pause and speed up time (x2, x4; next to an enemy it stays x1).

![](art/guide/sides-popup.png)

*Fig. 3. The side window after SOLO: PIRATE, NAVY, RENEGADE, RANDOM and BACK, each button with a short rule beside it.*

**CAREER** (CR-0, see section 10). A free captain, neutral flag, its own reputation rules.

**LAN.** One person starts the host (`npm run serve` or the portable CaneSalt program), the others open the page and press LAN. Friends over the internet join by an invitation link. Details in section 11.

**Arena.** Bots only, you watch. SPACE is the next ship, B the bot's view. It needs the "code of the day", which the developer gives.

**HOW.** A button on the title screen and in the pause: short help (how to play, world rules, keys). It is the quickest way to refresh the controls.

**Test build.** The build number is written at the bottom centre of the gun panel (bottom right on a phone). Settings (sound, zoom, minimap, rings, your favourite placing of men and others) are remembered by the browser. The cogwheel at top right opens extra settings (some items need the code of the day).

**Pause window** (ESC): game time, number of hits and a table of ships met; buttons **RESUME**, **SAVE LOG**, **END GAME** (in Solo) or **SAVE + QUIT** (in Career), **LETTERS: SMALL / NORMAL / LARGE**, **FIRE: AIMED / SIDE**, **CLICK: CTRL / FIRE**. On Christmas days there are lights around the window. In Career the captain window opens with key **J** or the star (section 10).

![](art/guide/pause.png)

*Fig. 4. Pause in Solo. Left: time, hits and a "hull / sails / crew" table for your ship and the ones met (the rest are "not met yet"); right: six buttons. The garland around the window is festive (late December).*

**Letter size (UI-11).** One setting for the whole game: **SMALL**, **NORMAL**, **LARGE**. You can change it with: the `LETTERS` button in the pause; the `a:A` button in the corner of any fight screen (village, boarding); the `aAA` icon in the corner of the port, shipyard, tavern and captain windows; **CTRL + mouse wheel**; two fingers on a phone (on the phone boarding screen the button is inside the menu). Each press goes to the next size in a circle. Fight screens are drawn in whole scale steps (at 1280×720 a fight is drawn as 640×360, at LARGE as 427×240); if there is less room than 420×194, the large size does not switch on. When space is tight the words get shorter (`BEFORE THE STORM` becomes `THE BEACH`, `CENTRE` becomes `MID`). Old window-size settings are reset to NORMAL; on a phone the old STD became SMALL.

![](art/guide/letters-large.png)

*Fig. 5. LARGE: big letters, job lines wrap and the last ones move down.*

![](art/guide/letters-small.png)

*Fig. 6. The same screen at SMALL: more lines are visible, the tabs sit in one row.*

---

## 3. Ship, wind, fight

### 3.1. Ship classes

| Class | Crew | Guns per side | Hull | Role |
|---|---|---|---|---|
| **Sloop** | 60 | 4 | 264 | the fastest; your starting ship |
| **Brigantine** | 90 | 6 | 384 | all-rounder, pirates and navy |
| **Caravel** | 45 | 2 | 400 | merchant |
| **Fluyt** | 18 | 1 | 440 | merchant, the slowest |
| **Frigate** | 180 | 12 | 720 | the main force of the navy |

Merchants also have 2 stern guns. Men above the crew (the reserve) are needed to pick up boats and take in survivors.

### 3.2. Seamanship

- The wind blows **from somewhere**; the compass arrow shows from where. A ship is fast with the wind and slow **against it**: the screen says HEADWIND — SLOW. Against the wind you tack.
- Sails are changed with **W / S** (hold = throttle). In a squall reduce them below 75 %, or the canvas tears.
- The ship is **heavy to turn**: plan a turn early. Touching the shore does damage.
- **The autopilot stops at the last point** of the route: rudder straight, sails furled (W brings speed back).
- **Aground (AG-1).** After 15 seconds the button **G BOATS: PULL HER OFF** appears (on a phone BOATS: PULL HER OFF). Press it: the boats tow the ship for 10 seconds to open water (not closer than 60 m to land), the sails are furled, the old route is cleared. You can also get off with the rudder. The button is absent while your men are ashore and during boarding.

### 3.3. The helmsman: course, route, chase

The sails always stay yours. The rudder returns to you with keys **A / D** or the rudder buttons.

- **Course by click (HC-1).** On a phone a long touch on the sea (0.6 s still) sets a course; on a computer **CTRL (on Mac CTRL or ⌘) + click**. You see a dotted line with an arrow, a ring and the text `COURSE 147`; against the wind the helmsman tacks (`HEADWIND - TACKING`).
- **Route to a point (HC-5).** CTRL + click on the sea sends the ship to the point around known land; **CTRL + SHIFT + click** adds a point (up to four).
- **Route from the chart.** Open the chart (**M**) and click: route points. The helmsman goes round known islands; a faint dotted line shows in the game window.
- **The navigator looks ahead (NAV-1).** On a route the helmsman looks 14 seconds ahead and steers round ships he would otherwise hit; near a port and at a quay he does not turn away.

![](art/guide/route-line.png)

*Fig. 7. A chart route in the game window: bottom left the helmsman's note `AUTO  HEADWIND - TACKING`, the ship on a tack, a faint dotted line towards a point beyond the screen edge.*

![](art/guide/chart-route.png)

*Fig. 8. The chart (M) in route mode: `CHART - ROUTE` at the top, a route point on the map. Buttons at the bottom: ROUTE and ORDERS on the left, DONE and CLEAR on the right; the hint `CLICK: NEW POINT (4 MAX) OR PICK ONE UP`.*

- **CHASE (HC-5).** A click or touch on an enemy your guns cannot reach starts a chase: every half second the helmsman turns on the enemy, leading him. When close, press **G** (boarding). To stop: A, D, the chart, or the enemy dies or is lost. The target card has a `CHASE HER? [Y] [N]` button. On a phone only the CHASE button on the target card starts a chase; closer than 250 m it ends with the words `CLOSE: THE HELM IS YOURS`.
- **Interface shield (HC-4).** A click that started on a card, window, message or the chart does not change course and does not fire; for 0.3 s after a window closes the sea does not listen either.
- **ESC** clears first the card, then the message. A game message fades over the target but stays readable (at least 65 %).
- On a computer a plain click on empty sea **does nothing** (course only with CTRL); a plain click on an enemy in range fires. On a phone a plain touch never steers either: only a long touch sets the course, and on a route it comes with the hint `ON ROUTE. HOLD AGAIN TO LEAVE IT`.

### 3.4. Orders to the helmsman (SO-1, SO-2)

The **ORDERS** window opens with a button on the chart (M) (on a phone the ORDERS square in the menu). It tells the helmsman what to do at an encounter while he leads you **along a chart route**. The choice is remembered; while the window is open the game stands still in Solo and runs in LAN (the sheet closes after 30 s).

![](art/guide/orders.png)

*Fig. 9. The STANDING ORDERS window over the chart. Top: three sets (CAREFUL, KEEP ROUTE, HUNTER); below, rows MERCHANT, WARSHIP, PIRATE, LEGEND, VILLAGE and FRIENDS; the chosen option in each row is dark. Bottom caption: the helmsman obeys on a chart route; your hand on the rudder ends it.*

- Ready sets: **CAREFUL**, **KEEP ROUTE**, **HUNTER**. Rows: **MERCHANT** (GO ON, FIGHT), **WARSHIP** and **PIRATE** (GO ON, EVADE, FIGHT), **LEGEND** (GO ON, EVADE, BELL, FIGHT), **VILLAGE** (ROUND, GO ON, GUNS, LAND), **FRIENDS** (NO, YES: whether to call friends).
- **GO ON:** carry on along the route. **EVADE:** go round a peaceful ship at 480 m; if it heads for you, run at full speed. The helmsman's patience is limited (180 s of fleeing or 90 s of going round), then he heads straight for the point. He does not turn away just before a port.
- **FIGHT:** the helmsman turns the ship broadside and the bosun fires when the aim has settled. Hull below 60 %: the order is cancelled (BREAK OFF!). A surrendering ship he brings alongside: **you decide on boarding**. At a village: **ROUND** goes round, **GUNS** silences the guns from 140 m, **LAND** then stops at the pier for landing.
- An encounter starts at 900 m (legend: 750 m) and ends beyond 1300 m or when the ship is out of sight for 6 s. The helmsman judges by what the lookout sees: a false flag fools him too.
- At night a ship **without lamps is 35 % slower** (except in lit places: a port, 700 m from a lighthouse).
- The helmsman calls friends himself (one call per fight, no more than once in 90 s) if FRIENDS is set to YES.
- Your rudder cancels the route and the order.

### 3.4a. Helmsman manoeuvres: stay beside the enemy (ST-3)

The orders of 3.4 work on a route. A **manoeuvre** is different: the helmsman keeps the ship **at a set place relative to the enemy** while you fire. The guns are always yours.

- **On whom:** the enemy on the **target card**. The buttons show when the enemy is closer than 900 m.
- **Six orders:**

| Button | Key | What the helmsman does |
|---|---|---|
| **80** | 5 | holds 80 m from the enemy (close fight) |
| **140** | 6 | holds 140 m (medium range) |
| **250** | 7 | holds 250 m (long range) |
| **STERN** (hook icon) | 8 | gets **behind the enemy's stern** at 75 m: raking volleys (3.6) |
| **RUN** (arrow) | 9 | runs from the enemy |
| **STOP** (wheel) | 0 | cancels the manoeuvre |

- **How to cancel.** Touch the rudder: the manoeuvre ends. Touch the sails: the sails are yours, the rudder stays with the helmsman. A chart route waits and then resumes.
- **It ends by itself** when the enemy sinks, surrenders or is unseen for 8 seconds; RUN ends when the enemy falls 900 m behind. RUN cannot escape a chaser of equal speed (he keeps about 200 m).
- **On a phone** one **HELM** button beside the movement circle opens six squares (fig. 13).
- **What the developer checked** (duel against a bot, 24 fights each): with 80 M you won 22 fights, with 140 M and 250 M 20 each, with STERN all 24. Your task is to check **whether it is clear in a fight** and does not get in the way.
- Bots sailing in pairs now share roles: the farther one gets behind the enemy's stern.

![](art/guide/helm-crop.png)

*Fig. 10. An enlarged lower left corner: top row 80, 140, 250 (keys 5, 6, 7), bottom row STERN, RUN, STOP (keys 8, 9, 0). The word HELM above the row.*

![](art/guide/helm-active.png)

*Fig. 11. The manoeuvre switched on with key 5: the 80 button glows green, the line `HELM: 80 M` above the row, the words `CLOSE IN` under the ship; the sloop turns towards the fluyt. Top right: the target card `FLUYT / KLEINE BEER` with a Dutch flag.*

### 3.5. Guns

The main way to fire is **aimed (AIMED, GN)**. The old full broadside remains (key **B** or the FIRE button in the pause switches AIMED / SIDE).

- Every gun on the side facing the point aims at it and fires when loaded. Arcs: side 30°, bow and stern 20°. A point outside the arc or range: a red cross and the reason (RELOADING, OUT OF ARC, OUT OF RANGE).
- **Snap shot:** a plain click (spread 1.7 times larger). **Careful shot:** hold **SHIFT** over the target and the spread oval narrows in about 1.4 s; SHIFT over a ship locks onto it. **Right click:** one gun. **Double click:** a broadside. In port water a plain click does not fire.
- **Keys:** **Q** left side, **E** right, **SPACE** bow (SHIFT+SPACE stern), **1 / 2 / 3** round shot / chain shot / grape. Round shot hits the hull, chain shot tears sails, grape cuts down the crew.
- **Reloading** is slower in rain (+25 %) and snow (x1.2). If a friend is in the line of fire the bots hold their shot; you can fire anyway.
- **Ammunition** is limited; powder and men are sold in ports.
- **Readiness arcs (GH-1).** Gun arcs are drawn around the ship: a full yellow arc = loaded, an empty one = reloading, a thin grey one = no gunner. They appear only when needed (now on a computer too). The ammunition row at the bottom: 28×28 frames with a count (or an infinity sign for round shot); range ovals show while you aim.

**Phone: the fire joystick (MOB-4).** On the right is the **TURN** circle. It is a "relative" stick: put your finger anywhere and it moves the aim from the touch point. Words on the stick: `FIRE` (you may fire), a number (how many guns are loaded), `TURN` (turn broadside), `FAR` (beyond range), `MEN!` (no gunners), `AIM`. The fight hint: `SLIDE: AIM.  TAP: FIRE`.

- **Three levels of help** (the controls window on the phone): **FULL** (the bosun aims and fires by himself), **AIM** (default: the game aims, you move the aim and fire), **MANUAL** (you aim by touching the sea, one button per side). There also: GUNS RIGHT / LEFT (which side the stick is on) and button size BUTTONS NORMAL / BIG.
- The **NEXT** button changes the target; a **double tap** fires a full broadside. In Solo, while a finger is on the stick, time runs at half speed.
- On the left is the movement circle: left and right the rudder, up and down the sails. Above it, with an enemy closer than 900 m, the **HELM** button (3.4a).

![](art/guide/phone-fight.png)

*Fig. 12. A fight on a phone (844×390). Left: movement circle and the HELM button; bottom: target card `CARAVEL / LE MOUSTACHE, 156 M`; right: the TURN joystick circle and a shot icon (ammunition). Hint `SLIDE: AIM.  TAP: FIRE`, a red spread oval at the enemy ship, top right the minimap and a menu button with a red number.*

![](art/guide/phone-helm.png)

*Fig. 13. After pressing HELM: six squares 80, 140, 250 (labels `M OFF`), STERN, RUN, STOP. The STOP square is grey: no manoeuvre now. Bottom: the target card `FLUYT / DE WINDMOLEN, 154 M`; over it a short `CLOSE IN`.*

### 3.6. Position: raking fire and characters (ST-1)

A shot flying **along** the deck (into the bow or stern) passes all the guns and men and hurts far more.

![](art/guide-en/d-rake.png)

*Diagram 2. Get behind the stern or under the bow: shots run along the deck. One rule for you, the bots and the forts.*

- Over the target the text **RAKE HER STERN!** or **RAKE HER BOW!** lights up while you are by her bow or stern and your side reaches. When aiming you see two yellow cones. After a hit: `YOU RAKE HER STERN`; when they rake you: `THEY RAKE YOUR STERN: TURN`.
- **Three characters of bot captains** (warships; visible through the spyglass over the flag, then in the ship window, line CAPTAIN):

| Character | How he fights | Share |
|---|---|---|
| **GUNNER** | chain shot at the sails first from 125 m, keeps his distance, tries to get behind the stern | 35 % |
| **BOARDER** | comes close, takes grape earlier, rams more often, boards with a smaller advantage | 30 % |
| **CAREFUL** | leaves earlier: at 42 % hull instead of 30 % | 35 % |

### 3.7. Ship wounds (ST-2)

A heavy hit can leave a **wound** of size 0 to 1; the crew reduces it, at zero the wound is closed.

![](art/guide-en/d-wounds.png)

*Diagram 3. Four wounds: fire, leak, rudder, mast.*

- The crew mends by itself, even in a fight, but **one wound at a time**. The usual order: fire, leak, rudder, mast. The fewer men, the slower.
- Beside the ship panel is a row of wound signs: a green frame = being mended now, a red bar = how much is left. **A tap or click on a sign makes that wound first**; on a computer also key **J** (next wound).
- A burning ship is visible: flames and black smoke downwind. Words at the top: FIRE ABOARD!, HER MAST IS HIT, THE LEAK IS STOPPED. In the window of a foreign ship at close range there is a DAMAGE line.
- You can drown from fire or a leak. During boarding the wounds freeze.

### 3.8. Damage, friends and enemies

- A ship has a **hull**, **sails** and a **crew**. A ship can sink, leave the fight by "striking its flag", or be taken. Experienced sailors (**veterans**) fight better and move with you to a new ship.
- The flag on the ship and on the chart shows the power. A black flag is a pirate. A **renegade** sails with black sails and a **red "bloody" flag**: he is the enemy of all.
- **The powers fight each other** (LIFE-1) by a relations table. The Dutch are neutral, pirates attack everyone but their own. A bot chooses a target by the flag it sees, so a false flag fools the bots too.
- There are 24–28 bots at sea: 40 % merchants, 25 % pirates, the rest warships. A sunk ship is replaced after 60 s by a new one from the nearest port of its flag (not closer than 600 m to you). Ships have real names (shown in the target card, the pause and the messages).
- **Convoys:** merchants gather with an escort of their power; the escort protects them and earns a bonus for a convoy brought home.
- **Port law.** In the safe water of a port (255 m) you may not fight. Shore guns fire on an offender up to 450 m. After several offences a pirate becomes a renegade. A harbour protects from waterspouts.
- **Call friends:** key **C** (friendly bots within 1000 m come to you).

### 3.9. The target card

Top right is a small transparent card: the ship you are chasing; otherwise the one you aim at; otherwise the nearest enemy. The class shows as `FRIGATE?` by silhouette and as `FRIGATE` from the distance at which the flag is read. Pressing it opens a window: class, name, flag, guns, speed, hull, course, distance, a CAPTAIN line (character), DAMAGE. Unknown things are written as unknown. The `a:A` button changes the letter size. On a phone the card is at the bottom; the **HELM** button (3.4a) appears when the card has a target closer than 900 m.

---

## 4. Boarding

Come close to a weak or slow ship (about 15 m, speeds nearly equal) and press **G**. If the enemy has already struck his flag, you simply take the ship. If a bot attacked you, you see the same screen as the **defender**.

![](art/guide/board-pc.png)

*Fig. 14. The boarding screen on a computer. Top left: your men and spirit (`YOU 60`); centre: the wave number (`WAVE 1 OF 4`) and ropes (`ROPES 8`); right: the enemy flag and a range for his men `~11-25` (the exact number is hidden). In the middle two ships side by side and a plate with the captain's shout (`PRIME YOUR MUSKETS!`). Bottom left, the row "places of men": BOARD (BOSUN), GUARD ROPES, MASTS; in the middle the three styles RUSH, VOLLEY, HOLD; right: AUTO, RANSOM, LEAVE, DETAILS and READY?.*

![](art/guide-en/d-wheel.png)

*Diagram 4. The styles beat each other in a circle.*

**How a wave goes.** The fight goes in **waves**, up to four.

1. **Their captain shouts** (a white plate by his ship, and a voice). The shout is true: merchants 80 %, pirates 65 %, navy 60 %. The bot picks a style **before you** and cannot change it after seeing your plan. A live captain in LAN does not shout yet.
2. You press **RUSH**, **VOLLEY** or **HOLD** (keys **1 2 3**). The card says what each style beats.
3. **READY** lights and 15 seconds run. READY (Enter, Space) starts the wave at once; so does the end of the countdown. Change the style or the places of men: the countdown restarts. Until a style is chosen, nothing ticks in Solo.
4. **A wave lasts 5 seconds:** grapnels, volley, ships close, boarders leap over, hacking, the fallen, back. The result is shown by the ships: losses, ropes cut, whose style won.

**Places of men** (keys **Q W E**):

| Defence | Attack |
|---|---|
| **PIKES + NETS**: pikes and nets (pikes break by a fifth per wave; without pikes defence x0.9) | **BOARD**: go over the side |
| **CUT ROPES**: cut the ropes (first wave: six cutters) | **GUARD ROPES**: hold the ropes |
| **MASTS**: marksmen at the masts | **MASTS**: marksmen at the masts |

A second press on MASTS changes the target: cutters, boarders or the **officer** (each hit fells him with a 40 % chance). Until you press yourself, the **bosun** sets the places of men (caption BOSUN). Every ship has officers (sloop 1, brigantine 2, frigate 3): a killed officer weakens his side to the end of the fight.

**Buttons at bottom right.**

- **AUTO** (key 4): the bosun picks the style and presses READY after a second; any press of yours gives the command back to you.
- The **attacker** sees **RANSOM** (demand a ransom) and **LEAVE** (withdraw). The **defender** sees **GOLD** (buy off) and **STRIKE** (surrender: the second press, `SURE?`, confirms).
- **Ransom (GOLD / RANSOM).** Offer 50, 75 or 100 % with an amount; you can do it even before the first wave. The bot wants: up to 1.1 to 1 half, up to 1.6 to 1 three quarters, when stronger only everything. If you offer a quarter less, he names his own sum; your answer is PAY or REFUSE. He takes nothing under 100 gold.
- **DETAILS**: strength sliders and items (grape, grenades, armour, rum) for those who want precision.
- **Menu and icons:** the mouse wheel zooms the ships; the fight log opens with a button; letter size `a:A`.

Phone: fig. 53 (section 12). Two fingers zoom the ships up to x3, one moves, a double tap resets.

- The fight **ends** when one side has under 40 % of its men. After it there are about 30 seconds of peace (no attacks, no collision damage).
- **Seen and heard** (BS-1c): bugle and the captain's words, the whistle of a grapnel, an axe on a rope, a grenade (arc, smoke, fire until the end of the wave), an officer falls, men in the water, shark fins. No more than 7 sounds play at once.
- **Surrender without a fight.** A weak crew, small chances, a broken hull or fear: the ship may strike its flag. Merchants surrender more readily, frigates and brigantines less.
- **In LAN** the bot's plan (`nextA` / `nextD`) is hidden on the host; the browser sees only the shout.

---

## 5. A captured ship: prize, ransom, auction

After a victory the **loot window** opens. You decide the fate of the prize: **take** (leave a prize crew and send her to port, or move over), **plunder**, **let go** or **sink**. If you moved over, the old ship goes to port as your prize or is scuttled. Your prizes are **green** on the chart and minimap, and friends do not attack them. A prize with a prize crew reaches port: the port **buys** it (up to half its treasury) or puts it up for **auction**; for a ship under a black flag a nation pays a **bounty**. In LAN the window closes by itself after 20 seconds.

**If you take the ship of a live person (LAN-2):** TAKE THE SHIP (you move to her, your old ship is scuttled), SINK IT, LET IT GO (the ship sails on, with enough men aboard to sail). **SEND AS PRIZE is not possible.**

Survivors of a sinking climb into **boats**: come within 15 m and slow down, and the men join your crew.

---

## 6. The living sea

All this works in Solo, LAN and Career; the bots live in the same sea and act **only on what they see themselves**.

### 6.1. Finds at sea

Ahead on your course, out of sight, finds are born; the **lookout** notices them (a LOOKOUT message and a mark on the chart). Finds do not appear while you are in safe water.

| Find | What is in it |
|---|---|
| **Wreckage** | 20–80 gold, sometimes a cask of chain shot or grape |
| **Bottle** | gold and a letter: it marks another find or gives a treasure map |
| **Castaways** | 3–8 men (some experienced) on the beaches of small islands |

To pick one up, come right up to it and **slow to 4 m/s**. Finds live 8–12 minutes. *(This version of the document has no pictures of finds, treasure, digging and legends: they could not be reproduced in the test build.)*

### 6.2. Day and night

- **A day is 12 minutes:** morning 10 %, day 45 %, evening 10 %, night 35 %. The dial is left of the minimap.
- **At night you see half as far.** Lit lamps give a ship away from afar, an **unlit** ship is almost invisible; but without your own lamps it is darker around you. Lamps (key **K**) light the sea round you for a hull length. Without lamps the ship is 35 % slower (3.4).
- Ports and lighthouses light fires in the evening and at night: the water by a port is lit, shore guns see an offender. A night landing meets a weaker garrison.

![](art/guide/sea-night.png)

*Fig. 15. Night: a circle of light from the lamps round the ship, the rest of the sea dark; only the nearest island and port lights are visible.*

### 6.3. Weather

Weather cells live 5–10 minutes, radius 450–850 m; they show on the chart.

| Phenomenon | What it does |
|---|---|
| **Rain** | visibility 70 %, powder gets damp (reload +25 %), sails wet |
| **Squall** | stronger wind and gusts, visibility 50 %; with sails above 75 % the canvas tears |
| **Snow** | only in the north and **on Christmas days**; visibility 40 %, ship x0.8, reload x1.2, ice floes around |
| **Waterspout** | from a strong squall: lost sails, holes, men overboard; keep beyond 150 m. **Harmless in a harbour** |
| **Lightning** | in the middle of a squall and heavy rain lightning strikes; if close, the whole screen flashes |

![](art/guide/rain.png)

*Fig. 16. Rain: a grey weather cell over the ship; damp powder, worse visibility.*

![](art/guide/squall.png)

*Fig. 17. Squall: a dark cell, strong wind; reduce sails below 75 %.*

![](art/guide/snow.png)

*Fig. 18. Snow (north and Christmas days): very little is seen, and few see you.*

### 6.4. Treasure, maps and secret places

**A treasure map** comes from a captured ship (15 %), a village (20 %), a bottle (25 %), or a tavern rumour. A **dotted circle** of 300 m appears on the chart around the island with the treasure. 16 places, all farther than 1200 m from ports.

1. Come to the circle: closer than 150 m the lookout shows an X on the beach.
2. Stand off the shore and **do not move** (under 1.5 m/s, drift up to 80 m) within 90 m of the X.
3. Press **G**: a party digs for **40 seconds**; an enemy closer than 700 m disturbs it.
4. The find: a chest of 300–1200 gold; in 30 % a cask; in 20 % an enemy comes at the sound of the spades; in 10 % the hole is empty but holds a hint map.

**Secret places** (revealed when you sail up): a smugglers' cove (hull repair up to 60 %, then a 5-minute pause), a sunken galleon (dive once for 60 s: 400–900 gold), in the north an **ice cove** (penguins and Santa's lost cargo 900–1400 gold; out of the winter season there is a wandering island).

### 6.5. Legends

They are born rarely, ahead on your course and only near a live captain (none in the arena). Bots keep away from them.

| Legend | What to do |
|---|---|
| **Whirlpool** | a 20 s warning; keep beyond 420 m, when pulled in steer against the spin |
| **The Drowned** | a pale glowing hull; avoid it, or sink the "ominous" one for 700–1000 gold |
| **Flying Dutchman** | an empty black ship with a neon edge. **3 minutes** to sink her: the reward is a treasure map, grape, chain shot and a chest of 300–500 (double within 60 s); too late: **a curse for 15 minutes**, all pirates and renegades within 8000 m come for you |
| **Kraken** | the far north; cut or shoot three tentacles (round shot 20, grape 10, chain 5); 800 gold is split by damage |

All messages are now parchment scrolls with a seal and a golden cross (X); only **one** is visible at a time. Mystic messages appear as **neon cards**. A card has `a:A` (letter size), scrolling by wheel or finger and a time bar (10 s).

---

## 7. Ports, tavern, shipyard, money

**The powers.** Spain: Havana, Santiago, San Juan. France: Leogane, Tortuga, Santo Domingo. England: Port Royal, English Harbour (Antigua). Pirates: Pirate Haven, Cutlass Cove. Holland only trades.

### 7.1. The port card

Come to a port and press **U** (on a phone **(i)** at the quay; the port menu has eight squares, fig. 24) or click the **buoy**, the **name** or the **town** (not the ring round it). The card fills 90–98 % of the screen. Tabs: **PORT**, **SERVICES** (repair, powder, men), **TRADE**, **BOARD** (jobs), **GAZETTE** (the town paper). The golden buttons **TAVERN** and **SHIPYARD** beside the tabs open separate windows while you stand in safe water. In **Career** a golden **CAPTAIN** tab is added and the row of tabs wraps onto two lines.

![](art/guide/port-card.png)

*Fig. 19. The Port Royal card, PORT tab. Left: a picture of the port, its name, flag and motto. Right: flag (`ENGLAND`), kind of port (`LARGE COLONIAL PORT`), attitude to you (`YOUR OWN FLAG`, in green), safe water (`255 M: NO FIGHTING`) and three shore guns. Over the tabs the golden TAVERN and SHIPYARD; top right the letter-size icon `aAA` and a cross.*

![](art/guide/port-career.png)

*Fig. 20. A port card in Career (Tortuga, France). A CAPTAIN tab was added; tabs in two rows. Attitude to you: `A FRIEND`.*

![](art/guide/port-services.png)

*Fig. 21. The SERVICES tab: entry fee (10 gold), hull repair (0.15 gold per point) and sails (0.08), grape and chain shot (1.5 per unit), new men (0.5 gold), a free patch up to 30 % of hull and sails, credit up to 600 gold (debt 0).*

![](art/guide/port-trade.png)

*Fig. 22. The TRADE tab: what the port makes (`MAKES: GUNS, POWDER, TOBACCO`), what it buys (`BUYS: SUGAR, COFFEE`) and how it pays for prizes (`PRIZES: BOUGHT FOR GOLD, IF THE PORT IS RICH`).*

![](art/guide/port-gazette.png)

*Fig. 23. The GAZETTE tab: the port paper (`THE PORT ROYAL GAZETTE`, day 1). Left "The sea today" (weather, ships in harbour, news from the sea), right "Rumours and notices" (treasure under the sand, hurricane season, a map sold twice).*

- **The entry fee** depends on the port and flag (at Port Royal 10 gold for its own flag; at an enemy port the fee was once 60), then 5 minutes free. **Repair**: the price depends on the flag (own x0.5, neutral x1.5, enemy x3, and an enemy port sells you no powder or men).
- **Shore guns** fire on an offender. A poor port (under 400 gold) fires less and does not repair its own fleet.

![](art/guide/phone-port.png)

*Fig. 24. A port on a phone (Cutlass Cove, a pirate haven, `YOUR FLAG`). Eight squares: TAVERN, YARD, TRADE, REPAIR, JOBS (red number 3: three jobs), NEWS, CAPTAIN (grey: no captain in Solo) and LEAVE. The (i) icon shows the port card.*

### 7.2. The tavern (TAV-1…4, VB-2f)

A full-screen window: on the left a living room (day or night, as in the game); on the right the name of the house, the keeper, a description of the room, **free talk** and **rumours for sale** with the sellers' names.

![](art/guide/tavern-day.png)

*Fig. 25. The Three Tuns tavern (Port Royal), daytime. Right: the name, the keeper (`KEEPER: WIDOW MARGERY HALE`), a description of the room, "talk at the tables" (`TALK AT THE TABLES`, four lines a day, free, no price) and the line `BETTER NEWS, FOR A PRICE (YOUR PURSE: 154 GOLD)`: two rumour sellers, One-Eyed Jack Morrow (120 gold) and Sukey Bramble (80). The window is set to small letters (SMALL) here: at NORMAL on a 1280×720 screen the sellers' list runs below the edge.*

![](art/guide/tavern-night.png)

*Fig. 26. The same tavern at night: candles, a cat asleep on the bar, lower prices (`BETTER NEWS, CHEAPER BY NIGHT`: 100 and 70 gold).*

- **Three tables** in the picture: pointing lights a table, the cursor becomes "?". Click or tap: name, phrase, price, YES / NO. Above a table a tick (rumour bought) or a red X (nothing to tell). At the tables sit two regular sellers and a **passing guest** who changes the talk every 40 s.
- **Paid rumours** (always true at the moment of payment; the gold goes to the port treasury; one rumour a day from a person, hold at most three):

| Rumour | Price (night) | What you get |
|---|---|---|
| Treasure | 150 (130) | a treasure map |
| Laden merchant | 80 (70) | name, cargo, ports, where seen |
| Full village chest | 100 (85) | village, gold, men |
| Outlaw with a bounty (only for captains under a nation's flag) | 60 (50) | who and where |
| **Informer** (VB-2f) | 120 (100) | a man in a garrisoned village: straw dummies will not fool you, no alarm, secret deeds are not used up, revolt succeeds more often (9.7) |

- The rumour goes to GOALS (HOW, HEARD AT, GOOD FOR, WHERE) and to the chart as a pin. To drop it, press **GIVE IT UP** (a second press within 3 s confirms; the gold is not returned).
- The wheel or two fingers zoom the scene (up to x3); over the text the wheel changes the three letter sizes. **Exit** (X, ESC, the LAN timer) returns to the port card. A governor's job and hiring a crew are postponed.

### 7.3. The shipyard (SH-1)

Gold turns into a better ship. On the left your ship on the slip (it changes: a thicker belt, longer guns, taller masts); on the right three places: a green plus and a red minus. Before paying, a YES / NO question.

![](art/guide/shipyard.png)

*Fig. 27. The Port Royal shipyard: left your sloop on the slip, right three places. `PLANKING` (150 gold): −12 % round-shot damage, but −3 % speed and −5 % turning. `HEAVY GUNS` (200): +12 % hull damage, but +4 % reload time and 5 men per gun. `MORE SAIL` (150): +5 % speed, but +20 % sail damage. The purse holds 98 gold, so every button says `NOT ENOUGH GOLD`.*

![](art/guide-en/d-shipyard.png)

*Diagram 5. Three places, two levels; each level has its own minus.*

In the ship card (key I) there is a FROM THE SHIPYARD section.

![](art/guide/ship-card.png)

*Fig. 28. The ship card (key I), page 1 of 2 (`CLICK: NEXT 1/2`). Top: the class name (`SLOOP`). SHIP block: gold (82), hull (264/264), sails. CREW block: men 60/60, officers, veterans, boarders, marksmen (up to 45), reserve 15. BOARDING STORES block: ropes, items, grape, grenades, armour, rum, nets (one per wave). Top right a cross.* Bots do not buy upgrades; they cannot be removed. Every port has a shipyard (except a hostile one).

### 7.4. Money and the rules of the world

1. **Money comes from Europe.** The Crown pays for sugar and coffee brought to a port of its own power (duty 20 %). The more merchants are taken, the poorer the power.
2. **Everything else costs gold:** entry, repair, powder, men, shipyard, rumours.
3. **No gold?** A ship under a power's flag gets **credit** (30 % of its value; half of your earnings go to repay it). **Any port that lets you in repairs the ship for free up to 30 %.** Pirates get no credit.

Also: a port buys prizes (no more than half its treasury); in the havens fences buy prizes at 60 %. **Bounty on a pirate**: +60 gold for each merchant he sank or took (up to 600); a warship of a power that sinks him gets the price. **The economy window** (key **P**, code of the day): the gold of powers and ports.

---

## 8. Jobs: goals, board, special jobs, rumours

### 8.1. Goals and GOALS

In Solo you have a **goal of the voyage** (GOAL OF THE VOYAGE): sink N enemies, earn 1500 / 2500 / 4000, reach a port, survive 6–10 minutes, sink the biggest ship, rescue castaways, find treasure, deliver cargo. A new goal comes 20 seconds after one is done or failed. The goal of the voyage cannot be cancelled.

![](art/guide/goals.png)

*Fig. 29. The GOALS window: a scroll `CURRENT GOALS`, under number 1 the task `TAKE A SHIP AS A PRIZE` with details.*

![](art/guide/messages.png)

*Fig. 30. The MESSAGES window: a table NO. / TIME / WHAT HAPPENED, newest on top (for example `SUNKEN GALLEON`, `YOU SAIL AS A PIRATE`).*

**GOALS** (the flag or **TAB**): a parchment scroll: current tasks numbered 1, 2, 3 at the top, details below (pay, time, how to do it, where). **MESSAGES** (the gazette icon or **SHIFT+TAB**): a table NO. / TIME / WHAT HAPPENED, newest first, 20 lines a page (10 on a phone), page with NEWER / OLDER; it keeps 100 messages, **only important ones** (jobs, gold, prizes, boarding results, villages, legends, damage). Trifles like "night has fallen" appear only as a card. The wheel over the window scrolls it instead of zooming the sea. Close: the cross, ESC or a click outside.

**Pins (JOB-1).** Golden numbered pins (1 goal, 2 job, 3 rumour) stand on the chart, the minimap, over the place at sea and as an arrow with a distance at the edge. Agent and scout: a circle you must enter; hunt: the "port's tip" and the "last seen" place of the ship.

### 8.2. The job board (BOARD)

![](art/guide/port-board.png)

*Fig. 31. The BOARD tab at Port Royal (Solo): three jobs: valuables (630 gold) and two deliveries (910 and 1430), each with pay and a time limit.*

Three or four jobs per port (in Career together with the special ones, see fig. 48 in 10.2), changing every game day (12 minutes). A finished job goes away for three days and returns with different pay (85–125 %). To take one: stand in the port's safe water, touch the line, answer YES. One job per ship; **ABANDON** or GIVE IT UP refuses it. The pay is **withheld from the port treasury when you take it** and goes to you in full; on failure it returns to the port. A port with a treasury under 1.2 times the job pay offers no jobs.

| Kind | What to do | Special |
|---|---|---|
| Valuables, spy, VIP | carry from port to port | the VIP has a time limit |
| **Agent** | a spy to a port of another power, enter within 70 m of the centre | 4 in 10 at night: by day the contact waits; pay +25 % at night |
| **Scout** | a spy to a pirate village, at the pier at speed up to 3 m/s | only worlds with villages |
| **Hunt** | the port names one outlaw ship: you or a friend sink her, or take her | pay 15 % of the class value; someone else's win: the job is lost |
| **Epics** (after 3 jobs) | THE PIRATES' MAP (2200–3000 gold): take the map at a pirate village pier, *the Dutchman's hunt begins* against you, bring it back; THE KRAKEN'S BEAK (1800–2600): go to the north, get a share in killing the kraken, bring it back | the stages show in GOALS |

### 8.3. Three special jobs (MIS-1)

They hang under the ordinary ones in BOARD, in about six ports out of ten. They work in Career, Solo and LAN. Their ships are taken from real warships of the sea that nobody is watching; if there are no suitable ones, the job is not on the board.

![](art/guide-en/d-missions.png)

*Diagram 6. Run the blockade, take him alive, relieve a village.*

**Relieve a village in more detail.** A raider hovers by the village and waits for the hour (time in GOALS), then heads for the pier. Either beat him at sea (sunk, taken or driven off: the job is done), or stand at the pier and press **TO THE WALLS**: the elder gives you the command. **+5 MEN FROM SHIP** puts your own men on the walls; survivors return aboard. If the raider has not landed 8 minutes after the hour, the village is saved.

---

## 9. Villages: the village battle and your own village

There are **27 villages** on the chart, each with its own population: locals, hidden pirates or a garrison of a power. **Landing:** approach the pier slowly (a golden circle of 150 m) and press **G** (on a phone the LAND button). A hint over the ship: `G: LAND AT HISPANIOLA SOUTH` (at your own village `G: VISIT …`). If someone else's battle is already on at the village, landing is forbidden ("a battle is on there: wait"); an empty village is occupied without a fight.

![](art/guide/phone-village.png)

*Fig. 32. The same screen on a phone (844×390), the village Jamaica north (English). Shorter words: the title `THE BEACH`, buttons QUICK, PLAN, TRICKS and "back to the ship" (−20 G, the landing fee). Signs on the roads: forest on the left (`?`: no men visible), about 45 men in the centre, cliffs on the right. The red plate `45 BAD`: the odds of a quick storm are bad.*

### 9.1. The screen before the assault (VB-1, VB-2)

You stand on the beach with the village before you: three roads (left, centre with the gate, right) and a square. Over the posts are blue signs with the number of defenders: `~8` (an estimate), `?` (nobody seen). Beside each road a terrain plate (9.2). At the bottom four secret deeds and two big buttons; over the field **QUICK STORM** (red) and **SIEGE** (9.5).

![](art/guide/v-deeds-day.png)

*Fig. 33. The first page, day. Title `BEFORE THE STORM`; left you (`YOU 16` and a spirit bar), right `LOCALS? ~10` (locals, the number is inexact). Plates: left `OPEN: ALL IS SEEN`, right `FOREST: A ROUND LATER`. At the bottom the buttons SPY (40 gold, 40 % chance), BRIBE GUARD, PAY PEASANT, BUY THEM (grey: no gold or no gate) and the green PLAN > YOU LEAD. A red plate `QUICK STORM / BOSUN, 13 MEN. ODDS: GOOD`.*

![](art/guide-en/d-roads.png)

*Diagram 7. Battle rules: three roads, cover, breakthrough, the square, the stone house.*

| Step | What you see | What you do |
|---|---|---|
| Before the assault | the village, numbers or "?" over the posts, terrain | secret deeds (SPY, BRIBE GUARD, PAY PEASANT, BUY THEM, at most two), SIEGE, QUICK STORM, PLAN or LEAVE |
| Plan | your men on three roads | + and − (right click: 5 steps at once), a means per road, night and ship buttons, START |
| Rounds | their captain's shout, your men and theirs | RUSH, VOLLEY or HOLD, then READY (15 s) |
| Stone house | shots from the windows | OFFER TERMS (refused: straight to the assault) or STORM |
| End | the result card | CONTINUE |

![](art/guide/v-plan-day.png)

*Fig. 34. The assault plan, day (`PLAN THE STORM`). On the beach your three parties: LEFT 6, CENTRE 7, RIGHT 3 (in all `MEN 16 OF 45`, `ITEMS LEFT 4`); − and + at each road, beside it AXES (the means: axes; a press changes it). On the right road is a forest: instead of a means there is the sign `~60% UNSEEN` (the chance to pass unseen, 9.2). Left the plate `SHIP IS SILENT / TAP: BROADSIDE` (9.4), right START.*

![](art/guide/v-round-spy.png)

*Fig. 35. Round 1: the men run along the roads, numbers red (yours) and blue (theirs). Top right a white plate `GIVE THEM LEAD!` and the spy's violet plate `YOUR MAN: "RUSH"` (9.7). Bottom: three styles RUSH, VOLLEY, HOLD ("what it beats") and READY? with a countdown.*

Basic rules:

- Three roads fight at once: left, centre (the gate), right; one style for all. The gate gives defenders 30 % cover, a barricade 15 %, carts on the square 5 %, the stone house 40 %; "at home" another +15 %.
- A road is broken when its guard has fallen to 30 %: that party goes on to the square. A repelled party (40 % or less) helps its neighbours or goes back to the boats. A side with at least 1.6 times as many men is never thrown back.
- Fire strips cover and burns 10 % of the loot per arson; grenades halve the cover in round 1.
- Each whole village gun takes one of your men at landing (three round-shot hits put a gun out for 3 minutes).
- If you win: the village is yours, your flag flies over it, the chest fills (up to 600), the garrison grows (+1 man in 3 minutes). The village income comes from its holdings (fish, sheep, garden, field): each gives **+15 %** gold a minute; when you take a native village you also get 25 gold for each.

### 9.2. Terrain: open, bushes, forest, cliffs, lake (VB-2b)

Each village has its own terrain on each of the three sides. A plate beside the road names it and says what it means:

| Plate | Meaning |
|---|---|
| **OPEN: ALL IS SEEN** | open: defenders see everything |
| **BUSHES: MEN ARE HIDDEN** | bushes: some men are hidden (9.3, ambush) |
| **FOREST: A ROUND LATER** | forest path: the party arrives a round later but may slip round unseen |
| **CLIFFS: NO WAY** | cliffs: nobody can pass this way, and nobody guards it |
| **LAKE** | lake (Samana only): water instead of a road |

**The forest path.** The party is small: **at most a third of your men and at most 15**, no powder or pots. Instead of a means on the road there is a button with a chance `~60% UNSEEN` (`PASS` on a phone): the chance to pass unseen. The chance rises at night (+25) and in fog (up to +20), and falls with the number of men (minus 1.5 for each above six), with lookouts (minus 3 each) and with an alarm (minus 25). An unseen party comes out behind the defenders. If the defenders put a watch of 40 % or more on the forest road, they **fell trees**. The words `OUT OF THE FOREST: YOUR MEN ARE BEHIND THEM!` and `YOUR FOREST PARTY WAS SEEN: THEY WAIT FOR IT` report the outcome after the round.

**The fortress.** If a village has cliffs at the sides and back (as Jamaica south and Tortuga north do), it cannot be outflanked: there is no road, `CLIFFS: NO WAY`, and the income is a quarter lower.

![](art/guide/v-forest.png)

*Fig. 36. The village Gonave south, day. Left `OPEN: ALL IS SEEN`, right `FOREST: A ROUND LATER`; `~24` at the gate, `~10` at the left road, `?` at the right. Bottom: SPY (40 gold), BRIBE GUARD, `PAY PEASANT: ONLY AT NIGHT` (a peasant is paid at night), `BUY THEM: NO GOLD`. The title `FRANCE ~42`: the village flies the French flag.*

![](art/guide/v-cliffs.png)

*Fig. 37. Jamaica north (an English village): forest on the left, behind the houses on the right the plate `CLIFFS: NO WAY` (cliffs, no road). `~12` at the gate. At the bottom the button `BUY THEM: ~180 GOLD ~100%` (buy the garrison's surrender).*

### 9.3. Night, fire, ambush (VB-2c)

- **Night.** The title `THE NIGHT BEFORE`. With no alarm the defenders hit at half strength in round 1. On the plan page a lights button appears with two states: `NO LIGHTS: UNSEEN, SOME GET LOST` (you are not seen and the village's blow in round 1 is weaker, but about 30 % of your men wander lost in the dark before the fight) and **torches** (+10 spirit, but you are seen). The village's **bonfire** lights one of the roads.
- **Bush ambush.** If a road has bushes, half the defenders hide and strike once in round 1: against RUSH x1.3, against VOLLEY x1, against HOLD x0.4; at night the ambush strength is x0.7. The warning: `BUSHES! HOLD IS SAFEST IF AN AMBUSH WAITS`.
- **Burning the field (VB-2c).** The `BURN THE FIELD` button exists only for five villages with a field by the gate. Smoke drifts downwind and covers one road (`SMOKE COVERS RIGHT`). Defenders' water gear halves the fire; a burnt field stays black for 20 minutes. The bosun reports `HE BURNS THE FIELD` and `WITH TORCHES`.
- **The wall captain** (your own village, section 9.8) chooses before the fight: **NONE / AMBUSH / BONFIRE / BURN**.

![](art/guide/v-night.png)

*Fig. 38. Night (`THE NIGHT BEFORE`): dark, fires burn at the houses and on the forest road, a bonfire at bottom right by the forest. Plates OPEN and FOREST, a red plate `QUICK STORM / BOSUN, 37 MEN. ODDS: GOOD`, at the bottom SPY 75 %, BRIBE GUARD 60 % (higher chances at night).*

![](art/guide/v-plan-night.png)

*Fig. 39. The assault plan at night: LEFT 13, CENTRE 16, RIGHT 8. Bottom right the lights button `NO LIGHTS: UNSEEN, SOME GET LOST`; at the gate a red plate `GUN`: the village has a gate gun (9.4). For the forest road the chance is `~40% UNSEEN`; on the left the plate `SHIP IS SILENT`.*

### 9.4. Guns: the ship and the village (VB-2d)

- **The ship at the pier.** A button on the plan page switches between `SHIP IS SILENT` and `SHIP FIRES FIRST` (a first volley at the village, press `TAP: BROADSIDE`). The volley: the gate is defended half as well, one defender fewer, the village's spirit −5, the gate gun is silent. The price: the villagers wake, loot −10 %. The defenders' water gear halves this volley too.
- **The field gun** (`FIELD GUN`): one item and four men; it breaks the gate, fires grape, and breaks the stone-house door. A RUSH round silences it. It does not go through the forest.
- **The village gate gun.** Some villages fire grape at the gate in round 1. A red plate `GUN`, a `GUN` button; it replaces the ambush and the bonfire when a captain leads on the walls.
- **Shore guns** (9.9) remain.

### 9.5. Relief and siege (VB-2e)

- **Relief.** With the first shot the village sends a runner. Up to 8 real men come from the owner's ships (closer than 900 m) or from the nearest village (closer than 2 km). A plate on the field: `RELIEF: 8 IN 2 ROUNDS` (3 rounds from a far village; at night they are easier to miss: +1 round). **Press the plate** and your party blocks the road (an ambush: half the relief die, the rest arrive a round later, no more than three go home).
- **Siege.** The **SIEGE** button (`HUNGER FIGHTS FOR YOU`) before the assault; you need at least 80 % of the garrison in men and at least 8. Watches of 15 seconds (at most 12: three minutes). The village's food is three watches plus one per point of wealth; hunger lowers spirit by 3 or 6, 5 % of the garrison deserts, a white flag is possible; the chest shrinks 4 % per watch. You may stop the siege: `BREAK OFF`, return to the ship: `TO THE SHIP` (if it is time to sail the button turns red `SAIL … M!`), or go to the assault: `STORM > MAKE A PLAN`.
- **The village answers:** later relief, a **sortie** (`SORTIE!`, with a live captain every three watches), guns at your ship by the pier, the owner's ships come on the alarm. One siege per landing. In Solo time runs on the siege screen.

![](art/guide/v-siege.png)

*Fig. 40. The siege (`SIEGE`): bottom left `FOOD: 4 WATCHES` and a `THEIR COURAGE` bar; buttons `CHEST 100% / THEY HIDE GOLD` (the chest is being hidden), `TO THE SHIP / THE SIEGE GOES ON`, the green `STORM > MAKE A PLAN`. Top left `BREAK OFF`, bottom right the counter `WATCH 1, 14 S`; your men stand in a ring on the three roads.*

### 9.6. The quick storm (VB-2a)

Under QUICK STORM is written how many men the bosun will take and the odds: **GOOD** (9 in 10 or better), **EVEN** (about two thirds) or **BAD** (usually a defeat). Key **Q**.

- The bosun divides the men (1.6 times as many as the enemy seems to have), leads the larger part to the gate (or where it is weaker, if a spy saw the guard), takes a powder keg for the gate and axes for the rest, believes their captain's shout three times in four, offers terms before the stone house, and takes the men to the boats when the odds are bad.
- The fight takes 15–25 seconds. **STOP** (red, in the place of READY) gives the command to you; pressing a style does too. In your own fight the **BOSUN** button gives the command to him.
- A quick storm is a little worse than a good plan but does not punish: in hundreds of test fights it wins 91–100 %.

### 9.7. Spies, straw, revolt (VB-2f)

- **The spy** (SPY, 40 gold) stays **inside**: on the plan page you see their guard (`YOU SEE THEIR WATCH. YOUR SPY STAYS INSIDE`), and in a fight a plate tells which style their captain will pick: `YOUR MAN: "RUSH"`. He tells the truth about two times in three (67 %); if he has been wrong before, the plate says `WRONG 1X` or `WRONG 2X` (how many times). If he heard nothing: `YOUR MAN HEARD NOTHING`. If a **live captain** holds the walls, the spy hears only the first order of the round.
- **The counter-spy.** `WATCH FOR SPIES` (40 gold): a bought spy always lies.
- **Straw dummies** (`STRAW`). The owner puts dummies (35 % of the garrison, at least four) on the weakest visible road: the spy is fooled. In the fight the plate `STRAW! 4 "MEN" ON THE CENTRE WERE DUMMIES`. A village without a captain uses dummies about once in five days.
- **The informer** (tavern, the 5th rumour, 120 gold; 100 at night): dummies do not fool you, there is no alarm, both secret deeds stay, a revolt succeeds 20 % more often.
- **Revolt** (`REVOLT`, 100 gold): the fifth secret deed. It works if the village was taken by force or siege (spirit lower by 15). The message: `THE VILLAGERS RISE! … MEN HOLD THE SQUARE`. Chance 60 % at night, 35 % by day, hunger adds up to 30 %, an informer +20 %, a captain on the walls halves it. On success a fifth of the garrison holds the square, the village's spirit −6.

![](art/guide/v-spy-tried.png)

*Fig. 41. The spy has been sent: the button `SPY: TRIED`; above it the line `YOU SEE THEIR WATCH. YOUR SPY STAYS INSIDE`; the numbers over the posts are exact (`3`, `8`, `1`). The village Gonave south, day.*

![](art/guide/v-straw.png)

*Fig. 42. Round 2 at the village Jamaica north: at the top the red line `STRAW! 4 "MEN" ON THE CENTRE WERE DUMMIES`. On the right the town with the fortress. Left your party at the forest road, at the bottom the choice of style.*

### 9.8. Your village and its defence (VB-1d…f, LAN-4)

After a victory the window of your own village opens on the same field: the men run to their posts at once. Controls:

![](art/guide/phone-own-village.png)

*Fig. 43. Your own village (Jamaica north), phone. Top `YOUR VILLAGE` and `SHIP 60 MEN`; left the chest `CHEST 0 / 800 GOLD` and the income `+11.5 GOLD A MINUTE: MAIZE`, `+1 MAN EVERY 3 MINUTES`; right `ARMS: THE ELDER CHOOSES` (AUTO, PIKES, MUSKETS, WATER). Bottom: − and + for the garrison (`GARRISON 22`, a slider), six guard buttons (AUT, EVE, GATE, SIDE, LEFT, RIGHT) and SAIL.*

- **Garrison:** − and + (hold: faster; right button: 10 at a time), a slider; there is no APPLY button: the men go by themselves when your hand stops.
- **The guard** (where to put the men): EVEN 30/40/30, GATE 20/60/20, SIDES 40/20/40, LEFT 60/20/20, RIGHT 20/20/60; AUTO: the elder decides.
- **Gear:** PIKES (x1.2 against a rush), MUSKETS (x1.2 in your own volley), WATER (the enemy's fire and grenades count as axes). While you are away the **elder (AUTO)** decides: with a 60 % chance he notices where more men are going and puts the guard there, with a 50 % chance he notices fire or grenades.
- **The alarm.** If a village of your side is landed on, an **ALARM** card appears over the sea: you may rearrange the guard until the fight starts. The village is defended by **your ship**, not the nearest ally: the captain who took it is written into the village. He alone decides (alarm, guard, arms, the answer to terms); if he has left, sunk or changed flag, the nearest ally stands in for a while. The owner's ships come on the alarm and during a siege (the `TO THE SHIP` button turns red).
- **From the walls (LAN-4).** You are at the pier with your ship when an enemy comes: the button **TO THE WALLS: I COMMAND**. You divide the men yourself, choose the arms, and every round secretly choose a style (RUSH, VOLLEY, HOLD); the round runs when both have chosen. Silent for 10 seconds: the elder gives the order. The last house: accept terms or fight. **TO THE SHIP** returns you to the ship.
- **The enemy's terms** (20 seconds): **ACCEPT** (the village is lost, the men go to your nearest village, a quarter of the chest is yours) or **FIGHT ON** (one round of the house assault); silence = fight.
- With two attackers at once, whoever pressed START first fights; the second waits and sees whose turn it is. After the first wins you can attack his fresh garrison.
- After an enemy landing the owner has 12 seconds before the assault starts.

### 9.9. Guard villages and shore guns

A village under a flag has 2–3 light guns that fire at 220 m; a click on a gun fires at it or leads you to it. At narrow passages villages levy a **toll** from merchants (80 gold or fire).

![](art/guide/phone-plan.png)

*Fig. 44. The assault plan on a phone (the village Jamaica north). Left on the beach your parties (`6` and `14`), signs: forest `?`, cliffs, `~13` at the gate. Bottom: LEFT 6, MID 14 (`MID` instead of `CENTRE`, a shorter word), the forest button `~60% PASS`, right the cliffs `RIGHT: CLIFFS / NO WAY UP`. Plates `SHIP IS SILENT`, `BURN THE FIELD / SMOKE COVERS RIGHT`, the green START.*

---

## 10. Career: the free captain (CR-0…2)

The **CAREER** button on the title screen. You serve nobody. The old Solo has not changed.

**Start:** a sloop, half a crew, a little gold, one of three ports in the middle of the chart, the neutral Dutch flag; ports (and pirate havens) are open, there is no fight goal.

![](art/guide/career-window.png)

*Fig. 45. The CAREER window on the title screen: the rules (you serve nobody, all ports are open; take jobs in ports; an unseen attack is not a crime; a lost ship costs half your gold; the Career saves itself in this browser) and buttons NEW CAREER, LOAD FILE, BACK.*

![](art/guide/career-start.png)

*Fig. 46. The start of a Career: a scroll `YOUR CAREER BEGINS` (open a port with the (i) icon and take a job from its board; no enemies yet). Under the goals flag the gazette (1) and a grey **captain's star** (no points). Bottom left the note `REPAIRING`: the ship is being mended.*

**Saving:** automatic, every 4 seconds and when a phone hides the page; separate storage from Solo. Buttons of the CAREER window: **CONTINUE**, **NEW CAREER** (a second press erases), **SAVE TO FILE** / **LOAD FILE** (move to another device). In the pause **SAVE + QUIT**.

### 10.1. Who is the enemy and reputation (CR-0, CR-1)

Five sides: England, Spain, France, the Dutch, pirates. At first peace with everyone.

| What you did | Result |
|---|---|
| 1–2 hits on a ship | a warning CAREFUL, CAPTAIN |
| a 3rd hit, boarding or storming a village | the side becomes an enemy: ships, ports, villages (if there was a witness) |
| You answered someone who attacked first; hit a renegade or a job target | nothing |
| Moved to another ship, no ship of that side near (1500 m) | the name is clean |
| Died | the name is clean, half the gold, a new sloop |

![](art/guide-en/d-witness.png)

*Diagram 8. A nation learns of an attack only from witnesses.*

On the screen: **YOU WERE SEEN** (how many ships, how long) or **NOBODY WILL TELL**; golden **!** marks on witnesses (at most three). What you are called in ports: **FREE CAPTAIN** (no enemies), **RAIDER** (one nation), **PIRATE** (two or more), **PIRATE HUNTER** (only pirates), **OUTCAST** (pirates and a nation). The name is only a word and changes no rules. A prize belongs to whoever sails on it.

### 10.2. Experience and skills (CR-2, UI-10)

Deeds earn **fame**, fame raises your **level** (10 in all), each level gives **one point**. Nine points go to four skills of five steps each: you cannot take everything. A point cannot be taken back. Skills belong to the man and survive the loss of a ship.

![](art/guide/captain.png)

*Fig. 47. The captain window (key J or the star): left a portrait in a cabin by a window (the quill, uniform and moustache change with level and skills), right `FREE CAPTAIN, LEVEL 1`, `FAME 0 OF 50`, `0 POINTS TO SPEND` and four skills: COMBAT (−2 % reload, −4 % spread, +3 % boarding), NAVIGATION (+3 % speed, +2 % turning, better upwind), TRADE (−5 % shipyard and repair, +5 % prizes and jobs), SURGEON (10 % of lost men return after a fight). The `1 POINT` buttons are grey: no points.*

![](art/guide-en/d-captain.png)

*Diagram 9. Four skills and the level steps.*

The **star** beside the goals flag stands for the whole Career: **grey** (no points), **gold** (one point waits), **blinking** where the point can be spent. You can spend points **only in a trading port (the CAPTAIN tab of the port card) or in a village of your own side**; at sea the captain window only shows the skills. The surgeon works after 45 seconds of quiet and never brings back more than a full crew; the trade bonus is paid by the port treasury, but not more than it holds. Fame is also credited for what was done in an old career.

![](art/guide/port-board-career.png)

*Fig. 48. The BOARD at the port of Tortuga (Career): four jobs: hunt an outcast (brigantine Last Biscuit, 640 gold), a scout to Juventud north (910), a VIP to Leogane (190 gold, 10 minutes) and "run the blockade" at Santo Domingo (700 gold, 18 minutes, two warships by the port).*

---

## 11. LAN and friends over the internet

- **Host:** `cd client && npm run serve` (on Windows also the portable CaneSalt program from the zip). The others open the address in a browser and press LAN. The sea does not wait: **no pause and no speed-up**.
- **The lobby.** Enter a name and choose a flag (LAN-3): **each captain has his own flag**, different flags = enemies, equal flags = allies (two lines WITH YOU and AGAINST YOU). If you join a game already running: first the flag choice (THE GAME IS ON: CHOOSE YOUR FLAG), then SET SAIL. The choice is remembered; come back with the same flag and you continue on your ship; change it and you get a new sloop.

![](art/guide-en/d-sides.png)

*Diagram 10. The five LAN flags. Red: the renegade "one against all"; two renegades are enemies of each other too.*

- **Friends over the internet (MOB-5).** The host opens the game through a tunnel (instructions: `tailscale-funnel-ru.md`). A guest gets a link with an **invitation code**: six characters after `#`. Every player gets his own key; frequent requests are limited; world snapshots go to each player separately, far ships update twice a second. The admin page is closed to guests from the tunnel.
- **Sleep and return (MOB-5).** If a phone falls asleep or loses the connection for more than 5 seconds, the game shows `LINE LOST / CONNECTING...`, and on return `BACK ABOARD. HULL -18%` (how much hull was lost while away).
- **Signs to friends (MOB-5).** Key **N** (on a phone a cloud with `!`) opens short signs: `HIT HER`, `HELP`, `FOLLOW ME`; allies see them over your ship.
- You appear at a distance from each other (on a big chart from 2.5 km). Names: an ally is yellow, an enemy red.
- The loser gets a new sloop after 30 seconds, far from the winner.
- **Jobs and rumours:** several captains may take one job, the first is paid (on the board `(RACE: BEN)`); two may buy one rumour: the same target and map, the first wins. The host hides treasuries and the bots' styles.
- **Boarding and villages between humans:** both plan in secret, the wave runs when both are ready; whoever is silent for 30 seconds has the bosun fight for him. The village is defended by its captain from the walls (see 9.8).
- **Settings** (sound, zoom, minimap, letter size, favourite guard, boarding AUTO and others) are remembered in the browser.
- The **LAN** button is small at the bottom of the screen: logs, SEND MY LOG NOW, NEW SEA (twice). It hides under the boarding and village screens.
- A merchant at LAN speed waits for a lagging escort for up to 3 minutes.
- Career is Solo only.

---

## 12. Keys and touch controls

### Computer

| Key / mouse | Action |
|---|---|
| **A / D** (arrows) | rudder, cancels course and route |
| **W / S** | more / fewer sails (hold = throttle) |
| **5 6 7 8 9 0** | helmsman manoeuvres (ST-3): 80 M, 140 M, 250 M, STERN, RUN, STOP; needs a target on the card (section 3.4a) |
| **CTRL / ⌘ + click** | route to a point; **+ SHIFT** adds a point; on an enemy: chase |
| **Click on an enemy** | a shot (in arc) or a course to close in |
| **Double click** | a broadside at a point |
| **SHIFT + click** | a careful shot |
| **Right click** | a shot from one gun |
| **Q / E** | left / right side; **SPACE** bow (**SHIFT+SPACE** stern) |
| **TAB / SHIFT+TAB / B** | TAB: GOALS; **SHIFT+TAB**: MESSAGES; **B**: AIMED / SIDE |
| **1 / 2 / 3** | round shot / chain shot / grape |
| **G** | boarding, landing, digging, boats off a shoal |
| **C** | call friends; **N**: signs to friends (with allies) |
| **M** | chart (ORDERS inside) |
| **J** | wound: mend the next one first; in Career also opens the captain window |
| **R / F** | guns higher / lower (also **+ / −**) |
| **I** | ship card (shipyard upgrades) |
| **U** | port card |
| **K** | lamps |
| **T** | time x1 / x2 / x4 (next to an enemy x1) |
| **V**, wheel | spyglass, zoom |
| **CTRL + wheel** | letter size (SMALL / NORMAL / LARGE) |
| **P / Y / L / O / H** | economy window, ship speeds, save log, sound, help |
| **ESC** | clears the card, then the message; then the window, chart, pause |
| On fight screens | **1 2 3** styles, **Q W E** places of men, **Enter** READY, **4** AUTO; in a village **Q** QUICK STORM, **R V H** styles |

Cursor: a **crosshair** = a click will fire, a **wheel** = a click will set a course (while holding CTRL), an **arrow** = a window is open.

### Phone and tablet (MOB-1…5)

Hold the phone **sideways**; in portrait the game asks you to turn the screen. The interface switches between two modes by itself and back: into **fight** when an enemy is closer than 450 m, back at 600 m or after 8 seconds of quiet.

- **Sailing.** Left the movement circle (rudder and sails); bottom right a round action button: **PORT**, **LAND** or **BOARD** (changes with the place); by the quay the (i) icon of the port card; right the spyglass and clock. The minimap is always at the top.
- **Fight.** Left the movement circle and the **HELM** button (section 3.4a); right the **TURN fire joystick** (section 3.5); bottom the target card.
- **A touch steers nothing.** Only a long touch (0.6 s) sets a course. A chase only by the CHASE button on the target card. In a fight the camera keeps both ships in view (scale 0.67).
- **The menu.** A button with three bars (a red number: how much is unread) opens eight squares: **GOALS**, **LOG** (messages), **CAPTAIN** (grey in Solo), **SHIP**, **ORDERS**, **FRIENDS**, **LAMPS**, **SOUND**; at the bottom RESUME, `a:A` (letter size), MORE, END (in Career QUIT). Short message strips (`PRIZE SOLD +1240`) replace long scrolls.
- Two fingers zoom; a pinch in boarding zooms the ships up to x3.
- **A Home Screen icon:** you can add the game with the icon `Cane & Salt`; it then opens without the browser bar.

![](art/guide/title-phone.png)

*Fig. 49. The title screen on a phone (844×390): buttons CAREER, SOLO, LAN, ARENA, HOW in one row. Before a tap the line `TAP TO SET SAIL` stands in their place.*

![](art/guide/sides-phone.png)

*Fig. 50. Choosing a side on a phone: the same PIRATE, NAVY, RENEGADE, RANDOM and BACK in the corner.*

![](art/guide/phone-sea.png)

*Fig. 51. Sailing on a phone. Left the movement circle (arrows), top left compass and speed, `HEADWIND` in red; right the spyglass and clock, the menu with a red "2" (unread), the minimap. A red arrow at the top edge points at a far ship and its distance (`631 M`).*

![](art/guide/phone-menu.png)

*Fig. 52. The phone menu: eight squares GOALS, LOG (red "2"), CAPTAIN (grey), SHIP, ORDERS, FRIENDS, LAMPS, SOUND; at the bottom RESUME, `a:A`, MORE, END.*

![](art/guide/board-phone.png)

*Fig. 53. Boarding on a phone (844×390). Top: your men (`YOU 60`), `1/4` (the wave), right the range of the enemy's men `~27-63` and spirit bars. In the middle two ships and a white plate with the shout. Bottom: the BOARD square (places of men, the bosun), three styles RUSH, VOLLEY, HOLD and READY?. The button with three bars at the left over the row opens the fight menu.*

---

## 13. Look and interface

- **Style.** Top-down view, big pixels, the fonts Press Start 2P and Silkscreen. Fight screens (village, boarding) are drawn in whole scale steps and so stay crisp at any window size.
- **The top row of icons:** sound, chart, spyglass, lamps, ship card, clock. Under it on the left the flag and the gazette (in Career also the captain's star).
- **Bottom left:** a compass with wind, speed, **four sail marks**, hull, the helmsman's note (`AUTO`, `COURSE 147`, `HEADWIND - TACKING`), above it the HELM buttons. **Bottom centre:** guns (a circle for each), the row of wounds, ammunition slots, the build number. **Bottom right:** the minimap and the dial.
- **The chart (M):** islands, ports with flags, villages, prizes (green), finds, treasure circles, weather, legends, the route, job pins.
- **Windows** in one style (parchment with a golden cross): MESSAGES, GOALS, ORDERS, ship card, target, port, tavern, shipyard, captain. In the corner of the windows the letter-size icon (`aAA`), one for the whole game.
- **Season.** On Christmas days there is snow in the north, and garlands on ships and around the pause window.

---

## 14. What we ask you to test

1. **ST-3 manoeuvres:** the six HELM buttons (keys 5–9 and 0): is it clear what each does; what happens when you touch the rudder and the sails; RUN against an equal-speed ship; STERN and raking volleys; HELM on a phone.
2. **Letter size UI-11:** SMALL / NORMAL / LARGE on a computer, phone and iPad: do the words fit, is text cut off (especially the tavern and the sellers' list at NORMAL on 1280×720), how CTRL+wheel and two fingers work.
3. **Villages:** terrain (plates OPEN, BUSHES, FOREST, CLIFFS), the forest path and the `UNSEEN` chance, night and lights, ambush, field burning, ship gun and field gun, relief and blocking a road, siege (food, sortie, white flag), the spy and the `YOUR MAN` plate, dummies, the informer, revolt; is it clear **what to press and why**.
4. **Your own village:** guard, gear, AUTO, alarm, `TO THE WALLS`, income from holdings, a siege of your own village.
5. **Career (CR-0…2):** start, saving and loading a file, the captain's star (grey, gold, blinking), the CAPTAIN tab, points only in a port or a village of your side, witnesses (YOU WERE SEEN, ! marks), reputation names, skill effects, the shipyard.
6. **Boarding:** are the shout and style cards clear, the places of men and the bosun, ransom (RANSOM / GOLD: 50 / 75 / 100 %), AUTO, STRIKE and LEAVE; on a phone the buttons and finger zoom; sounds and animation.
7. **Wounds and raking fire:** the RAKE sign, cones, wounds (fire, leak, rudder, mast), mending order, key J.
8. **Special jobs (MIS-1):** run the blockade, take him alive, relieve a village; agent and scout; hunt; epics.
9. **The tavern:** tables, rumours, the informer, night prices, GIVE IT UP, exit to the port card.
10. **Orders to the helmsman:** CAREFUL, KEEP THE ROUTE, HUNTER; the NAV-1 navigator (does it steer round other ships), sailing without lamps.
11. **Phone (MOB-1…5):** the "sailing" and "fight" modes (no flicker at the 450 / 600 m border), the eight-square menu, the fire joystick (FULL, AIM, MANUAL), a long touch for course, the minimap, the Home Screen icon.
12. **LAN and internet:** flag choice, humans fighting each other, storming and defending villages, boarding between two humans, the invitation code, a phone's sleep and return (`LINE LOST`, `BACK ABOARD`), signs to friends.
13. **Shoal:** the boats button after 15 s.
14. **The old things:** finds, night, weather, treasure, legends, ports, money.

**How to report a finding.** State: device and browser, build number (for example `ST-3`), what you did, what you expected and what you saw. Attach the **fight log** (key **L**; in LAN the SEND MY LOG NOW button; it now holds fight reports, REPORTS OF THE FIGHTS) and, if you can, a screenshot.

---

## 15. Known limits

- Not everything has been tested on real phones, iPads and over Wi-Fi: especially button sizes, gestures, sounds and LAN on several devices. The pictures of this document were taken on a computer in windows of 1280×720 and 844×390 (phone, with touch), not on real devices.
- **Tavern:** at letter size NORMAL on a 1280×720 screen the list of rumour sellers runs below the edge of the window; at SMALL it is fully visible. Hiring a crew, the governor's job and reputation by nation are postponed; bots buy no rumours.
- **Boarding:** a live captain in LAN does not shout yet; a duel of humans runs in secret. Fire and sharks are on the screen only, the rules do not know them.
- **Manoeuvres (ST-3):** RUN does not escape a chaser of equal speed; manoeuvres are checked on the developer's side against only one enemy.
- **Wounds:** in a pair of ships rubbing sides there can be many collisions (the cause is being sought).
- **Career:** Solo only; no squadron or governor (CR-3, CR-4); witnesses cannot be shot in a boat by a separate choice; no suspicion as a state.
- **Shipyard:** others' upgrades are not visible in the spyglass; no special guns or ship name.
- **Villages:** nothing is sold in villages for gold; one siege per landing; no separate boat landings.
- **Phone:** the prediction of your own ship's motion (MOB-6) is not done yet; through the tunnel for friends over the internet there may be delay.
- A click course is straight and does not go round land (a chart route does). Jobs: no escort and no outlaw hunt among the Solo goals.
- Dutch trading posts in ports (E2-5) are not done: the Dutch purse is shared.
- Some windows (the "goal reached" table in LAN) lack `a:A` and scrolling.
- **Language:** the game interface is still English (files with RU and FR game translations are prepared separately and not yet connected to the game); this document exists in Russian, English and French.
- Pictures of finds, treasure and legends (section 6) have not been retaken yet.

---

## 16. Document history

| Date | Game version | Change |
|---|---|---|
| 18.12.2026 | LS-4 | the first version of the guide |
| 21.12.2026 | HC-3 | legends, job board, gazette, message windows, aimed fire, course by click |
| 22.12.2026 | HC-5 | QB-1: lamps, lightning, job pay; CHASE; the interface shield |
| 25.12.2026 | VB-2a | screenshots from the current build; Career and skills, shipyard, tavern, special jobs, new boarding, village battle and quick storm, wounds and raking fire, orders to the helmsman, flags in LAN, new title; email in the footer of every page |
| 27.12.2026 | ST-3 · UI-11 | **all** screenshots retaken in build ST-3 and checked against captions; new sections: helmsman manoeuvres (3.4a), letter size, fire joystick, phone (MOB-1…5), villages VB-2b…2f (terrain, night, fire, guns, relief, siege, spies, dummies, revolt), the informer in the tavern, the captain's star (UI-10), internet guests; pictures that could not be retaken were removed; English and French versions of the guide |

> **Rule for development:** after each step we update the matching section and add a line to the history. **About translations:** the diagrams (`art/d-*.png`) are built by `tools/guide_diagrams.py` from the `TEXT` dictionary by language (`ru`, `en`, `fr`); screenshots show only game text (still English). Files with translations of the game itself are in `docs/translations/`.

---

© 2026 AZap · lexdev101 [at] gmail.com
