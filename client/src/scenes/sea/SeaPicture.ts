import { worldSeconds, onTheSecond } from '../../sim/time';
import { PORTS } from '../../sim/port';
import { Fog } from '../Fog';
import { Christmas } from '../Christmas';
import { isChristmasNow, xmasShipIds } from '../../view/season';
import { Lighthouses } from '../Lighthouses';
import { economyReport } from '../../view/economyReport';
import type { ShipLabel } from '../ShipBars';
import { characterOf } from '../../sim/character';
import { isWanted, shipLabel, battleName } from '../../view/wanted';
import { fightShift } from '../../view/fightCamera';
import { arenaSaleAlpha, saleAlpha, appearAt, saleDone } from '../../view/saleFade';
import { sideOfCaptain } from '../../sim/captains';
import { contractOf } from '../../sim/contracts';
import { taskPins } from '../../view/jobPins';
import type { TaskPin } from '../../view/jobPins';
import { CHARACTER_LEVEL } from '../../view/targetInfo';
import { caravanMarkOf } from '../../sim/convoy';
import { neutralTo } from '../../sim/career';
import { witnessPins } from '../../view/careerView';
import { goalsIconPc, PAPER_W_PC } from '../../view/messageLog';
import { routeOf } from '../../sim/autopilot';
import { nationFor } from '../../view/flags';
import type { FlagKey, Nation } from '../../view/flags';
import Phaser from 'phaser';
import viewJson from '../../data/view.json';
import { SHIP_CLASSES, ISLANDS } from '../../sim/data';
import { NO_VILLAGES } from '../VillageMarks';
import { spectatorVillages, chartVillages } from '../../view/villageUi';
import { VILLAGE_SITES } from '../../sim/villages';
import { signShip, SIGN_WORDS } from '../../net/signs';
import { discover, updateSightings, forget } from '../../view/chart';
import { observerSeesAll, knownShips, flagSeen } from '../../view/knownShips';
import { makeFog } from '../../sim/fog';
import { wreckAlpha, wreckGone } from '../../view/wreck';
import { hudLayout } from '../../view/hudLayout';
import { leadOffset, smoothToward } from '../../view/combatCamera';
import { Cannonballs } from '../Cannonballs';
import { EdgeMarkers } from '../EdgeMarkers';
import type { Contact } from '../EdgeMarkers';
import { LandingMarkers } from '../LandingMarkers';
import { Auction } from '../Auction';
import { LifeboatView } from '../LifeboatView';
import { FindsView } from '../FindsView';
import { TreasureView } from '../TreasureView';
import { NightView } from '../NightView';
import { WeatherView } from '../WeatherView';
import { enterMessage } from '../../view/weather';
import { legendMarks } from '../../view/legendUi';
import { LegendView } from '../LegendView';
import { MythView } from '../MythView';
import { HydraView } from '../HydraView';
import { songAt } from '../../sim/sirens';
import { NeonFx } from '../NeonFx';
import { InfoCard } from '../InfoCard';
import { toastMs } from '../../view/toasts';
import { cellAt, spoutNear } from '../../sim/weather';
import { knownFinds, relativeWords } from '../../view/finds';
import { treasureMarks } from '../../view/treasureUi';
import { RangeRings } from '../RangeRings';
import { showFlag, showShip, showSails } from '../ShipArt';
import { sailTint } from '../../view/sailColour';
import { turnAngle, worldToScreen } from '../../view/worldTurn';
import { portPoor } from '../../view/portCard';
import { errandPins } from '../../view/aboard';
import { mateLabel, matePins } from '../../view/squadView';
import { rumoursOf } from '../../sim/tavern';
import type { Frame, OwnFrame } from './frame';
import { prizeWindowOf } from '../../sim/captains';
import type { SeaScene } from '../SeaScene';

/** The jobs told in a card of their own: MIS-1 and CR-3b. */
const VILLAGE_PIERS = VILLAGE_SITES.map((s) => ({ x: s.pierX, y: s.pierY, rootX: s.rootX ?? s.pierX, rootY: s.rootY ?? s.pierY }));

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'xmas' | 'rings' | 'markers2' | 'neon' | 'auction' | 'cannonballs' | 'lifeboats' | 'tellTime' | 'mythView' | 'hydraView' | 'legendCard' |
  'legendStory' | 'jobCard' | 'mysticCard' | 'panel' | 'cameras' | 'shownZoom' | 'sim' | 'focusIndex' | 'turn' | 'arena' | 'arenaMode' | 'myId' |
  'shipImages' | 'sales' | 'hitFlash' | 'sailImages' | 'flagImages' | 'arenaSeed' | 'islands' | 'xmasShips' | 'ship' | 'spyglassLeft' | 'captainsRead' | 'lan' |
  'shipBars' | 'portTowns' | 'economyWindow' | 'time' | 'houses' | 'arenaLog' | 'session' | 'portMarks' | 'villageMarks' | 'pendingToast' |
  'choiceNote' | 'boardToast' | 'minimap' | 'cameraCentre' | 'scale' | 'ordersWindow' | 'sounds' | 'touch' | 'framed' | 'fightView' | 'zoomGoal' |
  'water' | 'chartState' | 'knownIds' | 'chart' | 'pinsNow' | 'started' | 'goals' | 'plates' | 'toScreen' | 'thumbs' | 'endCardsShown' | 'taskPins' |
  'signsNow' | 'messageLog'
> & Phaser.Scene;

/** AU2-9: the picture of the sea: ships, bars, land, weather, legends, boats, the camera, and what the chart learns from it. It only reads the world. */
export class SeaPicture {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  private finds!: FindsView; // LS-1: finds at sea
  private treasureView!: TreasureView; // LS-4: the X, the dig, the wreck, the cove
  private night!: NightView; // LS-2: the night on the screen
  private weatherView!: WeatherView; // LS-3
  private legendView!: LegendView; // LS-5
  private songAgainAt = 0;
  private lastWeather: string | null = null; // LS-3: the cell your ship was in last frame
  private spoutsTold = new Set<number>(); // LS-3: waterspouts you were warned of
  private markers!: EdgeMarkers;
  private lighthouses!: Lighthouses;
  private portNotesOn = false; // 3t: are the counters shown under the port names
  private weatherFailed = false; // HC-5
  private fog!: Fog;
  private xmasKey = '';
  private cameraLead = { x: 0, y: 0 }; // the smoothed look-ahead of the camera (M3 step 8)
  private saleHidden: boolean[] = []; // M4d-9: this frame the ship is hidden by its sale show (no flag)
  private wreckAge: number[] = []; // seconds each sunk ship has been a wreck (0 = afloat)

  /** The pictures over the sea: fog, rings, shots, boats, finds, night, weather, legends, the cards in the middle. */
  createSeaViews(): void {
    this.lighthouses = new Lighthouses(this.sea);
    this.fog = new Fog(this.sea);
    this.sea.xmas = new Christmas(this.sea);
    this.sea.rings = new RangeRings(this.sea);
    this.sea.markers2 = new LandingMarkers(this.sea);
    this.sea.neon = new NeonFx(this.sea);
    this.sea.auction = new Auction(this.sea);
    this.sea.cannonballs = new Cannonballs(this.sea);
    this.sea.lifeboats = new LifeboatView(this.sea); // after Cannonballs: it makes the boat picture
    this.finds = new FindsView(this.sea); // LS-1 (D110)
    this.treasureView = new TreasureView(this.sea); // LS-4 (D110)
    this.night = new NightView(this.sea, () => this.sea.tellTime()); // LS-2; LS-3b: a tap on the sky dial tells the time
    this.weatherView = new WeatherView(this.sea); // LS-3
    this.legendView = new LegendView(this.sea); // LS-5
    this.sea.mythView = new MythView(this.sea); // FUN-2
    this.sea.hydraView = new HydraView(this.sea); // HYD-1
    this.sea.legendCard = new InfoCard(this.sea, 150);
    this.sea.legendStory = new InfoCard(this.sea, 170);
    this.sea.jobCard = new InfoCard(this.sea, 155);
    this.sea.mysticCard = new InfoCard(this.sea, 152);
    this.markers = new EdgeMarkers(this.sea);
  }

  /** What this frame draws: the scale, the places of the ships between two steps, what the viewer knows of them. */
  lookAtSea(seconds: number, alpha: number): Frame {
    const v = this.sea.panel.values;
    const cam = this.sea.cameras.main;
    // Screen pixels per game metre = base scale x zoom (plan section 4.0).
    const s = v.pixelsPerMetre * this.sea.shownZoom;
    const halfW = cam.width / 2 / s; // half the view, in metres
    const halfH = cam.height / 2 / s;
    // 3. Draw every ship between the last two steps, so the motion looks smooth.
    const poses = this.sea.sim.world.ships.map((_ship, i) => this.sea.sim.pose(i, alpha));
    // M4f-1: the view turns so that your ship's bow points north-east (Solo, your ship only; the arena keeps the sea still).
    const focusPose = poses[this.sea.focusIndex];
    this.sea.turn = focusPose && !this.sea.arena && !this.sea.arenaMode.freeView && this.sea.panel.values.worldTurns ? turnAngle(true, focusPose.headingRad) : 0;
    // M4b step 3: the screen shows only what the viewer's ship knows. The arena observer sees everything, or
    // (step 4, B / EYES) only what the watched bot sees, with the same rules as a battle.
    const seeAll = observerSeesAll(this.sea.arena, v.botEyes);
    const known = knownShips(this.sea.sim.world, this.sea.sim.world.ships[this.sea.focusIndex]?.id ?? this.sea.myId, seeAll);
    const blackSails = new Set(this.sea.sim.world.bots.filter((b) => b.renegade).map((b) => b.shipId));
    const renegades = new Set([...blackSails, ...(this.sea.sim.world.captains ?? []).filter((c) => sideOfCaptain(this.sea.sim.world, c.shipId) === 'renegade').map((c) => c.shipId)]); // LAN-3: a captain who sails alone too
    return { v, seconds, alpha, s, halfW, halfH, poses, known, seeAll, renegades, blackSails };
  }

  /** Every ship: her place, a wreck that fades, a sale, a white flash of a hit, the colour of the sails. */
  drawShips(f: Frame): void {
    const { v, seconds, s, poses, known, blackSails } = f;
    this.sea.sim.world.ships.forEach((ship, i) => {
      const pose = poses[i];
      const image = this.sea.shipImages[i];
      if (!pose || !image) return;
      const owner = i === this.sea.focusIndex ? 'player' : 'enemy';
      showShip(image, ship.shipClass, owner, v.shipArt, v.detailAtZoom, pose.x, pose.y, pose.headingRad, s, this.sea.turn);
      // A sunk ship fades into the sea, stays a faint wreck for a while, then the picture goes (view/wreck.ts);
      // a placed one is solid again.
      this.wreckAge[i] = ship.sunk ? (this.wreckAge[i] ?? 0) + seconds : 0;
      const age = this.wreckAge[i] ?? 0;
      // M4d-9 (auction 2): a sold prize melts away and (Solo) comes back under its new flag.
      const sale = this.sea.sales.get(ship.id);
      const saleK = !sale ? 1 : this.sea.arena ? arenaSaleAlpha(sale.t, Math.hypot(ship.x - sale.x, ship.y - sale.y), viewJson.sale, viewJson.sale.arenaAwayM, viewJson.sale.arenaMaxHiddenSeconds) : saleAlpha(sale.t, viewJson.sale);
      this.saleHidden[i] = saleK < 0.5;
      image.setAlpha((ship.sunk ? wreckAlpha(age, viewJson.wreck) : 1) * saleK).setVisible(!(ship.sunk && wreckGone(age, viewJson.wreck)) && (known[i]?.shown ?? true));
      // A hit ship flashes white for a moment (fill tint), then shows its colours again.
      const flash = (this.sea.hitFlash[i] ?? 0) - seconds;
      this.sea.hitFlash[i] = flash;
      if (flash > 0) image.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      else image.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      // D78: sail colour. Black only for a renegade; a hidden pirate keeps its ordinary sails.
      const sails = this.sea.sailImages[i];
      if (sails) {
        const trader = SHIP_CLASSES[ship.shipClass]?.trader === true;
        showSails(sails, image, ship.shipClass, v.shipArt, v.detailAtZoom, s, sailTint(this.sea.arenaSeed, ship.id, trader, blackSails.has(ship.id)), flash > 0);
        sails.setAlpha(saleK);
      }
      const flag = this.sea.flagImages[i];
      if (flag) showFlag(flag, image, ship.shipClass, v.shipArt, v.detailAtZoom, s, this.flagOn(f, i)); // FLAG-1: the flag you can make out, true or false; none: too far to tell
    });
  }

  /** 3l: the Christmas skin; 10% of the ships (at least one) carry snow and a wreath beside the flag. */
  dressForChristmas(f: Frame): void {
    const { v } = f;
    const ships = this.sea.sim.world.ships;
    this.sea.xmas.enabled = v.christmas && isChristmasNow();
    this.sea.islands.setWinter(this.sea.xmas.enabled);
    const idKey = ships.map((sh) => sh.id).join(',');
    if (idKey !== this.xmasKey) {
      this.xmasKey = idKey;
      this.sea.xmasShips = xmasShipIds(this.sea.arenaSeed, ships.map((sh) => sh.id));
    }
    this.sea.xmas.ships(this.sea.shipImages, this.sea.sailImages, (i) => this.inXmasDress(f, i));
  }

  private inXmasDress(f: Frame, i: number): boolean {
    const ship = this.sea.sim.world.ships[i];
    return this.sea.xmas.enabled && !!ship && !ship.sunk && this.sea.xmasShips.has(ship.id) && (f.known[i]?.shown ?? false);
  }

  /**
   * The flag of ship `i` as far as it can be seen: from level 3 (400 m, fog shrinks it). M4b 5b-2 (D82): the flag the watcher believes (his contact:
   * a false flag beyond 300 m, black once seen black); SEE ALL: the real one. M4-1: a struck ship shows the white flag.
   */
  flagOn(f: Frame, i: number): FlagKey | null {
    const { world } = this.sea.sim;
    const ship = world.ships[i];
    if (!ship || !f.known[i]?.shown || this.saleHidden[i]) return null;
    if (!f.seeAll && (f.known[i]?.level ?? 0) < 3) return null;
    if (ship.struck) return 'struck';
    const watcherId = world.ships[this.sea.focusIndex]?.id ?? this.sea.myId;
    const nation = (flagSeen(world, watcherId, ship, f.seeAll) as Nation | undefined) ?? nationFor(this.sea.arenaSeed, ship.id);
    return nation === 'pirates' && f.renegades.has(ship.id) && !ship.prizeOf ? 'renegade' : nation; // UI 4: a true renegade carries his own flag (LAN-3: the red one)
  }

  /** The bars, flags and names over the ships. After the camera has moved: they stand in screen places. */
  private drawBars(f: Frame): void {
    const cam = this.sea.cameras.main;
    const { v, s, poses, known } = f;
    // Hull bars over the ships; in a duel your own ship has its panel, in the arena every ship gets one.
    const ships = this.sea.sim.world.ships;
    // A battle against bots: "WANTED: ..." in red over an offender of a port's peace, you included (M3 step 6c).
    // (The arena draws its own names, with the same WANTED rule, in ArenaHud.)
    const label = (i: number): ShipLabel => {
      const sh = ships[i];
      if (!this.sea.arena && sh && !sh.sunk && known[i]?.shown && i !== this.sea.focusIndex) {
        // ST-1: through the spyglass: how her captain fights.
        const meNow = this.sea.ship(this.sea.myId);
        const character = this.sea.spyglassLeft > 0 && sh.team !== meNow?.team && (known[i]?.level ?? 0) >= CHARACTER_LEVEL ? characterOf(this.sea.sim.world, sh) : undefined;
        if (character) {
          this.sea.captainsRead.add(sh.id);
          return { text: character.toUpperCase(), colour: '#9fe8ff' };
        }
      }
      const mate = sh && known[i]?.shown ? mateLabel(this.sea.sim.world, sh) : null; // CR-4a: her name in green
      if (mate) return mate;
      const person = sh && this.sea.lan.lanClient ? this.sea.lan.captainNames().get(sh.id) : undefined; // MP 3b: the name of a human captain
      const name = !this.sea.arena && sh && known[i]?.shown && (known[i]?.level ?? 0) >= 3 && isWanted(sh) ? shipLabel(sh, person ?? battleName(sh, this.sea.myId), '#ffffff') : null;
      // MP 3b: a person's name in yellow over his ship (from the silhouette level on, for as long as the ship is drawn); not over your own ship.
      if (!name && person && sh && !sh.sunk && i !== this.sea.focusIndex && known[i]?.shown) return { text: person, colour: sh.team === this.sea.ship(this.sea.myId)?.team ? '#ffd24a' : '#ff8a7a' }; // LAN-3: an enemy captain in red
      // M4-6 (your note 3 Dec): the speed of every ship in view beside its name; off by default (Y).
      if (!v.shipSpeeds || this.sea.arena || !sh || sh.sunk || i === this.sea.focusIndex || !known[i]?.shown || (known[i]?.detail ?? 0) === 0) return name;
      const speed = `${sh.speed.toFixed(1)} m/s`;
      return name ? { text: `${name.text}  ${speed}`, colour: name.colour } : { text: speed, colour: '#cfe6f7' };
    };
    // The arena (D47): sails and crew bars and a flag over every ship. A battle (M3 step 7d, D41, since M4b step 5a by the sight lists):
    // the rough hull bar to hullGlimpseM (450 m), sails and crew at level 4 (200 m); fog shrinks them; farther than that you cannot tell.
    const detail = (i: number): 0 | 1 | 2 => (known[i]?.shown ? known[i]!.detail : 0);
    const centre = { x: (cam.scrollX + cam.width / 2) / s, y: (cam.scrollY + cam.height / 2) / s };
    const onScreen = poses.map((p) => {
      if (!p) return undefined;
      const q = worldToScreen(p, centre, s, this.sea.turn, cam.width, cam.height);
      return { x: q.x / s, y: q.y / s, headingRad: p.headingRad + this.sea.turn };
    });
    this.sea.shipBars.update(ships, onScreen, s, v.shipBars, (i) => !this.sea.arena && i === this.sea.focusIndex, label, (i) => this.flagOn(f, i), detail, (i) => known[i]?.dot ?? false, (i) => this.inXmasDress(f, i), (i) => (ships[i] ? caravanMarkOf(this.sea.sim.world, ships[i]!.id) : null));
  }

  /** Islands, towns, lighthouses, port rings, villages, fog banks. */
  drawLand(f: Frame): void {
    const cam = this.sea.cameras.main;
    const { v, s } = f;
    this.sea.islands.update(s, cam, this.sea.turn !== 0);
    this.sea.portTowns.update(s, worldSeconds(this.sea.sim.world), v.shipArt, v.detailAtZoom, this.sea.turn);
    this.lighthouses.update(s, worldSeconds(this.sea.sim.world), this.sea.sim.world);
    if (v.economyWindow) {
      v.economyWindow = false; // E1-4: the gears item is a button: it shows the window for 30 s
      this.sea.economyWindow.show(this.sea.time.now);
    }
    this.sea.economyWindow.update(this.sea.time.now, this.sea.sim.world.tick, () => {
      const t = Math.floor(worldSeconds(this.sea.sim.world));
      return economyReport(this.sea.sim.world, PORTS, `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`);
    });
    const portNotes = v.portStats;
    this.sea.houses.updatePortCard();
    if (onTheSecond(this.sea.sim.world)) this.sea.portTowns.setPoor(new Set(PORTS.filter((_p, k) => portPoor(this.sea.sim.world, k) === true).map((p) => p.name)));
    if (onTheSecond(this.sea.sim.world) || this.portNotesOn !== portNotes) {
      this.portNotesOn = portNotes;
      const stats = (this.sea.arena ? this.sea.arenaLog : this.sea.session.battleLog).portStats;
      this.sea.portTowns.setNotes(portNotes ? new Map(PORTS.map((p, k) => [p.name, stats.label(k, this.sea.sim.world.economy?.ports[k])])) : null);
    }
    const watched = this.sea.sim.world.ships[this.sea.focusIndex];
    this.sea.portMarks.update(s, this.sea.time.now / 1000, watched?.offender && !watched.sunk ? watched.offender.port : -1);
    this.sea.villageMarks.update(s, this.sea.time.now / 1000, this.sea.arena ? spectatorVillages(this.sea.sim.world) : !this.sea.sim.world.villages ? NO_VILLAGES : chartVillages(this.sea.sim.world, this.sea.ship(this.sea.myId)), VILLAGE_PIERS, this.sea.turn);
    // M4b step 5a: fog is in the rules now (world.fog); the panel's "fog" switch adds or takes away the banks.
    if (!v.fog && this.sea.sim.world.fog) delete this.sea.sim.world.fog;
    if (v.fog && !this.sea.sim.world.fog) this.sea.sim.world.fog = makeFog(this.sea.arenaSeed + this.sea.sim.world.tick);
    this.fog.update(this.sea.sim.world.fog, this.sea.sim.world.wind, s, v.fog);
    if (this.sea.pendingToast && !this.sea.choiceNote && prizeWindowOf(this.sea.sim.world, this.sea.myId) === undefined) {
      this.sea.boardToast = { toast: this.sea.pendingToast, until: this.sea.time.now + toastMs(10000) };
      this.sea.pendingToast = null;
    }
  }

  /** Boats, finds, weather, legends, night: everything at sea that is not a ship. */
  drawLife(f: OwnFrame): void {
    const { seconds, s, known, seeAll } = f;
    this.sea.auction.update(this.sea.sim.world, s, seconds);
    this.stepSales(seconds);
    this.sea.lifeboats.update(this.sea.sim.world, s, seconds);
    this.finds.update(this.sea.sim.world, knownFinds(this.sea.sim.world, this.sea.sim.world.ships[this.sea.focusIndex]?.id ?? this.sea.myId, seeAll), s, seconds); // LS-1
    this.treasureView.update(this.sea.sim.world, this.sea.sim.world.ships[this.sea.focusIndex]?.id ?? this.sea.myId, seeAll, s, seconds); // LS-4
    {
      // LS-2: the night: the veil, the lanterns of the ships you see, the town windows, the lighthouses, the sun / moon icon
      const mb = this.sea.minimap.bounds();
      const centre = this.sea.cameraCentre ?? { x: 0, y: 0 };
      try {
        this.weatherView.update(this.sea.sim.world, s, seconds, { x: centre.x, y: centre.y, half: Math.max(this.sea.scale.width, this.sea.scale.height) / s / 2 + 120 }); // LS-3
      } catch (e) {
        if (!this.weatherFailed) this.sea.session.battleLog.add(worldSeconds(this.sea.sim.world), `WEATHER VIEW ERROR: ${String(e).slice(0, 200)}`); // HC-5: a broken picture of the weather must not stop the frame (the camera, the keys)
        this.weatherFailed = true;
      }
      this.noteWeather();
      this.sea.legendCard.update(this.sea.ordersWindow.isOpen() && !this.sea.lan.lanOn() ? 0 : seconds);
      this.sea.legendStory.update(this.sea.ordersWindow.isOpen() && !this.sea.lan.lanOn() ? 0 : seconds);
      this.sea.jobCard.update(this.sea.ordersWindow.isOpen() && !this.sea.lan.lanOn() ? 0 : seconds);
      this.sea.mysticCard.update(this.sea.ordersWindow.isOpen() && !this.sea.lan.lanOn() ? 0 : seconds);
      this.legendView.update(this.sea.sim.world, s, seconds, { x: centre.x, y: centre.y, half: Math.max(this.sea.scale.width, this.sea.scale.height) / s / 2 + 120 }, this.sea.ship(this.sea.myId), seeAll, this.sea.turn); // LS-5 / LS-7
      this.sea.hydraView.update(this.sea.sim.world, s, seconds, { x: centre.x, y: centre.y, half: Math.max(this.sea.scale.width, this.sea.scale.height) / s / 2 + 120 }, this.sea.turn); // HYD-1
      this.sea.mythView.update(this.sea.sim.world, s, seconds, { x: centre.x, y: centre.y, half: Math.max(this.sea.scale.width, this.sea.scale.height) / s / 2 + 120 }, this.sea.arena ? undefined : this.sea.ship(this.sea.myId), (i) => seeAll || !!known[i]?.shown || this.sea.sim.world.ships[i]?.id === this.sea.myId, this.sea.turn); // FUN-2
      const listener = this.sea.arena ? undefined : this.sea.ship(this.sea.myId);
      if (listener && !listener.sunk && this.sea.time.now >= this.songAgainAt && songAt(this.sea.sim.world, listener)) {
        this.songAgainAt = this.sea.time.now + 7200; // the song goes on as long as you are in it
        this.sea.sounds.play('siren-song', centre.x, centre.y, centre, 400, 0.8, 0);
      }
      this.night.update(this.sea.sim.world, this.sea.sim.world.ships, (i) => seeAll || !!known[i]?.shown || !!known[i]?.dot || this.sea.sim.world.ships[i]?.id === this.sea.myId, this.sea.arena ? undefined : this.sea.ship(this.sea.myId), s, seconds, { w: this.sea.scale.width, h: this.sea.scale.height }, { x: centre.x, y: centre.y, half: Math.max(this.sea.scale.width, this.sea.scale.height) / s / 2 + 120 }, this.sea.touch !== null && !this.sea.arena ? null : mb ? { x: mb.x - 34, y: mb.y + 2 } : { x: this.sea.scale.width - 220, y: 6 });
    }
  }

  /** The camera, the bars over the ships, the water under them. */
  moveCamera(f: OwnFrame): void {
    const cam = this.sea.cameras.main;
    const { v, seconds, s, halfW, halfH, me, myShip } = f;
    // M3 step 8 (replaces the camera circle of D43): your ship (or the watched bot) stays in the
    // middle of the screen; under way the view looks ahead along its heading, at most one hull length at full
    // speed (view/combatCamera.ts leadOffset). The lead is smoothed, the ship itself is never left behind.
    // The spyglass (or the panel's "look ahead" off) puts the ship exactly in the middle.
    const spyglassOn = this.sea.spyglassLeft > 0;
    const myClass = SHIP_CLASSES[myShip.shipClass];
    const framed = this.sea.framed === null || spyglassOn || !this.sea.fightView() ? undefined : this.sea.ship(this.sea.framed);
    const goalLead = framed
      ? fightShift(myShip, framed, v.pixelsPerMetre * this.sea.zoomGoal, cam.width, cam.height, this.sea.turn, viewJson.fightCamera) // MOB-2: you and the enemy between the buttons
      : v.combatCamera && !spyglassOn && myClass
        ? leadOffset(me.headingRad, myShip.speed, myClass.maxSpeed, myClass.length * viewJson.cameraLeadHulls, halfW, halfH, viewJson.cameraCircleMaxShare)
        : { x: 0, y: 0 };
    this.cameraLead = smoothToward(this.cameraLead, goalLead, seconds, viewJson.combatCameraSmoothing * 3);
    if (this.sea.arenaMode.freeView) {
      // The arena's free view: W A S D / arrows move it too.
      this.sea.cameraCentre = this.sea.arenaMode.freeView;
    } else {
      this.sea.cameraCentre = { x: me.x + this.cameraLead.x, y: me.y + this.cameraLead.y };
    }
    cam.centerOn(this.sea.cameraCentre.x * s, this.sea.cameraCentre.y * s);
    cam.setRotation(this.sea.turn);
    this.drawBars(f);

    // The water slides under the camera. Whole zoom steps keep the water pixels even.
    const z = this.sea.shownZoom;
    this.sea.water.setTileScale(z);
    this.sea.water.setPosition(cam.width / 2, cam.height / 2);
    this.sea.water.tilePositionX = (cam.scrollX + cam.width / 2 - this.sea.water.width / 2) / z;
    this.sea.water.tilePositionY = (cam.scrollY + cam.height / 2 - this.sea.water.height / 2) / z;
  }

  /** What the chart and the minimap know: islands, ships, finds, treasure, legends, weather, pins, villages. */
  fillChart(f: OwnFrame): void {
    const { v, halfW, halfH, known, seeAll, me, myShip } = f;
    const centre = this.sea.cameraCentre ?? me;
    // The chart learns what is on the screen now: islands, and where the other ships are.
    const seaView = {
      minX: centre.x - halfW,
      maxX: centre.x + halfW,
      minY: centre.y - halfH,
      maxY: centre.y + halfH,
    };
    discover(this.sea.chartState, ISLANDS, seaView);
    // A wreck that has melted away is off the chart too.
    const gone = this.sea.sim.world.ships.filter((sh, i) => sh.sunk && wreckGone(this.wreckAge[i] ?? 0, viewJson.wreck)).map((sh) => sh.id);
    const knownById = new Map(this.sea.sim.world.ships.map((sh, i) => [sh.id, !!(known[i]?.shown || known[i]?.dot)]));
    this.sea.knownIds = knownById;
    updateSightings(
      this.sea.chartState,
      this.sea.sim.world.ships.filter((sh, i) => i !== this.sea.focusIndex && !gone.includes(sh.id)),
      seaView,
      // M4b step 3: in a battle a ship is "in sight" when the viewer's ship has it in view (also off the screen), not when it is on the screen.
      seeAll ? undefined : (sh) => knownById.get(sh.id) ?? false,
      myShip.team,
      (sh) => {
        const k = this.flagOn(f, this.sea.sim.world.ships.indexOf(sh)); // M4c-2: the flag as far as it can be seen (a struck ship's white flag is not a nation)
        return k && k !== 'struck' ? k : undefined;
      },
    );
    forget(this.sea.chartState, gone);
    this.sea.chart.setFinds(knownFinds(this.sea.sim.world, this.sea.arena ? (this.sea.sim.world.ships[this.sea.focusIndex]?.id ?? -1) : this.sea.myId, this.sea.arena && observerSeesAll(this.sea.arena, v.botEyes))); // LS-1
    // LS-3b: the watcher of the arena sees every weather cell and waterspout on the chart; a captain does not (his eyes are the weather's first sign)
    this.sea.chart.setTreasure(treasureMarks(this.sea.sim.world, this.sea.arena ? (this.sea.sim.world.ships[this.sea.focusIndex]?.id ?? -1) : this.sea.myId, this.sea.arena && observerSeesAll(this.sea.arena, v.botEyes))); // LS-4
    this.sea.chart.setLegends(legendMarks(this.sea.sim.world, this.sea.ship(this.sea.myId), this.sea.arena && observerSeesAll(this.sea.arena, v.botEyes))); // LS-5b
    this.sea.chart.setWeather(this.sea.arena ? (this.sea.sim.world.weather?.cells ?? []) : [], this.sea.arena ? (this.sea.sim.world.weather?.spouts ?? []) : []);
    this.sea.pinsNow = this.sea.arena || !this.sea.started ? [] : taskPins({ world: this.sea.sim.world, goal: this.sea.goals.shownGoal(), job: contractOf(this.sea.sim.world, this.sea.myId), rumours: rumoursOf(this.sea.sim.world, this.sea.myId), ports: PORTS, sightings: this.sea.chartState.sightings, me: myShip, ward: this.sea.plates.wardShip() }).concat(witnessPins(this.sea.sim.world, this.sea.chartState.sightings), errandPins(this.sea.sim.world, this.sea.myId), matePins(this.sea.sim.world, myShip)); // JOB-1; CR-1: the witnesses; CR-4a: a companion who is far
    this.sea.pinsNow = this.sea.pinsNow.concat(this.signPins()); // MOB-5
    this.sea.chart.setPins(this.sea.pinsNow);
    this.sea.minimap.setPins(this.sea.pinsNow);
    this.sea.chart.setVillages(this.sea.arena ? spectatorVillages(this.sea.sim.world) : chartVillages(this.sea.sim.world, myShip)); // VIL-2
    this.sea.chart.update(this.sea.chartState, myShip, this.sea.sim.world.wind, this.sea.arena ? [] : (routeOf(this.sea.sim.world, this.sea.myId)?.points ?? []), !this.sea.arena, this.sea.arena ? [] : (routeOf(this.sea.sim.world, this.sea.myId)?.legs ?? []), this.sea.arena ? [] : (routeOf(this.sea.sim.world, this.sea.myId)?.later ?? []));
  }

  /** The markers at the edge of the screen and the pins of your tasks. */
  drawEdges(f: OwnFrame): void {
    const cam = this.sea.cameras.main;
    const { s, poses, known, seeAll, me, myShip } = f;
    // Edge markers for ships within sighting range that are off the screen.
    const contacts: Contact[] = [];
    // (M4b step 3: in a battle, the ships in view of your ship, at whatever distance it can see them.)
    const enemies = poses.filter((_p, i) => i !== this.sea.focusIndex && !this.sea.sim.world.ships[i]?.sunk && (seeAll || known[i]?.shown || known[i]?.dot));
    for (const p of enemies) {
      const distance = Math.hypot(p.x - me.x, p.y - me.y);
      if (seeAll && distance > viewJson.sightingRange) continue;
      const at = this.sea.toScreen(p.x, p.y, s);
      const sh = this.sea.sim.world.ships[poses.indexOf(p)];
      contacts.push({ screenX: at.x, screenY: at.y, distance, ...(this.sea.sim.world.career && sh && neutralTo(this.sea.sim.world, myShip, sh) ? { calm: true } : {}) });
    }
    const hudRects = hudLayout(cam.width, cam.height, this.sea.touch !== null);
    const buttonRects = this.sea.touch ? this.sea.thumbs.touchRects(cam.width, cam.height) : [];
    this.markers.update(contacts, cam.width, cam.height, [hudRects.ship, hudRects.target, hudRects.guns, { ...hudRects.minimap, x: hudRects.minimap.x - 40, w: hudRects.minimap.w + 40 }, hudRects.sound, ...(this.sea.touch ? [] : [{ ...goalsIconPc(), w: PAPER_W_PC, h: 42 }]), ...buttonRects]);

    if (this.sea.chart.isOpen() || myShip.sunk || this.sea.endCardsShown()) this.sea.taskPins.hide();
    else this.sea.taskPins.update(this.sea.pinsNow, myShip, (x, y) => this.sea.toScreen(x, y, s), s, cam.width, cam.height, [hudRects.ship, hudRects.target, hudRects.guns, { ...hudRects.minimap, x: hudRects.minimap.x - 40, w: hudRects.minimap.w + 40 }, hudRects.sound, ...buttonRects]);
  }

  /** Ship centres on the screen: a HUD panel over one of them turns see-through. A wreck does not count. */
  shipsOnScreen({ poses, known, s }: Frame): { x: number; y: number }[] {
    return poses.flatMap((p, i) => (this.sea.sim.world.ships[i]?.sunk || !(known[i]?.shown ?? true) ? [] : [this.sea.toScreen(p.x, p.y, s)]));
  }

  /** Touch: the ammunition button loads the next kind (round, chain, grape). */
  /** M4d-9 (auction 2): advance the sale shows; in Solo the ship comes back under its new flag with a second flash and the bell. */
  private stepSales(seconds: number): void {
    for (const [id, sale] of this.sea.sales) {
      sale.t += seconds;
      const ship = this.sea.ship(id);
      if (!this.sea.arena && !sale.reappeared && sale.t >= appearAt(viewJson.sale)) {
        sale.reappeared = true;
        if (ship && !ship.sunk) {
          this.sea.auction.burst(ship.x, ship.y);
          const me = this.sea.ship(this.sea.myId);
          if (me) this.sea.sounds.play('bell', ship.x, ship.y, { x: me.x, y: me.y }, this.sea.cameras.main.width / 2 / (this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom), 0.8, 0);
        }
      }
      const over = this.sea.arena ? sale.t > viewJson.sale.arenaMaxHiddenSeconds || (ship && Math.hypot(ship.x - sale.x, ship.y - sale.y) > viewJson.sale.arenaAwayM) : saleDone(sale.t, viewJson.sale);
      if (over) this.sea.sales.delete(id);
    }
  }

  /** A gold pin on the ship a sign points at (an arrow at the edge when she is off the screen), on the chart too, for some seconds. */
  private signPins(): TaskPin[] {
    this.sea.signsNow = this.sea.signsNow.filter((o) => o.untilMs > this.sea.time.now);
    return this.sea.signsNow.flatMap(({ s }) => {
      const ship = this.sea.ship(signShip(s));
      return ship && !ship.sunk ? [{ no: 0, mark: '!', x: ship.x, y: ship.y, note: s.sign === 'hit' ? SIGN_WORDS.hit : `${s.name}: ${SIGN_WORDS[s.sign]}` }] : [];
    });
  }

  /** LS-3: a message when your ship sails into rain, a squall or snow, and when a waterspout comes in sight. */
  private noteWeather(): void {
    const me = this.sea.arena ? undefined : this.sea.ship(this.sea.myId);
    const world = this.sea.sim.world;
    if (!me || me.sunk || !world.weather) return;
    const at = cellAt(world, me.x, me.y);
    const kind = at && at.depth > 0.3 ? at.cell.kind : null;
    if (kind && kind !== this.lastWeather) {
      const m = enterMessage(kind);
      this.sea.messageLog.add({ atSeconds: worldSeconds(world), ...m });
      this.sea.boardToast = { toast: m, until: this.sea.time.now + toastMs(7000) };
    }
    this.lastWeather = kind;
    const spout = spoutNear(world, me, 1200);
    if (spout && !this.spoutsTold.has(spout.id)) {
      this.spoutsTold.add(spout.id);
      const m = { title: 'LOOKOUT', line: `A WATERSPOUT, ${relativeWords(me, spout)}, ${Math.round(Math.hypot(spout.x - me.x, spout.y - me.y) / 10) * 10} M! KEEP CLEAR`, good: false };
      this.sea.messageLog.add({ atSeconds: worldSeconds(world), ...m });
      this.sea.boardToast = { toast: m, until: this.sea.time.now + toastMs(7000) };
    }
  }
}
