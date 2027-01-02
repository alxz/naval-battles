import { STEP_SECONDS, worldSeconds } from '../sim/time';
import { mateTarget } from '../view/squadView';
import { ammoSlots } from '../view/ammoIcons';
import { PORTS, inSafeWater } from '../sim/port';
import { Christmas } from './Christmas';
import { Spyglass } from './Spyglass';
import { PortMarks } from './PortMarks';
import { PortTowns } from './PortTowns';
import { EconomyWindow } from './EconomyWindow';
import { restartServer } from '../net/restartServer';
import { ShipBars } from './ShipBars';
import { newM4Tally, tallyM4 } from '../view/m4Status';
import { newRosterMemory } from '../view/roster';
import { ControlsWindow } from './ControlsWindow';
import { LanguageWindow } from './LanguageWindow';
import { tr } from '../view/lang';
import { FIRE_BUTTONS_RANGE_M } from '../view/doubleTap';
import { GunArcs } from './GunArcs';
import { rangeMarkShown } from '../view/gunArcs';
import { gunRange } from '../view/gunRange';
import { gunsLoading, newGunHud, stepGunHud } from '../view/gunHud';
import type { ChoiceNote, ShipToast } from '../view/boardingUi';
import { Announce } from './Announce';
import type { TaskPin } from '../view/jobPins';
import { TargetWindow } from './TargetWindow';
import { BoardPainter } from './BoardPainter';
import { HullCard } from './HullCard';
import { HelmPad } from './HelmPad';
import { SquadControl } from './sea/SquadControl';
import { HELM_KEYS, HELM_ORDERS, helmPadLayout } from '../view/helmPad';
import { nextWound } from '../view/woundView';
import { OrdersWindow } from './OrdersWindow';
import { loadOrders, sameOrders, saveOrders } from '../view/ordersTable';
import { ordersOf } from '../sim/orders';
import { TaskPins } from './TaskPins';
import type { PlayerSide } from '../sim/sides';
import { neutralTo } from '../sim/career';
import { loadCareer } from '../view/careerView';
import type { Nation as SimNation } from '../sim/nation';
import { Roster } from './Roster';
import { Messages } from './Messages';
import { TopPanel } from './TopPanel';
import { AmmoMenu } from './AmmoMenu';
import { Strips } from './Strips';
import { MessageLog } from '../view/messageLog';
import { HelmNotes } from './HelmNotes';
import { newBosunMemory } from '../view/helmNotes';
import { effectiveSoloSpeed, somebodyInView } from '../view/soloSpeed';
import { canManoeuvre } from '../sim/manoeuvre';
import { routeOf, withPoint } from '../sim/autopilot';
import { PerfMeter } from '../view/perfMeter';
import Phaser from 'phaser';
import viewJson from '../data/view.json';
import { bearingDegToHeadingRad, headingRadToBearingDeg } from '../sim/angles';
import { ISLANDS, SHIP_CLASSES } from '../sim/data';
import { Simulation } from '../sim/simulation';
import type { SimulationLike } from '../sim/simulation';
import { VillageScreen } from './VillageScreen';
import { VillageMarks } from './VillageMarks';
import { handOffUnlock, soloAddress } from '../view/devUnlock';
import { dayKey } from '../view/arenaCode';
import { ActionButton } from './ActionButton';
import { ShortLine } from './ShortLine';
import { SignButton } from './SignButton';
import type { SeenSign } from '../net/signs';
import { TouchMenu } from './TouchMenu';
import { newScreenMode, screenLook } from '../view/screenMode';
import type { ScreenLook } from '../view/screenMode';
import { GUNS } from '../sim/data';
import { foeInChaserArc } from '../view/chaserAim';
import type { ShipState } from '../sim/types';
import { createWorld } from '../sim/world';
import { shipCard } from '../view/shipConsole';
import { SAVE_EVERY_SECONDS, loadLast, loadSession } from '../view/sessionSave';
import { ShipConsole } from './ShipConsole';

import { autoZoom } from '../view/autoZoom';
import { SettingsKeeper, USUAL_VOLUME } from '../view/settings';
import { movePoint, newChart } from '../view/chart';
import { knownShips, observerSeesAll, shotSeen } from '../view/knownShips';
import { speedScaleFor } from '../view/wreck';
import { GEAR_CSS_H, hudLayout } from '../view/hudLayout';
import type { Rect } from '../view/hudLayout';
import type { ChartState } from '../view/chart';
import { nearest } from '../view/combatCamera';
import type { Point } from '../view/combatCamera';
import type { PixelLayout } from '../view/pixelLayout';
import { Cannonballs } from './Cannonballs';
import { Banner } from './Banner';
import { BoardingUi } from './BoardingUi';
import { Chart } from './Chart';
import { Minimap } from './Minimap';
import { Sounds, loadSounds } from './Sounds';
import { Hud } from './Hud';
import { Islands, loadIslandPictures } from './Islands';
import { LandingMarkers } from './LandingMarkers';
import { Auction } from './Auction';
import { LifeboatView } from './LifeboatView';
import { DUTCHMAN_LEGEND } from '../view/legendUi';
import { LEGENDS } from '../sim/legends';
import { loadDutchmanSheets } from './LegendView';
import { MythView } from './MythView';
import { HydraView } from './HydraView';
import { mythNear } from '../view/myths';
import { NeonFx } from './NeonFx';
import { InfoCard } from './InfoCard';
import { saveClickMode } from '../view/clickIntent';
import type { InfoCardOptions } from './InfoCard';
import { clockWords } from '../view/night';
import { toastMs } from '../view/toasts';
import { dayClockS, lanternsLit, phaseAt } from '../sim/daylight';
import { BoardScreen } from './BoardScreen';
import { loadBoardArt } from './BoardStage';
import { loadVillageField } from './AssaultField';
import { RangeRings } from './RangeRings';
import { ScreenFit } from './ScreenFit';
import { loadCannonSheets } from './CannonArt';
import { loadShipSheets, makeShipTextures } from './ShipArt';
import { TouchControls } from './TouchControls';
import { TuningPanel, releaseFocus } from './TuningPanel';
import { Wake } from './Wake';
import { screenToWorld, worldToScreen, halfDiagonal } from '../view/worldTurn';
import { setWorldTurns, worldTurns } from '../view/turnMode';
import { CaptainStar } from './CaptainStar';
import { LETTER_WORDS, letters, onLetters, setLetters } from '../view/letters';
import { nextTextSize, stepTextSize } from '../view/textSize';
import { ArenaHud } from './ArenaHud';
import { ArenaResults } from './ArenaResults';
import { PauseMenu } from './PauseMenu';
import { TurnDevice } from './TurnDevice';
import { isPortraitTouch } from '../view/pixelLayout';
import { ARENA } from '../sim/arena';
import { ArenaLog } from '../view/arenaLog';
import { paint, textStyle } from './text';
import { WindowManager, type SeaWindow } from './sea/WindowManager';
import { EventFeed } from './sea/EventFeed';
import { newCounters } from '../view/battleCounters';
import { GoalKeeper } from './sea/GoalKeeper';
import { BattleSession } from './sea/BattleSession';
import { LanSession } from './sea/LanSession';
import { StickControl } from './sea/StickControl';
import { CourseControl } from './sea/CourseControl';
import { AimControl } from './sea/AimControl';
import { DRAG_START_PX, type Frame, type KeyMap, type OwnFrame } from './sea/frame';
import { ArenaMode } from './sea/ArenaMode';
import { Houses } from './sea/Houses';
import { SeaPicture } from './sea/SeaPicture';
import { Plates } from './sea/Plates';
import { ThumbScreen } from './sea/ThumbScreen';
import { Juice } from './sea/Juice';
import { SeaInput } from './sea/SeaInput';
import { TestTarget } from './sea/TestTarget';
import { Fights } from './sea/Fights';
import { prizeWindowOf } from '../sim/captains';

/** MP-1 (D107): the ship of the captain at this screen in Solo (the LAN client gets its own from the host in MP-3). */
const SOLO_SHIP_ID = 1;
const MAX_FRAME_SECONDS = 0.25; // ignore longer pauses (e.g. after a tab switch)

const START_BOT_DISTANCE = 400; // metres, to windward (the panel button "put 400 m upwind")

export class SeaScene extends Phaser.Scene {
  /** MP-1 (D107): the ship this screen steers and shows as "you" (was the module constant PLAYER_ID). */
  myId = SOLO_SHIP_ID;
  sim!: SimulationLike;
  readonly settings = new SettingsKeeper(); // SET-1: sound, zoom, Christmas, how the men are posted: kept in the browser
  private settingsClock = 0;
  screenFit!: ScreenFit;
  panel!: TuningPanel;
  shipImages: Phaser.GameObjects.Image[] = [];
  flagImages: Phaser.GameObjects.Image[] = []; // FLAG-1: the flag on each ship's staff
  sailImages: Phaser.GameObjects.Image[] = []; // D78: the cloth layer over each ship's picture
  water!: Phaser.GameObjects.TileSprite;
  wake!: Wake;
  /** M4f-1: the camera that draws the HUD (it never turns); the main camera draws the sea and turns with your ship. */
  private uiCam!: Phaser.Cameras.Scene2D.Camera;
  private readonly newObjects: Phaser.GameObjects.GameObject[] = [];
  /** M4f-1: how far the main camera is turned now (radians, clockwise; 0 = the old look). */
  turn = 0;
  private readonly seaTexts: Phaser.GameObjects.Text[] = [];
  islands!: Islands;
  cannonballs!: Cannonballs;
  markers2!: LandingMarkers;
  neon!: NeonFx; // LS-7b: neon sparks and bursts of the Flying Dutchman
  mysticCard!: InfoCard; // LS-8: the Dutchman's curse, the Drowned, the kraken: neon cards
  jobCard!: InfoCard; // LS-7b: a card in the middle: job taken / done / lost, the curse
  lifeboats!: LifeboatView; // M4-11b: the survivors' boats
  hydraView!: HydraView; // HYD-1
  mythView!: MythView; // FUN-2: the sirens, St Elmo's fire
  legendCard!: InfoCard; // LS-7: the Dutchman's picture with the lookout's and the bosun's words
  legendStory!: InfoCard; // LS-7: the legend of the Flying Dutchman, over the card (a tap on her name)
  auction!: Auction; // M4-12 (D100): the sale of a prize at a port
  elevationDeg = 5; // what the keys ask for; sent as a command when it changes
  rings!: RangeRings;
  hud!: Hud;
  readonly windows = new WindowManager(); // AU2-4: which windows are open, whose turn is ESC
  banner!: Banner;
  arenaResults!: ArenaResults;
  pauseMenu!: PauseMenu; // M3 step 7c: ESC
  shipConsole!: ShipConsole; // M4f-2: what is aboard (I)
  paused = false;
  ended = false; // M3 step 7c: a battle stopped with END GAME stays still under its banner
  private turnDevice!: TurnDevice;
  chart!: Chart;
  minimap!: Minimap;
  portMarks!: PortMarks;
  portTowns!: PortTowns;
  economyWindow!: EconomyWindow; // E1-4: P or the gears item
  captainStar!: CaptainStar;
  toastFading: { toast: ShipToast; left: number } | null = null; // HC-5: a closed message melts for 0.3 s
  modHeld = false; // HC-4: CTRL or, on a Mac, the Command key is held (a course by click)
  uiLockUntil = 0; // HC-4
  private uiWasOpen = false;
  shipBars!: ShipBars;
  xmas!: Christmas;
  xmasShips = new Set<number>();
  escKey!: Phaser.Input.Keyboard.Key;
  started = false; // false until the first duel has been set up
  chartState: ChartState = newChart(ISLANDS); // what you have seen so far (view/chart.ts)
  sounds!: Sounds;
  hitFlash: number[] = []; // seconds of white flash left, per ship index
  enterKey!: Phaser.Input.Keyboard.Key;
  boardToast: { toast: ShipToast; until: number } | null = null; // M4-6: a message near your ship (boarding repelled ...)
  aimNote!: Phaser.GameObjects.Text; // GN-1: a short word under the icon row: OUT OF ARC, RELOADING, AIMED FIRE ...
  private aimNoteUntil = 0;
  cursorNow = '';
  knownIds = new Map<number, boolean>(); // M4d-6: which ships the player's ship sees (this frame)
  boardingUi!: BoardingUi; // M4-4: the board hint, the fight bar, the plunder window
  boardScreen!: BoardScreen; // M4e-3: the full boarding screen when you grapple (Solo)
  villageScreen!: VillageScreen; // VIL-2: your boats at a village: storm, withdraw, garrison
  villageMarks!: VillageMarks; // VIL-2: the landing rings, piers and seen flags of the villages
  private readonly feed = new EventFeed(this); // AU2-5
  counters = newCounters(); // your balls, hits, who sank you
  pendingToast: ShipToast | null = null; // M4-7: the boarding win message, shown when the plunder window and its note are closed
  choiceNote: ChoiceNote | null = null; // M4-4b: the detail message after a choice (OK closes it; the sea waits)
  decisionPending = false; // a window choice waits for one simulation step
  cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  keys!: KeyMap;
  touch: TouchControls | null = null;
  lastRudder = 0;
  cameraCentre: Point | null = null; // metres
  readonly perf = new PerfMeter();
  arenaSeed = 1; // the arena's seed: it also picks the bots' flags (view/flags.ts)
  spyglassLeft = 0; // seconds of looking through the spyglass left (0 = not looking)
  private spyglass!: Spyglass;
  readonly captainsRead = new Set<number>(); // ST-1: ships whose captain you have looked at through the spyglass
  rakeSign!: BoardPainter; // ST-1: the plate RAKE HER STERN! under the short words at the top
  hullCard!: HullCard; // ST-2
  private helmPad!: HelmPad; // ST-3
  readonly squad = new SquadControl(this); // CR-4b
  zoomGoal = 1; // the whole zoom step we are heading for
  shownZoom = 1; // the zoom on the screen now (between steps only while changing)
  sales = new Map<number, { t: number; x: number; y: number; reappeared: boolean }>(); // M4d-9 (auction 2): ship id -> the show after its sale
  // --- The auto-bot arena (M3 step 2) ---
  arena = false; // true: no player ship, every ship is a bot (sim/arena.ts); you watch
  focusIndex = 0; // the ship the camera and the HUD follow (index in world.ships); 0 = yours in a battle
  private soloRun = 1; // the speed that runs now
  private consoleLive = false; // 13c: the ship card is open in port water: the sea goes on, so the stores fill up before your eyes; UI-12: also while the crew mends at sea
  private consoleClock = 0;
  arenaHud!: ArenaHud;
  roster!: Roster;
  dim!: Phaser.GameObjects.Graphics;
  ordersWindow!: OrdersWindow; // SO-1: the helmsman's standing orders, over the chart
  orders = loadOrders();
  private ordersSentAt = -1e9;
  targetWindow!: TargetWindow; // JOB-1: what is known of the ship on the target card
  targetWindowId: number | null = null; // whose window is open
  cardTargetId: number | null = null; // whose card is up
  taskPins!: TaskPins; // JOB-1: the pins of your goal and job in the game window
  pinsNow: readonly TaskPin[] = [];
  ammoMenu: AmmoMenu | null = null; // M4d-3: the shot menu (long press on a fire button)
  private readonly gunHud = newGunHud(); // GH-1: when the readiness arcs, the strip dots and the shot frames show
  gunHudAlpha = 0;
  gunPokeUntil = 0; // GH-1: the elevation keys were used (scene clock, ms)
  private gunArcs: GunArcs | null = null; // HC-6: the readiness arcs round your ship (phone)
  private elevMovedAt: number | null = null; // HC-6: when the elevation slider last moved (seconds)
  strips: Strips | null = null; // M4d-3: the sail and gun strips
  private topPanel: TopPanel | null = null; // M4d-2: a phone's top buttons in a sliding panel (MOB-1: only in the arena)
  // MOB-1: a touch screen at sea: the menu button, the short message, the round button; what stands on the screen now
  touchMenu: TouchMenu | null = null;
  shortLine: ShortLine | null = null;
  actionBtn: ActionButton | null = null;
  readonly screenMode = newScreenMode();
  look: ScreenLook = screenLook('sail', true, false);
  dangerUntil = -1; // seconds: somebody shoots at you
  messages!: Messages; // M4d-1: the MESSAGES strip and its list
  readonly messageLog = new MessageLog();
  helmNotes!: HelmNotes; // D73 AUTO, and the bosun (24 Nov)
  bosun = newBosunMemory(); // M4b 5d: who is still in the battle (solo)
  rosterMemory = newRosterMemory();
  announce!: Announce; // MP-13: "X reached his goal" in the middle of the screen (LAN)
  arenaLog = new ArenaLog();

  private resumeLast = false; // VB-1f: CONTINUE on the title screen
  private startInArena = false; // M4e-1 (D105): the title screen's ARENA button starts the scene in the arena

  constructor() {
    super('Sea');
  }
  /** AU2-6: the goal of the battle. */
  readonly goals = new GoalKeeper(this);
  /** AU2-6: a battle begins, is kept, comes back, ends; its log. */
  readonly session = new BattleSession(this);
  /** AU2-7: a LAN game on this page. */
  readonly lan = new LanSession(this);
  /** AU2-8: the fire joystick of a touch screen. */
  readonly joystick = new StickControl(this);
  /** AU2-8: a click or a long press on the sea steers the ship. */
  readonly course = new CourseControl(this);
  /** AU2-8: the guns: where they aim and when they fire. */
  readonly aim = new AimControl(this);
  /** AU2-9: the arena of the bots on the screen. */
  readonly arenaMode = new ArenaMode(this);
  /** AU2-9: the windows of a port and of the crew. */
  readonly houses = new Houses(this);
  /** AU2-9: the picture of the sea. */
  readonly picture = new SeaPicture(this);
  /** AU2-9: the plates and messages over the sea. */
  readonly plates = new Plates(this);
  /** AU2-9: the screen of a phone or a tablet. */
  readonly thumbs = new ThumbScreen(this);
  /** AU2-9: sounds, shakes and flashes of the events. */
  private readonly juice = new Juice(this);
  /** AU2-9: the keyboard, the mouse and the fingers. */
  readonly seaInput = new SeaInput(this);
  /** AU2-9: the practice ship of the settings panel. */
  readonly testTarget = new TestTarget(this);
  /** AU2-9: boardings and villages. */
  readonly fights = new Fights(this);

  side: PlayerSide = 'renegade'; // M4c-1 (D97): the side you sail for in Solo, chosen on the title screen
  navyNation: SimNation = 'england';

  startCareerNow = false; // CR-0: NEW CAREER on the title screen
  startEasy = false; // EASY-1: the answer of the title screen, for the next new game
  private resumeCareer = false; // CR-0: CONTINUE of a career

  init(data?: { arena?: boolean; side?: PlayerSide; resume?: boolean; career?: 'new' | 'go'; easy?: boolean }): void {
    this.startEasy = !!data?.easy;
    this.startCareerNow = data?.career === 'new';
    this.resumeCareer = data?.career === 'go';
    this.startInArena = !!data?.arena;
    this.resumeLast = !!data?.resume;
    if (data?.side) this.side = data.side;
  }

  preload(): void {
    loadShipSheets(this);
    loadBoardArt(this);
    loadVillageField(this); // VB-1c
    loadDutchmanSheets(this); // LS-7
    loadCannonSheets(this); // MP 18
    loadSounds(this);
    loadIslandPictures(this);
  }

  create(): void {
    this.session.m4 = newM4Tally(); // M4-3: the statistics of surrenders, boardings and prizes start again
    const join = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('join') : null;
    if (join !== null && !this.startInArena) this.lan.openLobby(join);
    else this.sim = new Simulation(createWorld());
    // The order of these steps is the order of drawing for things of the same depth.
    this.createWorldView();
    this.houses.createHouses();
    this.picture.createSeaViews();
    this.seaInput.createKeys();
    this.thumbs.createTouch();
    this.createHud();
    this.seaInput.listenZoom();
    this.seaInput.listenSea();
    this.createPages();
    this.fights.createFights();
    this.createEnds();
    this.createPanel();

    // M4f-2: a battle kept in the browser's session (the page was thrown out of memory while the phone was locked) goes on;
    // else the first duel: bots at random places.
    const kept = this.startInArena || this.lan.lanClient ? null : (this.resumeCareer ? loadCareer() : this.startCareerNow ? null : (loadSession() ?? (this.resumeLast ? loadLast() : null)));
    if (kept) this.session.restoreSession(kept);
    else if (!this.lan.lanClient) this.session.restart(); // a LAN client starts when the host has sent the world (see joinLan)
    const hide = (): void => (document.visibilityState === 'hidden' ? this.session.onHidden() : this.session.onShown());
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', this.session.onLeaving);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', this.session.onLeaving);
    });
    if (this.startInArena) this.arenaMode.enterArena(); // M4e-1: from the title screen's ARENA (after its code)

    // A click or tap on the sea gives the keyboard back to the game (see releaseFocus).
    this.input.on('pointerdown', () => releaseFocus());
  }

  /** The two cameras, the water, the islands, what floats and stands on the sea. */
  private createWorldView(): void {
    // M4f-1: two cameras. Everything with scroll factor 0 (the HUD, the windows) belongs to the UI camera that never turns;
    // the rest (sea, islands, ships, shots) to the main camera, which turns around your ship in the "world turns" view.
    this.uiCam = this.cameras.add(0, 0, this.scale.width, this.scale.height, false, 'ui');
    this.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, (go: Phaser.GameObjects.GameObject) => this.newObjects.push(go));
    this.events.on(Phaser.Scenes.Events.PRE_RENDER, () => this.sortObjects());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE));

    makeShipTextures(this);
    this.makeWaterTexture();

    // The water is a tiled picture that stays on the screen and slides when the ship moves.
    this.water = this.add.tileSprite(0, 0, 640, 360, 'water').setOrigin(0.5, 0.5).setScrollFactor(0).setData('world', true);
    this.wake = new Wake(this);
    this.islands = new Islands(this);
    this.spyglass = new Spyglass(this);
    this.rakeSign = new BoardPainter(this, 105);
    this.hullCard = new HullCard(this, (part) => this.sim.queueCommand({ type: 'mendFirst', shipId: this.myId, ...part }));
    this.helmPad = new HelmPad(this, (order) => this.course.orderHelm(order), () => this.squad.closeSquares());
    this.squad.create(); // CR-4b
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      const i = (HELM_KEYS as readonly string[]).indexOf(e.key); // ST-3: 5 6 7 8 9 0
      if (i >= 0 && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !this.screenTaken()) this.course.orderHelm(HELM_ORDERS[i]!);
    });
    this.input.keyboard?.on('keydown-J', () => {
      const me = this.ship(this.myId); // ST-2: the next wound goes first
      const wound = me && !this.arena ? nextWound(me) : null;
      if (wound) this.sim.queueCommand({ type: 'mendFirst', shipId: this.myId, wound });
    });
    this.portMarks = new PortMarks(this);
    this.villageMarks = new VillageMarks(this);
    this.shipBars = new ShipBars(this);
    this.economyWindow = new EconomyWindow(this);
    this.portTowns = new PortTowns(this, (name) => this.houses.openPortCard(PORTS.findIndex((p) => p.name === name))); // after ShipBars: it uses the flag pictures made there
  }

  /** The sounds, the plates, the target card, the pins. */
  private createHud(): void {
    const isTouch = this.sys.game.device.input.touch;
    this.sounds = new Sounds(this);
    this.hud = new Hud(
      this,
      isTouch,
      () => this.panel.toggleSound(),
      () => this.chart.setOpen(!this.chart.isOpen()),
      () => this.seaInput.toggleSpyglass(),
      () => this.panel.setAutoZoom(!this.panel.values.autoZoom),
      () => this.toggleConsole(),
      () => this.arenaMode.cycleClock(),
      () => this.toggleLanterns(), // LS-3b: the lantern icon of the top row
      () => (this.targetWindow.isOpen() ? this.plates.closeTargetWindow() : void (this.targetWindowId = this.cardTargetId)), // JOB-1: the target card
    );
    this.targetWindow = new TargetWindow(this, (yes) => this.plates.answerTarget(yes));
    this.taskPins = new TaskPins(this);
    // UI-9 (your wish 23 Dec): TAB shows the goals, SHIFT + TAB the messages. By the key event, so a quick press is never lost.
    this.input.keyboard?.on('keydown-TAB', (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.shiftKey) this.plates.toggleMessages();
      else this.plates.toggleGoals();
    });
    this.input.keyboard?.on('keydown-N', () => this.targetWindow.isOpen() && this.plates.answerTarget(false)); // JOB-1: CHASE HER? [N]
  }

  /** GOALS, MESSAGES, the strips of a phone, the arena table, the chart, the orders, the minimap. */
  private createPages(): void {
    const isTouch = this.sys.game.device.input.touch;
    this.roster = new Roster(this, (action) => this.houses.giveUpTask(action));
    this.messages = new Messages(this, () => undefined);
    if (isTouch) {
      this.ammoMenu = new AmmoMenu(this, (type) => this.sim.queueCommand({ type: 'setAmmo', shipId: this.myId, ammo: type }));
      this.strips = new Strips(
        this,
        (share) => {
          const me = this.ship(this.myId);
          if (!me || me.sunk) return;
          this.elevationDeg = share * GUNS.maxElevationDeg;
          this.elevMovedAt = this.time.now / 1000; // HC-6: the range marker shows while it moves and 3 s after
          this.sim.queueCommand({ type: 'setElevation', shipId: this.myId, valueDeg: this.elevationDeg });
        },
      );
    }
    this.gunArcs = new GunArcs(this); // GH-1: the arcs are on the computer too
    if (isTouch) this.topPanel = new TopPanel(this, (dy, visible) => {
      this.touch?.slideTop(dy, visible);
      this.hud.slideTop(dy, visible);
    });
    this.arenaHud = new ArenaHud(this, isTouch, {
      onNext: () => this.arenaMode.nextFocus(),
      onSpeed: () => this.arenaMode.nextSpeed(),
      onLog: () => this.session.downloadLog(),
      onLeave: () => this.arenaMode.showArenaResults(),
      onEyes: () => this.arenaMode.toggleBotEyes(),
    });
    // The arena: drag the sea to look round (the view leaves the ships until NEXT / Space).
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.arena || !p.isDown || p.middleButtonDown() || this.arenaHud.onButton(p.x, p.y)) return;
      // A tap that wobbles a few pixels is not a drag (M3 step 4c: it used to unhook the view).
      if (this.arenaMode.freeView === null && Math.hypot(p.x - p.downX, p.y - p.downY) < DRAG_START_PX) return;
      const s = this.panel.values.pixelsPerMetre * this.shownZoom;
      const from = this.arenaMode.freeView ?? this.cameraCentre ?? { x: 0, y: 0 };
      this.arenaMode.freeView = { x: from.x - (p.x - p.prevPosition.x) / s, y: from.y - (p.y - p.prevPosition.y) / s };
    });
    this.chart = new Chart(
      this,
      isTouch,
      () => this.chart.setOpen(false),
      // D73: a click on the chart in route mode adds a point (a fifth wipes the oldest); CLEAR wipes the route.
      (sea) => this.sim.queueCommand({ type: 'setRoute', shipId: this.myId, points: withPoint(routeOf(this.sim.world, this.myId)?.points ?? [], sea), known: [...this.chartState.known] }), // M4g: the helmsman gets your chart
      () => this.sim.queueCommand({ type: 'clearRoute', shipId: this.myId }),
      (index, sea) => this.sim.queueCommand({ type: 'setRoute', shipId: this.myId, points: movePoint(routeOf(this.sim.world, this.myId)?.points ?? [], index, sea), known: [...this.chartState.known] }),
      (index) => this.houses.openPortCard(index), // UI-7: the arena's chart: a tap on a town opens its card
      () => this.ordersWindow.show(this.scale.width, this.scale.height, this.touch !== null, this.orders), // SO-1
    );
    this.ordersWindow = new OrdersWindow(this, (o) => {
      this.orders = o;
      this.ordersSentAt = -1e9;
      saveOrders(o);
    });
    this.helmNotes = new HelmNotes(this);
    if (isTouch) {
      this.touchMenu = new TouchMenu(this, (id) => this.thumbs.pickMenu(id));
      this.shortLine = new ShortLine(this);
      this.actionBtn = new ActionButton(this, () => this.thumbs.pressAction());
    }
    this.dim = this.add.graphics().setScrollFactor(0).setDepth(124.6);
    this.aimNote = this.add.text(0, 0, '', textStyle('main', '#ffd27a')).setScrollFactor(0).setDepth(104).setOrigin(0.5, 0).setAlign('center').setVisible(false); // GN-1
    this.aimNote.setShadow(1, 1, '#000000', 0, false, true);
    this.minimap = new Minimap(this, isTouch, (sea) => {
      // M3 step 7c: in the arena a click on the minimap moves the view there (M still opens the chart).
      if (this.arena && !this.chart.isOpen()) this.arenaMode.freeView = sea;
      else if (this.touch && !this.chart.isOpen() && this.mapBigUntil <= this.time.now) this.mapBigUntil = this.time.now + viewJson.touchMap.openSeconds * 1000; // MOB-2: the first tap makes it big for a while
      else {
        this.mapBigUntil = 0;
        this.chart.setOpen(!this.chart.isOpen());
      }
    });
  }

  /** The banner, the results of the arena, the ship card, the pause. */
  private createEnds(): void {
    this.banner = new Banner(this, () => this.session.sailAgain(), () => this.session.downloadLog(), (id) => this.session.boardMate(id)); // last: drawn on top of everything
    this.turnDevice = new TurnDevice(this);
    this.arenaResults = new ArenaResults(
      this,
      () => {
        this.arenaResults.hide();
        this.arenaMode.leaveArena();
      },
      () => this.arenaResults.hide(),
      () => this.session.downloadLog(),
    );
    this.shipConsole = new ShipConsole(this, () => this.toggleConsole());
    this.pauseMenu = new PauseMenu(
      this,
      () => this.setPaused(false),
      () => this.session.downloadLog(),
      () => this.session.endGame(),
      () => this.toggleTextSize(),
      () => {
        if (this.controls) return this.controls.show(); // MOB-3: a touch screen: the help, the hand, the buttons
        this.aim.toggleFireMode(); // GN-1: the FIRE button of the pause window
        if (this.paused) this.showPauseMenu();
      },
      () => {
        // HC-1: CLICK: COURSE (a click steers) / CLICK: FIRE (a click fires, as in GN)
        this.course.clickMode = this.course.clickMode === 'course' ? 'fire' : 'course';
        saveClickMode(this.course.clickMode);
        this.course.pendingCourse = null;
        if (this.paused) this.showPauseMenu();
      },
      () => this.houses.openCaptain(), // CR-2
      () => {
        this.setPaused(false); // MOB-1: the settings panel, from MORE in the menu of a touch screen
        this.panel.openFromButton();
      },
      () => this.houses.openDice(), // FUN-1
      () => this.languageWindow.show(), // L10N-1
      () => this.session.pressRules(), // EASY-1
    );
    this.languageWindow = new LanguageWindow(this, tr('THE GAME LOADS AGAIN AND GOES ON'), () => this.session.readyToReload());
    this.listWindows();
  }

  /** The whole-pixel scale of the screen and the settings panel. */
  private createPanel(): void {
    const isTouch = this.sys.game.device.input.touch;
    // Integer pixel scaling: measure the screen now and after every resize.
    this.screenFit = new ScreenFit(this, (layout) => this.onLayout(layout));
    const stopLetters = onLetters(() => {
      this.screenFit.apply();
      if (this.paused) this.showPauseMenu();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, stopLetters);

    this.panel = new TuningPanel(
      {
        pixelsPerMetre: viewJson.pixelsPerMetre,
        zoom: viewJson.zoomSteps[0] ?? 1,
        logicalHeight: this.screenFit.targetHeight,
        speedScale: 1,
        combatCamera: true,
        autoZoom: viewJson.autoZoom,
        closeFightRange: viewJson.closeFightRange,
        shipArt: 32, // decided 15 Nov (D33): 32 directions
        detailAtZoom: true,
        rangeRings: true,
        targetClass: 'sloop',
        targetBehaviour: 'bot',
        targetSailsPercent: 30,
        targetCircleRadius: 150,
        windFromBearingDeg: Math.round(headingRadToBearingDeg(this.sim.world.wind.fromRad) * 10) / 10,
        windStrength: this.sim.world.wind.strength,
        windDrift: true,
        debugText: false,
        minimap: true,
        worldTurns: worldTurns(),
        fog: true,
        daylight: true, // LS-2: night and day (from the next battle or arena)
        weather: true, // LS-3: rain, squalls, waterspouts, snow in season (next sea)
        shipBars: true,
        shipSpeeds: false,
        christmas: true,
        huntPlayer: false,
        lanRules: this.lan.netTest,
        hidePirates: false,
        enemyCount: 0,
        botClasses: 'mix',
        sound: true,
        volume: USUAL_VOLUME,
        screenShake: true,
        arenaSpeed: 1,
        arenaBots: ARENA.bots,
        botEyes: false,
        portStats: false, // UI-6: the counters on the field are a debug item now (the card has them)
        portFinance: false, // UI-6: the money of a port on its card (the arena always shows it)
        economyWindow: false,
        ...this.settings.panel, // SET-1: what you chose the last time
      },
      {
        onLogicalHeight: (h) => this.screenFit.setTargetHeight(h),
        onWorldTurns: (on) => setWorldTurns(on),
        onSpeedScale: (s) => (this.sim.tuning.speedScale = speedScaleFor(s, this.arena, viewJson.soloSpeedScale)),
        onPlaceTarget: (d) => this.testTarget.placeTarget(d),
        onTargetClass: () => this.testTarget.placeTarget(this.testTarget.targetDistance()),
        onWindDrift: (on) => (this.sim.tuning.windDrift = on),
        onHuntPlayer: (on) => {
          this.sim.tuning.huntPlayer = on;
          this.session.battleLog?.add(worldSeconds(this.sim.world), on ? 'TEST: "bots hunt me" is ON: warships and pirates are told where you are every 20 s' : 'TEST: "bots hunt me" is off');
        },
        onHidePirates: (on) => this.session.hidePirates(on),
        onLanRules: (on) => this.lan.setLanRules(on),
        onTargetCircle: () => (this.testTarget.targetCircle = null),
        onTargetBehaviour: () => (this.testTarget.targetCircle = null),
        onRestart: () => (this.lan.lanClient ? this.openSoloTab(false) : this.session.restart()), // MP-12b: a LAN page keeps its game; Solo opens in a new tab
        onArena: () => (this.lan.lanClient ? this.openSoloTab(true) : this.arenaMode.enterArena()), // MP-12b: the arena too (it ran under the LAN game, F12)
        onLeaveArena: () => this.arenaMode.leaveArena(),
        onArenaSpeed: (x) => (this.arenaMode.timeScale = x),
        onDownloadLog: () => this.session.downloadLog(),
        onRestartServer: () => restartServer(() => this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), title: 'NOT RESTARTED', line: 'Only the owner of the host: type the key at /admin', good: false })),
        onPlaceUpwind: (d) => this.testTarget.placeTargetUpwind(d || START_BOT_DISTANCE),
        onResetHits: () => {
          this.counters.ballsFired = 0;
          this.counters.hullHits = 0;
        },
        onWind: (fromBearingDeg, strength) =>
          this.sim.queueCommand({ type: 'setWind', fromRad: bearingDegToHeadingRad(fromBearingDeg), strength }),
      },
      isTouch,
    );
    if (this.touch) this.panel.useGearButton(); // M4e-5c: the gear is a top-panel button on touch screens
    this.screenFit.apply();
  }

  /**
   * LS-5c (18 Dec: the watcher's page froze on the Brainbox arena, only the HTML LOG button still worked): Phaser stops its loop for good if a
   * frame throws. Here a frame that throws is caught, written to the log once per kind (text + place) and the next frame goes on.
   */
  update(_time: number, delta: number): void {
    try {
      this.updateFrame(delta);
    } catch (e) {
      this.frameErrors += 1;
      const text = e instanceof Error ? `${e.message} @ ${(e.stack ?? '').split('\n').slice(1, 3).join(' | ').trim()}` : String(e);
      const key = text.slice(0, 120);
      if (!this.frameErrorKinds.has(key) && this.frameErrorKinds.size < 20) {
        this.frameErrorKinds.add(key);
        const at = this.sim ? this.sim.world.tick * STEP_SECONDS : 0;
        this.session.battleLog.add(at, `FRAME ERROR: ${text.slice(0, 400)}`);
        this.arenaLog.add(at, `FRAME ERROR: ${text.slice(0, 400)}`);
      }
    }
  }

  private frameErrors = 0;
  private readonly frameErrorKinds = new Set<string>();

  /** One frame: input, simulation, picture. Each step below is a method; what they share is in `Frame`. */
  private updateFrame(delta: number): void {
    const seconds = Math.min(delta / 1000, MAX_FRAME_SECONDS);
    if (!this.stepInput(seconds)) return;
    const alpha = this.stepSimulation(seconds, delta);
    this.stepZoom(seconds);
    const f = this.picture.lookAtSea(seconds, alpha);
    this.picture.drawShips(f);
    this.picture.dressForChristmas(f);
    this.picture.drawLand(f);
    this.takeEvents(f);
    const me = f.poses[this.focusIndex];
    const myShip = this.sim.world.ships[this.focusIndex];
    if (!me || !myShip) return;
    const own: OwnFrame = { ...f, me, myShip };
    this.stepGuns(own);
    this.picture.drawLife(own);
    this.fights.stepFights(own);
    this.drawAim(own);
    this.picture.moveCamera(own);
    this.picture.fillChart(own);
    this.picture.drawEdges(own);
    this.plates.drawHud(own);
    if (this.arena) {
      this.topPanel?.update(seconds, this.scale.width, this.scale.height, '', false); // (no speed on the chevron: your note 4 Dec)
      this.arenaMode.drawArena(own);
      return;
    }
    this.topPanel?.hide(); // MOB-1: at sea the menu button took its place
    this.plates.drawBattle(own);
    this.plates.drawMessages(own);
    this.plates.judge(own);
  }

  /** The settings, the line to the host, the keys. False: nothing to draw now (the phone stands upright, the host has not answered yet). */
  private stepInput(seconds: number): boolean {
    if ((this.settingsClock += seconds) >= 1) {
      this.settingsClock = 0;
      this.settings.keep(this.panel.values); // SET-1: only a change is written
    }
    this.lan.keepLine(); // MOB-4 (also while the phone is held upright)
    // A touch screen held upright (M3 step 4c): ask to turn it, and hold the game until then.
    const upright = isPortraitTouch(window.innerWidth, window.innerHeight, this.touch !== null);
    this.turnDevice.update(upright, this.cameras.main.width, this.cameras.main.height);
    if (upright) return false;
    if (this.lan.lanClient && !this.lan.lanReady) {
      this.lan.waitForHost(seconds);
      return false;
    }
    // M3 step 7c: ESC closes the chart, else pauses (and resumes).
    if (Phaser.Input.Keyboard.JustDown(this.escKey)) {
      if (this.villageScreen.isOpen() && !this.paused) this.villageScreen.key('esc'); // VIL-2: Esc = WITHDRAW / DONE
      else this.onPauseKey();
    }
    if (this.paused) {
      // Paused: no orders and no simulation; the picture stays as it is.
    } else if (this.arena) this.arenaMode.readArenaInput(seconds);
    else {
      this.seaInput.readInput(seconds);
      this.testTarget.steerTarget();
    }

    if (!this.paused) this.session.saveClock += seconds; // AU2-1a: nothing changes in the pause
    if (this.session.saveClock >= SAVE_EVERY_SECONDS) this.session.saveNow();
    return true;
  }

  /** Let the simulation catch up with real time (the arena can run faster). Returns how far we are between two steps, 0..1. */
  private stepSimulation(seconds: number, delta: number): number {
    const simStart = performance.now();
    const soloSunk = !!this.ship(this.myId)?.sunk;
    this.soloRun = this.arena || this.lan.lanOn() || this.houses.dice.isOpen() ? 1 : effectiveSoloSpeed(this.arenaMode.soloSpeed, somebodyInView(this.sim.world, this.myId, viewJson.soloSlowRangeM) || soloSunk || mythNear(this.sim.world, this.ship(this.myId)));
    // UI 2: the clock (rows of watches) shows the time speed in Solo and in the arena, on a phone and on a computer.
    const shownSpeed = this.arena ? this.arenaMode.timeScale : this.lan.lanOn() ? 1 : this.arenaMode.soloSpeed;
    const heldBack = !this.arena && this.soloRun < this.arenaMode.soloSpeed;
    this.touch?.setSpeed(shownSpeed, heldBack);
    this.hud.setClock(true, shownSpeed, heldBack);
    {
      // LS-3b: the lantern button (a world with night, your ship afloat): lit or dark
      const lanternShip = this.arena ? undefined : this.ship(this.myId);
      const showLantern = !!lanternShip && !lanternShip.sunk && !!this.sim.world.daylight;
      this.touch?.setLantern(showLantern, !!lanternShip && lanternsLit(lanternShip));
      this.hud.setLantern(showLantern, !!lanternShip && lanternsLit(lanternShip));
    }
    if (!this.arena) this.fights.openBoardingScreen();
    const asking = !this.arena && (prizeWindowOf(this.sim.world, this.myId) !== undefined || this.choiceNote !== null || this.boardScreen.isOpen() || (this.villageScreen.isOpen() && !this.villageScreen.waits()));
    const oneStep = asking && this.decisionPending;
    if (oneStep) this.decisionPending = false;
    // MP-2: with the LAN rules the sea never waits for one person (pause, console, windows, banners): always x1.
    if (this.lan.watching() && this.lan.lanClient && this.arenaMode.timeScale !== this.lan.lanClient.sim.rate) {
      this.arenaMode.timeScale = this.lan.lanClient.sim.rate; // E2-1b: the watches show the host's arena speed
      this.panel.setArenaSpeed(this.arenaMode.timeScale);
    }
    const lan = this.lan.lanOn() || this.lan.watching(); // E1-5b: a watcher of the host's arena follows the host's clock (no pause, no speed)
    if (lan) this.decisionPending = false;
    const meNow = this.ship(this.myId);
    // UI-12: at sea the open card goes on while the crew mends (and after it, until a fight begins or you close it)
    this.consoleLive = !!meNow && !meNow.sunk && (inSafeWater(meNow.x, meNow.y) || (!this.look.guns && (meNow.repairing === true || (this.consoleLive && this.shipConsole.isShown()))));
    const paidStep = this.houses.tavernStep;
    this.houses.tavernStep = false;
    const alpha = this.sim.update(lan ? seconds : oneStep || paidStep ? STEP_SECONDS : this.paused || (this.shipConsole.isShown() && !this.consoleLive) || this.windows.any('list', 'orders', 'menu', 'banner') || (this.houses.houseOpen() && !this.houses.dice.playing()) || this.panel.askingCode() || this.ended || asking ? 0 : seconds * (this.arena ? this.arenaMode.timeScale : this.soloRun * this.joystick.stickSlow()));
    this.perf.note(delta, performance.now() - simStart);
    this.consoleClock += seconds;
    if (this.shipConsole.isShown() && this.consoleClock >= 0.4) {
      this.consoleClock = 0;
      if (meNow && !meNow.sunk) this.shipConsole.refresh(shipCard(this.sim.world, meNow));
    }
    if (this.lan.lanClient) this.lan.followLan(seconds);
    if (this.arena) {
      this.arenaMode.pickFocus();
      if (this.sim.world.arena?.peace && !this.arenaMode.peaceShown) {
        this.arenaMode.peaceShown = true;
        this.arenaMode.showArenaResults();
      }
    }
    return alpha;
  }

  /** The zoom. Sailing: your zoom (keys, button, slider). Enemy near and auto zoom on: the largest whole step that shows both ships. The change is smoothed over ~0.25 s. */
  private stepZoom(seconds: number): void {
    const cam = this.cameras.main;
    this.spyglassLeft = Math.max(0, this.spyglassLeft - seconds);
    this.touch?.setSpyglass(this.spyglassLeft > 0);
    this.spyglass.update(this.spyglassLeft > 0, seconds, cam.width, cam.height);
    this.zoomGoal = this.spyglassLeft > 0 ? viewJson.spyglassZoom : this.chooseZoom();
    const k = 1 - Math.exp(-seconds / viewJson.zoomSmoothing);
    this.shownZoom += (this.zoomGoal - this.shownZoom) * k;
    if (Math.abs(this.zoomGoal - this.shownZoom) < 0.01) this.shownZoom = this.zoomGoal;
  }

  /** What happened in the last steps: the logs, the news for the captain, sounds and smoke. */
  private takeEvents(f: Frame): void {
    const { seconds, alpha, s, halfW, known, seeAll } = f;
    const events = this.sim.takeEvents();
    tallyM4(this.session.m4, events, this.sim.world.ships[this.focusIndex]?.id ?? this.myId);
    if (this.arena) this.arenaMode.recordArena(events, seconds);
    else if (this.started) this.session.recordBattle(events);
    if (!this.arena) this.feed.take(events); // AU2-5: counters, goal, messages, cards
    this.goals.stepGoal();
    // M4b step 5a: no smoke, flash, sound or balls of a ship you cannot see or hear (a shot reveals the shooter
    // within revealM, so this hides only far-off gunfire).
    const seenEvents = events.filter((e) => e.type !== 'gunFired' || shotSeen(known, this.sim.world, e.shipId, seeAll));
    this.juice.playJuice(seenEvents, halfW);
    this.cannonballs.play(seenEvents, s, this.sim.world.wind, (id) => this.ship(id)?.headingRad);
    this.cannonballs.burn(this.sim.world.ships.filter((sh, i) => (known[i]?.shown ?? true) && !sh.sunk), s, this.sim.world.wind, this.paused ? 0 : seconds); // ST-2
    this.cannonballs.update(this.sim.world.balls.filter((b) => shotSeen(known, this.sim.world, b.shipId, seeAll)), alpha * STEP_SECONDS, s, seconds);
  }

  /** The wakes, the fire buttons, the reload of the guns on a touch screen. */
  private stepGuns(f: OwnFrame): void {
    const { v, seconds, s, poses, known, myShip } = f;
    // Every ship that floats leaves a wake.
    const wakeShips = this.sim.world.ships.flatMap((ship, i) => {
      const pose = poses[i];
      const cls = SHIP_CLASSES[ship.shipClass];
      if (!pose || !cls || ship.sunk || !(known[i]?.shown ?? true)) return []; // (what is not seen leaves no wake on the screen)
      return [{ id: ship.id, x: pose.x, y: pose.y, headingRad: pose.headingRad, speed: ship.speed, length: cls.length, beam: cls.beam }];
    });
    this.wake.update(seconds, wakeShips, s);
    this.rings.visible = v.rangeRings;
    this.rings.labelsVisible = this.touch === null;
    // M4d-7: the fire buttons come back while a visible enemy is within 700 m (and for 4 s after).
    this.aim.restoreElevationWhenFired();
    this.aimNote.setVisible(this.time.now < this.aimNoteUntil).setPosition(Math.round(this.scale.width / 2), Math.round(this.scale.height * (this.touch ? 0.34 : 0.2)));
    const nearFoe = this.sim.world.ships.some((sh) => sh.id !== this.myId && !sh.sunk && sh.team !== myShip.team && !sh.abandoned && (this.knownIds.get(sh.id) ?? false) && Math.hypot(sh.x - myShip.x, sh.y - myShip.y) <= FIRE_BUTTONS_RANGE_M);
    if (nearFoe) this.aim.contactUntil = Math.max(this.aim.contactUntil, this.time.now + 4000);
    this.thumbs.stepScreen(myShip);
    if (this.touch) {
      const slot = ammoSlots(myShip).find((x) => x.loaded);
      this.touch.setFight(this.time.now < this.aim.contactUntil);
      this.touch.setReload(myShip.reloadPort, myShip.reloadStarboard, myShip.reloadBow ?? 0, myShip.reloadStern ?? 0, (SHIP_CLASSES[myShip.shipClass]?.sternGuns ?? 0) > 0, (SHIP_CLASSES[myShip.shipClass]?.bowGuns ?? 0) > 0);
      if (slot) this.touch.setShot(slot.type, slot.count);
    }
  }

  /** The aim, the course and the arcs round your ship. */
  private drawAim(f: OwnFrame): void {
    const { seconds, s, me, myShip } = f;
    this.rings.update(me.x, me.y, me.headingRad, s);
    const myParams = SHIP_CLASSES[myShip.shipClass];
    if (myParams) {
      this.aim.updateAimView(myShip, myParams, seconds);
      this.joystick.stepStick(myShip);
      this.course.stepCourse(myShip);
      this.stepUiLock();
      this.stepOrders(seconds);
      this.plates.stepToastFade();
      if (this.gunArcs) {
        const arcsOn = this.started && !this.arena && !myShip.sunk && !this.windows.any('chart', 'fight');
        // GH-1: shown while a manned gun loads, you aim, the slider or keys move the guns, a gun note shows, or a foe is near; 4 s after.
        const now = this.time.now;
        const marked = this.touch !== null && rangeMarkShown(now / 1000, this.elevMovedAt);
        const busy = gunsLoading(myShip, myParams) || marked || now < this.aimNoteUntil || now < this.aim.aimShowUntil || now < this.aim.contactUntil || now < this.gunPokeUntil;
        this.gunHudAlpha = stepGunHud(this.gunHud, { nowS: now / 1000, seconds, busy, blocked: !arcsOn || inSafeWater(myShip.x, myShip.y) }, viewJson.gunHud);
        if (this.gunHudAlpha > 0.01) this.gunArcs.update(myShip, myParams, myShip.x, myShip.y, s, this.sim.world.wind.strength, marked ? gunRange(myShip, myParams) : 0, 0.8 * this.gunHudAlpha);
        else this.gunArcs.clear();
      }
      this.neon.update(seconds, s);
      // M4-7: a chaser's diamond only when a foe is in its arc (the first look of a foe, not four sights at once).
      const hostile = this.sim.world.ships.filter((sh) => sh.team !== myShip.team && !sh.abandoned);
      const shown = (['bow', 'stern'] as const).filter((side) => foeInChaserArc(myShip, hostile, side, viewJson.chaserMarkerArcDeg, viewJson.chaserMarkerRangeM));
      this.markers2.setMateTarget(mateTarget(this.sim.world, myShip));
      this.markers2.update(myShip, myParams, s, this.sim.world.wind.strength, seconds, 0, shown, this.time.now < this.aim.aimShowUntil || hostile.some((sh) => !sh.sunk && Math.hypot(sh.x - myShip.x, sh.y - myShip.y) <= viewJson.sideMarkerRangeM), this.aim.fireMode === 'aimed');
    }
  }

  /** Which whole zoom step to show now. */
  /** M4f-1: the screen place (logical pixels) of a world place (metres), with the camera's turn. */
  toScreen(x: number, y: number, s: number): { x: number; y: number } {
    const cam = this.cameras.main;
    return worldToScreen({ x, y }, { x: (cam.scrollX + cam.width / 2) / s, y: (cam.scrollY + cam.height / 2) / s }, s, this.turn, cam.width, cam.height);
  }

  /** The opposite: the world place (metres) under a screen place. */
  toWorld(x: number, y: number, s: number): { x: number; y: number } {
    const cam = this.cameras.main;
    return screenToWorld({ x, y }, { x: (cam.scrollX + cam.width / 2) / s, y: (cam.scrollY + cam.height / 2) / s }, s, this.turn, cam.width, cam.height);
  }

  /**
   * M4f-1: sorts the new game objects between the two cameras (before drawing, when their scroll factor is known):
   * scroll factor 0 = the HUD, the UI camera; the rest = the sea, the main camera. The water has scroll factor 0 but belongs to the sea.
   * Texts of the sea (port names, "SOLD") are kept upright against the turn.
   */
  private sortObjects(): void {
    for (const go of this.newObjects.splice(0)) {
      if (!go.active) continue;
      const flow = go as Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.ScrollFactor;
      const sea = flow.scrollFactorX !== 0 || go.getData('world') === true;
      if (sea) this.uiCam.ignore(go);
      else this.cameras.main.ignore(go);
      if (sea && go instanceof Phaser.GameObjects.Text) this.seaTexts.push(go);
    }
    for (let i = this.seaTexts.length - 1; i >= 0; i--) {
      const t = this.seaTexts[i]!;
      if (!t.active) this.seaTexts.splice(i, 1);
      else t.setRotation(-this.turn);
    }
  }

  private chooseZoom(): number {
    const v = this.panel.values;
    const me = this.sim.world.ships[this.focusIndex];
    if (this.fightView()) return this.fightZoom ?? viewJson.fightCamera.zoom;
    if (this.touch && !this.arena) return v.zoom; // MOB-2: no enemy near: your own zoom
    if (!v.autoZoom || !me || this.arenaMode.freeView) return v.zoom;
    const seen = knownShips(this.sim.world, me.id, observerSeesAll(this.arena, v.botEyes));
    const others = this.sim.world.ships.filter((sh, i) => sh.id !== me.id && !sh.sunk && (seen[i]?.shown ?? true) && !neutralTo(this.sim.world, me, sh)); // (M4b step 3: the camera does not frame a ship you cannot see)
    const enemy = nearest(me, others);
    if (!enemy || Math.hypot(enemy.x - me.x, enemy.y - me.y) > viewJson.combatCameraRange) return v.zoom;
    const cam = this.cameras.main;
    return autoZoom(this.zoomGoal, viewJson.zoomSteps, me, enemy, {
      widthPx: cam.width,
      heightPx: cam.height,
      pixelsPerMetre: v.pixelsPerMetre,
      marginPx: viewJson.autoZoomMarginPx,
      spareToZoomInPx: viewJson.autoZoomSpareInPx,
      closeFightRange: v.closeFightRange,
      closeFightRangeSpare: viewJson.closeFightRangeSpare,
      turnRad: this.turn,
    });
  }

  /** Phone: the tuning gear sits see-through near the right edge, half over the lower edge of the minimap. */
  private placeGear(layout: PixelLayout): void {
    if (!this.touch || !this.panel) return;
    const map = hudLayout(layout.width, layout.height, true).minimap;
    this.panel.placeGear((map.y + map.h) * layout.cssZoom - GEAR_CSS_H / 2, 4);
  }

  /** The screen got a new logical size: resize the camera, water and buttons. */
  private onLayout(layout: PixelLayout): void {
    this.cameras.main.setSize(layout.width, layout.height);
    this.uiCam.setSize(layout.width, layout.height);
    // M4f-1: the water is as wide as the screen's diagonal, so a turned view has no empty corners.
    const side = Math.ceil(halfDiagonal(layout.width, layout.height) * 2) + 2;
    this.water.setSize(side, side);
    this.touch?.layout(layout.width, layout.height);
    this.hud.layout(layout.width, layout.height);
    this.arenaHud.layout(layout.width, layout.height);
    this.banner.layout(layout.width, layout.height);
    this.boardingUi.layout(layout.width, layout.height);
    this.boardScreen.layout(layout.width, layout.height);
    this.villageScreen.layout(layout.width, layout.height);
    this.announce.layout(layout.width, layout.height);
    this.arenaResults.layout(layout.width, layout.height);
    this.pauseMenu.layout(layout.width, layout.height);
    this.controls?.layout();
    this.languageWindow.layout();
    this.shipConsole.layout(layout.width, layout.height);
    const buttons = hudLayout(layout.width, layout.height, this.touch !== null).sound;
    this.chart.layout(layout.width, layout.height, buttons.y + buttons.h + 6);
    // Phone: the tuning gear, see-through, half over the lower edge of the minimap, near the right edge.
    this.placeGear(layout);
    this.minimap.layout(layout.width, layout.height);
  }

  hullPercent(): number {
    const me = this.ship(this.myId);
    return me && !me.sunk ? Math.round((100 * me.hull) / (SHIP_CLASSES[me.shipClass]?.hullPoints ?? me.hull)) : 0;
  }

  /** GN-1: a short word under the icon row. */
  say(words: string, good: boolean, ms: number): void {
    paint(this.aimNote, words, good ? '#9fe870' : '#ff9a7a');
    this.aimNoteUntil = this.time.now + ms;
  }

  /** HC-4: the screen rectangles of the windows, cards and messages that are up now (a click on them is never a click on the sea). */
  windowRects(): Rect[] {
    return [this.hullCard.bounds(), ...this.helmPad.bounds(), ...this.squad.bounds(), ...this.windows.bounds()].filter((r): r is Rect => r !== null); // ST-2, ST-3: the plates of the wounds and of the helm
  }

  /** AU2-4: every window of the scene, once. The order = whose turn it is when ESC is pressed. A new window: one line here. */
  private listWindows(): void {
    const card = (c: InfoCard, others: InfoCard[]): SeaWindow => ({ kind: 'card', isOpen: () => c.isOpen(), back: () => [c, ...others].forEach((x) => x.dismiss()), bounds: () => c.bounds() });
    const cards = [this.legendCard, this.legendStory, this.jobCard, this.mysticCard];
    this.windows.clear();
    this.windows.add(
      { kind: 'language', isOpen: () => this.languageWindow.isOpen(), back: () => this.languageWindow.hide() }, // L10N-1: it lies over everything
      { kind: 'menu', isOpen: () => !!this.touchMenu?.isOpen(), back: () => this.touchMenu?.close() }, // MOB-1
      ...cards.map((c) => card(c, cards)), // HC-5: ESC melts the cards away, all of them
      { kind: 'toast', isOpen: () => this.boardToast !== null && this.boardToast.until > this.time.now, back: () => this.plates.closeToast() }, // HC-5
      { kind: 'house', isOpen: () => this.houses.captainWindow.isOpen(), back: () => this.houses.captainWindow.back() }, // CR-2
      { kind: 'house', isOpen: () => this.houses.governor.isOpen(), back: () => this.houses.governor.back() }, // CR-3a
      { kind: 'house', isOpen: () => this.houses.shipyard.isOpen(), back: () => this.houses.shipyard.back() }, // SH-1
      { kind: 'house', isOpen: () => this.houses.tavern.isOpen(), back: () => this.houses.tavern.back() }, // TAV-1
      { kind: 'house', isOpen: () => this.houses.dice.isOpen() }, // FUN-1: the dice and the incident hear ESC themselves
      { kind: 'house', isOpen: () => this.houses.incident.isOpen() },
      { kind: 'house', isOpen: () => this.houses.shares.isOpen() }, // ECO-1b
      { kind: 'port', isOpen: () => this.houses.portCard.isOpen(), back: () => this.houses.portCard.close() },
      { kind: 'ship', isOpen: () => this.shipConsole.isShown(), back: () => this.toggleConsole() },
      { kind: 'list', isOpen: () => this.messages.windowOpen(), back: () => this.messages.closeWindow(), bounds: () => this.messages.bounds() },
      { kind: 'list', isOpen: () => this.roster.isExpanded(), back: () => this.roster.collapse() },
      { kind: 'target', isOpen: () => this.targetWindow.isOpen(), back: () => this.plates.closeTargetWindow(), bounds: () => this.targetWindow.bounds() },
      { kind: 'target', isOpen: () => this.squad.card.isOpen(), back: () => this.squad.card.close(), bounds: () => this.squad.card.bounds() }, // CR-4b
      { kind: 'orders', isOpen: () => this.ordersWindow.isOpen(), back: () => this.ordersWindow.close(), bounds: () => this.ordersWindow.bounds() },
      { kind: 'chart', isOpen: () => this.chart.isOpen(), back: () => this.chart.setOpen(false), bounds: () => this.chart.bounds() },
      { kind: 'alarm', isOpen: () => this.fights.defenceCard.isOpen(), back: () => this.fights.defenceCard.close(), bounds: () => this.fights.defenceCard.bounds() }, // FIX-2
      { kind: 'results', isOpen: () => this.arenaResults.isShown(), back: () => this.arenaResults.hide() },
      { kind: 'controls', isOpen: () => !!this.controls?.isOpen(), back: () => this.controls?.hide() }, // MOB-3
      { kind: 'fight', isOpen: () => this.boardScreen.isOpen() },
      { kind: 'fight', isOpen: () => this.villageScreen.isOpen() },
      { kind: 'banner', isOpen: () => this.banner.isShown() },
      { kind: 'pause', isOpen: () => this.pauseMenu.isShown(), bounds: () => this.pauseMenu.bounds() },
    );
  }

  /** SO-1: every frame: the window follows the chart; the ship's orders in the world are the ones you chose (a new battle, a LAN host that has not got them yet). */
  private stepOrders(seconds: number): void {
    if (this.ordersWindow.isOpen()) {
      if (!this.chart.isOpen() || this.arena) this.ordersWindow.close();
      else this.ordersWindow.show(this.scale.width, this.scale.height, this.touch !== null, this.orders, seconds, this.lan.lanOn());
    }
    if (this.ordersWindow.isOpen() && !this.lan.lanOn()) return; // Solo waits: the new orders go to the helmsman when the sheet is shut
    if (!this.started || this.arena || !this.ship(this.myId) || this.time.now - this.ordersSentAt < 1000 || sameOrders(ordersOf(this.sim.world, this.myId), this.orders)) return;
    this.ordersSentAt = this.time.now;
    this.sim.queueCommand({ type: 'setOrders', shipId: this.myId, orders: this.orders });
  }

  /** HC-4: every frame: when the last open window closes, the sea ignores clicks for a moment (a tap that closes a card must not steer). */
  private stepUiLock(): void {
    const open = this.windows.any('menu', 'chart', 'card', 'port', 'house', 'list', 'fight', 'ship', 'pause');
    if (this.uiWasOpen && !open) this.uiLockUntil = this.time.now + 300;
    this.uiWasOpen = open;
  }

  /** CR-4b: the six squares of the helmsman are up: the companion's button makes way. */
  helmPadOpen(): boolean {
    return this.helmPad.isOpen();
  }

  /** ST-3: the pad stands there in a fight, or while he is at work (UI-12; the keys work always). */
  stepHelmPad(me: ShipState, covered: boolean): void {
    const man = routeOf(this.sim.world, this.myId)?.man;
    const foe = this.signTarget === null ? undefined : this.ship(this.signTarget);
    const near = !!foe && Math.hypot(foe.x - me.x, foe.y - me.y) <= viewJson.helmPadM && canManoeuvre(this.sim.world, me, foe);
    const show = !covered && !me.sunk && (man !== undefined || (near && this.look.guns));
    const { width, height } = this.scale;
    this.helmPad.update(show ? helmPadLayout(width, height, this.touch !== null, hudLayout(width, height, this.touch !== null, this.hud.isShipOpen())) : null, man?.order ?? null);
  }
  routeAskedAt = -Infinity; // MOB-2: a hold on the sea asked to be repeated (a way from the chart is laid)
  mapBigUntil = 0; // MOB-2: the map of a touch screen is big until then
  fightZoom: number | null = null; // MOB-2: the zoom your fingers chose in this fight
  framed: number | null = null; // MOB-2: the enemy the camera frames with you

  /** MOB-2: the log tells what the fingers did to the helm and the screen (a phone's log is read later). */
  noteTouch(what: string): void {
    if (this.touch) this.session.battleLog.add(this.sim.world.tick * STEP_SECONDS, `TOUCH: ${what}`);
  }

  /** MOB-2: does the fight camera of a touch screen lead now? */
  fightView(): boolean {
    return this.touch !== null && !this.arena && !this.arenaMode.freeView && this.screenMode.mode === 'fight';
  }

  anyCardOpen(): boolean {
    return this.windows.any('card');
  }

  /** LS-8 (your test 19 Dec: the windows covered each other): one card at a time; a new one replaces the old (every message is also in the MESSAGES list). */
  openCard(card: InfoCard, o: InfoCardOptions): void {
    for (const c of [this.legendCard, this.legendStory, this.jobCard, this.mysticCard]) if (c !== card) c.hide();
    this.boardToast = null;
    card.show(this.scale.width, this.scale.height, o);
  }

  /** The whole legend of the Flying Dutchman, with the picture of her captain; he laughs when it opens. */
  openLegendStory(): void {
    this.openCard(this.legendStory, { title: 'THE FLYING DUTCHMAN', body: DUTCHMAN_LEGEND(LEGENDS.dutchman.graceS / 60, LEGENDS.dutchman.curseS / 60), seconds: 60, tall: true, art: this.textures.exists('dutchman_legend') ? 'dutchman_legend' : undefined });
    const me = this.ship(this.myId);
    if (me) this.sounds.play('dutchman-laugh', me.x, me.y, me, 400, 0.9, 0);
  }

  /** M4c-7 (your iPhone test): the end banner, the choice after a victory and the prize window cover the minimap (it hides and does not take taps). */
  endCardsShown(): boolean {
    return this.banner.isShown() || this.ended || this.choiceNote !== null || prizeWindowOf(this.sim.world, this.myId) !== undefined;
  }

  /** ESC or the touch "II" button (M3 step 7c): close the chart or the results first, else pause / resume. */
  onPauseKey(): void {
    if (this.windows.back()) return; // AU2-4: the order stands in listWindows()
    if (this.paused) this.setPaused(false);
    else if (!this.banner.isShown() && !this.ended) this.setPaused(true);
  }

  /** MOB-1: a window or a full screen has the place: no menu button, no round button, no short message. */
  screenTaken(): boolean {
    return this.windows.any('chart', 'orders', 'fight', 'port', 'house', 'list', 'ship') || this.endCardsShown();
  }

  // ---- MOB-5: the signs of the captains of one side in a LAN game (net/signs.ts, scenes/SignButton.ts).
  signButton: SignButton | null = null;
  signTarget: number | null = null;
  signsNow: { s: SeenSign; untilMs: number }[] = [];
  controls: ControlsWindow | null = null;
  private languageWindow!: LanguageWindow; // L10N-1

  /** M4f-2: the ship console (I, a click on the ship panel, a long press on a phone): what is aboard. Solo stops while it is open. */
  toggleConsole(): void {
    if (this.shipConsole.isShown()) {
      this.shipConsole.hide();
      return;
    }
    const me = this.ship(this.myId);
    if (!this.started || this.arena || !me || me.sunk || this.paused || this.ended || this.windows.any('fight')) return;
    this.roster.collapse(); // one window at a time: the card never opens behind GOALS or MESSAGES
    this.messages.closeWindow();
    this.shipConsole.show(shipCard(this.sim.world, me), this.touch !== null);
  }

  /** UI-11: the pause window, the menu of a touch screen and the a:A of the fight screens go round the three sizes of letters (view/letters.ts). */
  toggleTextSize(): void {
    setLetters(nextTextSize(letters()));
  }

  /** MOB-2: two fingers over the menu or the pause window: apart = larger letters, together = smaller. */
  setTextBig(by: number): void {
    if (by !== 0) setLetters(stepTextSize(letters(), by));
  }

  /** LS-3b: a tap on the sky dial: the ship's clock and the part of the day, as a message. */
  tellTime(): void {
    const world = this.sim.world;
    if (!world.daylight) return;
    const clock = dayClockS(world);
    const phase = phaseAt(clock);
    const names = { morning: 'MORNING', day: 'DAY', evening: 'EVENING', night: 'NIGHT' };
    const m = { title: 'SHIP CLOCK', line: `${clockWords(clock)}: ${names[phase]}`, good: true };
    this.boardToast = { toast: m, until: this.time.now + toastMs(3000) };
  }

  /** LS-2: light or put out your lanterns (key K, the lantern button). */
  toggleLanterns(): void {
    const me = this.arena ? undefined : this.ship(this.myId);
    if (!me || me.sunk || !this.sim.world.daylight) return;
    this.sim.queueCommand({ type: 'setLanterns', shipId: me.id, on: !lanternsLit(me) });
  }

  showPauseMenu(): void {
    const fight = this.fights.fightWindow(); // AU2-1a: over a fight only RESUME, SAVE LOG and the end: the other windows would lie under it
    const lines = this.session.pauseLines();
    this.pauseMenu.show({
      ...lines,
      head: [...this.session.pauseNote, ...(this.sim.world.easy ? [tr('RULES: CABIN BOY')] : []), ...lines.head],
      ...(this.sim.world.career ? { endLabel: tr('SAVE + QUIT') } : {}),
      diceLabel: fight || this.arena || this.touch !== null ? '' : tr('DICE'), // FUN-1
      rulesLabel: fight || !this.session.mayGoEasy() ? '' : this.session.easySure() ? tr('CABIN BOY FOR GOOD?') : tr('RULES: CAPTAIN'), // EASY-1
      captainLabel: fight || this.arena || this.touch !== null ? '' : tr('CAPTAIN'), // (MOB-1: a touch screen has him in the menu)
      settingsLabel: !fight && this.touch !== null && !this.arena ? tr('SETTINGS') : '',
      language: !fight && !this.arena, // L10N-1
      touch: this.touch !== null,
      textLabel: fight ? '' : tr(LETTER_WORDS[letters()]),
      fireLabel: fight || this.arena ? '' : this.touch !== null ? tr('CONTROLS') : this.aim.fireMode === 'aimed' ? tr('FIRE: AIMED') : tr('FIRE: SIDE'),
      clickLabel: fight || this.arena || this.touch !== null || this.aim.fireMode !== 'aimed' ? '' : this.course.clickMode === 'course' ? tr('CLICK: CTRL') : tr('CLICK: FIRE'),
    });
  }

  setPaused(on: boolean): void {
    const begins = on && !this.paused;
    this.paused = on;
    if (on) {
      this.showPauseMenu();
      if (begins) this.session.saveNow(); // AU2-1a: once; while the sea stands still there is nothing new to keep
    }
    else {
      this.pauseMenu.hide();
      this.session.pauseNote = [];
      this.controls?.hide();
      this.languageWindow.hide();
    }
  }

  /** One picture per ship of the world (the number of ships can change between duels). */
  rebuildShipImages(): void {
    for (const image of this.shipImages) image.destroy();
    for (const image of this.sailImages) image.destroy();
    for (const image of this.flagImages) image.destroy();
    this.shipImages = this.sim.world.ships.map((ship) => {
      const owner = ship.id === this.myId ? 'player' : 'enemy';
      return this.add.image(0, 0, `box-${ship.shipClass}-${owner}`).setDepth(2);
    });
    // D78: a second picture per ship, just above the hull, with the cloth only. Hidden until it has a sheet.
    this.sailImages = this.sim.world.ships.map((ship) => this.add.image(0, 0, `box-${ship.shipClass}-enemy`).setDepth(2.01).setVisible(false));
    this.flagImages = this.sim.world.ships.map((ship) => this.add.image(0, 0, `box-${ship.shipClass}-enemy`).setDepth(2.02).setVisible(false));
  }

  // ---------------------------------------------------------------- the auto-bot arena (M3 step 2)

  /** MP-12b (F12): from a LAN page the arena or a Solo battle opens in a new tab; this page stays in the host's game. */
  private openSoloTab(arena: boolean): void {
    try {
      handOffUnlock(window.localStorage, dayKey(new Date()), Date.now());
    } catch {
      // no storage: the new tab asks for the code
    }
    const tab = window.open(soloAddress(window.location.href, arena), '_blank');
    this.session.battleLog?.add(worldSeconds(this.sim.world), `LAN: ${arena ? 'the arena' : 'a Solo battle'} ${tab ? 'opened in a new tab' : 'could not open a new tab (the browser blocked it)'}; this page stays in the LAN game`);
  }

  ship(id: number): ShipState | undefined {
    return this.sim.world.ships.find((s) => s.id === id);
  }

  /** A 64x64 tile of blue water with a few light wave marks. */
  private makeWaterTexture(): void {
    const g = this.make.graphics(new Phaser.Math.Vector2(0, 0), false);
    g.fillStyle(0x1d5b8f, 1);
    g.fillRect(0, 0, 64, 64);
    g.fillStyle(0x3a86b9, 1);
    g.fillRect(6, 10, 12, 2);
    g.fillRect(40, 22, 14, 2);
    g.fillRect(18, 40, 12, 2);
    g.fillRect(48, 54, 12, 2);
    g.generateTexture('water', 64, 64);
    g.destroy();
  }
}
