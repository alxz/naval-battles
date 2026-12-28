import { STEPS_PER_MINUTE, STEPS_PER_SECOND, STEP_SECONDS, onTheSecond, worldSeconds } from '../sim/time';
import { loadableAmmo } from '../sim/ammo';
import { ABANDONED, seaCause } from '../sim/causes';
import { villageGunSpots, villageOfOwner } from '../sim/villageGuns';
import { crewShare, sailShare } from '../sim/condition';
import { ammoSlots } from '../view/ammoIcons';
import { nextAmmo } from '../view/ammoLabel';
import { PORTS, inSafeWater } from '../sim/port';
import { protectedByPort, safePortIndex } from '../sim/law';
import { Fog } from './Fog';
import { Christmas } from './Christmas';
import { isChristmasNow, xmasShipIds } from '../view/season';
import { Spyglass } from './Spyglass';
import { PortMarks } from './PortMarks';
import { Lighthouses } from './Lighthouses';
import { PortTowns } from './PortTowns';
import { EconomyWindow } from './EconomyWindow';
import { restartServer } from '../net/restartServer';
import { economyReport } from '../view/economyReport';
import { ShipBars } from './ShipBars';
import type { ShipLabel } from './ShipBars';
import { RAKE_COLOUR, rakeCry, rakeNow, rakeWords } from '../view/rakeView';
import { characterOf } from '../sim/character';
import { rakeFrom } from '../sim/rake';
import { battleName, isWanted, shipLabel } from '../view/wanted';
import { m4FinalLines, m4TallyLines, newM4Tally, shipM4Tag, tallyM4 } from '../view/m4Status';
import { forgetShip, newRosterMemory, updateRosterMemory } from '../view/roster';
import { onAimSea, onSea, PinchTracker } from '../view/pinch';
import { fightShift, framedFoe } from '../view/fightCamera';
import { bosunFires, clampLength, dragShift, knobAt, nextTarget, stickState, stickWord } from '../view/fireStick';
import { touchSetup } from '../view/touchSetup';
import { FireStick } from './FireStick';
import { ControlsWindow } from './ControlsWindow';
import { shotClear } from '../sim/bot';
import { friendOnLine } from '../sim/fireLine';
import type { AimPlan } from '../sim/aim';
import { holdDoes, tapDoes } from '../view/touchHelm';
import { appearAt, arenaSaleAlpha, saleAlpha, saleDone } from '../view/saleFade';
import { aimBearingRel, aimSpread, batteryOrigin, leadShareOf, maxRangeM, planAimedFire, settleStep } from '../sim/aim';
import { COURSE_PRESS_SECONDS, COURSE_PRESS_SLOP_PX, DOUBLE_TAP_SECONDS, DoubleTap, FIRE_BUTTONS_RANGE_M, AIM_OVERSHOOT, SEA_TAP_SHOW_SECONDS, seaTapAction, shipUnder, sideToward } from '../view/doubleTap';
import { elevationForRange } from '../view/strips';
import { GunArcs } from './GunArcs';
import { rangeMarkShown } from '../view/gunArcs';
import { gunsLoading, newGunHud, stepGunHud } from '../view/gunHud';
import { agroundHint, boardHint, boatHint, boardingBar, boardingToast, choiceForKey, choiceNote as makeChoiceNote, plunderWindow } from '../view/boardingUi';
import type { BoardHint } from '../view/boardingUi';
import { stepMessageSize } from '../view/messageSize';
import type { ChoiceNote, ShipToast } from '../view/boardingUi';
import { Announce } from './Announce';
import { isHuman, sideOfCaptain, captainOf } from '../sim/captains';
import { goalOf, pointsTable } from '../sim/captainGoals';
import { chooseGoal, goalBannerWord, goalLine, goldOfEvent, noteArrived, noteCarry, noteCaptured, noteGold, noteLost, noteSunk, noteTime, noteRescue, noteVillage, noteDug } from '../view/goal';
import { contractOf, dropCost, huntName } from '../sim/contracts';
import { whereWords } from '../view/placeWords';
import { contactOf } from '../sim/perception';
import { goalsPage, wardWords } from '../view/goalsPage';
import { taskPins } from '../view/jobPins';
import type { TaskPin } from '../view/jobPins';
import { CHARACTER_LEVEL, classWords, pickTarget, targetAsk, targetRows } from '../view/targetInfo';
import type { TargetFacts } from '../view/targetInfo';
import { TargetWindow } from './TargetWindow';
import { BoardPainter } from './BoardPainter';
import { WoundBar } from './WoundBar';
import { HelmPad } from './HelmPad';
import { HELM_KEYS, HELM_ORDERS, helmPadLayout, manoeuvreNews } from '../view/helmPad';
import type { HelmOrder } from '../view/helmPad';
import { nextWound, woundCry, woundList, woundRow } from '../view/woundView';
import { OrdersWindow } from './OrdersWindow';
import { loadOrders, sameOrders, saveOrders } from '../view/ordersTable';
import { ordersOf } from '../sim/orders';
import { TaskPins } from './TaskPins';
import { caravanMarkOf } from '../sim/convoy';
import { markColour, markTag } from '../view/caravanMark';
import { applySide, friendEnemyFor, navyNationFor, sideLine } from '../sim/sides';
import type { PlayerSide } from '../sim/sides';
import { isMission } from '../sim/missions';
import { isOrder } from '../sim/governorJobs';
import type { ContractKind } from '../sim/types';
import { missionDone, missionTaken, jobNews, orderLost } from '../view/missionWords';
import { neutralTo, newLifePort, startCareer } from '../sim/career';
import { CAREER_IN_FILE, CAREER_NOT_SAVED, careerFileName, careerStore, loadCareer, standingMessage, witnessPins } from '../view/careerView';
import type { Nation as SimNation } from '../sim/nation';
import type { GoalState } from '../view/goal';
import { Roster } from './Roster';
import { Messages } from './Messages';
import { TopPanel } from './TopPanel';
import { AmmoMenu } from './AmmoMenu';
import { Strips } from './Strips';
import { gunNotches } from '../view/strips';
import { MessageLog, goalsButton, goalsIconPc, PAPER_W_PC, starIcon } from '../view/messageLog';
import { HelmNotes } from './HelmNotes';
import { autoNote, bosunNote, newBosunMemory } from '../view/helmNotes';
import { effectiveSoloSpeed, nextSoloSpeed, somebodyInView } from '../view/soloSpeed';
import { canManoeuvre } from '../sim/manoeuvre';
import { routeOf, routeTacking, withPoint } from '../sim/autopilot';
import { clipPolyline, routePolyline } from '../view/routePath';
import { infoButtonSpot, portHitIndex } from '../view/portHit';
import { nationFor } from '../view/flags';
import { PerfMeter } from '../view/perfMeter';
import type { FlagKey, Nation } from '../view/flags';
import Phaser from 'phaser';
import viewJson from '../data/view.json';
import { sailPedal } from '../view/sailPedal';
import { bearingDegToHeadingRad, headingRadToBearingDeg } from '../sim/angles';
import { AMMO, DAMAGE, FRIEND_FIRE, ISLANDS, NET, SHIP_CLASSES } from '../sim/data';
import { touchesLand } from '../sim/land';
import { openWaterSpot } from '../sim/spawn';
import { respawnSpot, soloStartSpot, seaHeading } from '../view/respawn';
import { Simulation } from '../sim/simulation';
import type { SimulationLike } from '../sim/simulation';
import { LanClient } from '../net/lanClient';
import { backWords, clearAway, LINE, lineStep, markAway, sameBerth, takeAway } from '../net/lineWatch';
import type { Berth } from '../net/lineWatch';
import { VillageScreen } from './VillageScreen';
import { NO_VILLAGES, VillageMarks } from './VillageMarks';
import { assaultView } from '../view/assaultView';
import { defenceView } from '../view/defenceView';
import { homeView } from '../view/homeView';
import { DefenceCard } from './DefenceCard';
import { wallsView } from '../view/wallsView';
import { chartVillages, hintVillageId, villageHint, villageToast, spectatorVillages } from '../view/villageUi';
import { VILLAGE_SITES, villageGunCount } from '../sim/villages';

/** VIL-2: the piers of the villages (landing end and shore end), in the order of world.villages. */
export const TOAST_FADE_MIN = 0.65;
/** The jobs told in a card of their own: MIS-1 and CR-3b. */
const isSpecial = (kind: ContractKind): boolean => isMission(kind) || isOrder(kind);
const VILLAGE_PIERS = VILLAGE_SITES.map((s) => ({ x: s.pierX, y: s.pierY, rootX: s.rootX ?? s.pierX, rootY: s.rootY ?? s.pierY }));
import { devUnlocked, handOffUnlock, soloAddress } from '../view/devUnlock';
import { dayKey } from '../view/arenaCode';
import { LanTools } from './LanTools';
import { ActionButton } from './ActionButton';
import { ShortLine } from './ShortLine';
import { SignButton } from './SignButton';
import { matesOf, SIGN_WORDS, signShip } from '../net/signs';
import type { SeenSign } from '../net/signs';
import { TouchMenu } from './TouchMenu';
import { PORT_ACTION, actionWord } from '../view/actionWord';
import type { ActionWord } from '../view/actionWord';
import { newScreenMode, screenLook, stepScreenMode } from '../view/screenMode';
import type { ScreenLook } from '../view/screenMode';
import { shownInFight, shownWhole } from '../view/shortMessage';
import type { MenuId } from '../view/touchMenu';
import { isSideChoice } from '../net/sideChoice';
import type { SideChoice } from '../net/sideChoice';
import { LobbyPanel } from './LobbyPanel';
import { lobbyView } from '../view/lobbyView';
import type { RemoteSimulation } from '../net/remoteSimulation';
import { circleRudder } from '../sim/circle';
import type { Circle } from '../sim/circle';
import { sailingInfo } from '../sim/step';
import { GUNS } from '../sim/data';
import { batteryReloadSeconds, gunPosition, gunsOn, predictLanding, reloadLeft } from '../sim/guns';
import { foeInChaserArc, turnAbout } from '../view/chaserAim';
import type { ShipParams, ShipState, Side, SimEvent, World } from '../sim/types';
import { ENEMY_CLASS_WEIGHTS, createWorld, enemiesFor } from '../sim/world';
import { FLEET, launchFleet } from '../sim/fleet';
import { shipCard } from '../view/shipConsole';
import { keepInvite, keptInvite, playerKey } from '../view/playerKey';
import { ARENA_LOG_KEY, BATTLE_LOG_KEY, SAVE_EVERY_SECONDS, battleText, browserStorage, clearSession, keepLasting, keepText, lastBattleStore, lastingStorage, loadLast, loadSession } from '../view/sessionSave';
import type { SessionSnapshot } from '../view/sessionSave';
import { ShipConsole } from './ShipConsole';

/** M3 step 7d: a trader this far from you has got away (the battle can end without it). */
const TRADER_GONE_M = 1500;

import { autoZoom } from '../view/autoZoom';
import { SettingsKeeper, USUAL_VOLUME } from '../view/settings';
import { discover, forget, movePoint, newChart, putBack, updateSightings } from '../view/chart';
import { wheelAction } from '../view/wheelZoom';
import { RENEGADE } from '../sim/renegade';
import { falseFlagFor } from '../sim/nation';
import { flagSeen, knownShips, observerSeesAll, shotSeen } from '../view/knownShips';
import { makeFog } from '../sim/fog';
import { speedScaleFor, wreckAlpha, wreckGone } from '../view/wreck';
import { GEAR_CSS_H, actionButton, cornerTools, crossRects, hudLayout, isCompact, menuButton, messageStrip, signRects, stickRects, touchButtonRects } from '../view/hudLayout';
import type { Rect } from '../view/hudLayout';
import type { ChartState } from '../view/chart';
import { leadOffset, nearest, smoothToward } from '../view/combatCamera';
import type { Point } from '../view/combatCamera';
import type { PixelLayout } from '../view/pixelLayout';
import { Cannonballs } from './Cannonballs';
import { EdgeMarkers } from './EdgeMarkers';
import type { Contact } from './EdgeMarkers';
import { Banner } from './Banner';
import { BoardingUi } from './BoardingUi';
import type { PrizeChoice } from '../sim/types';
import { Chart } from './Chart';
import { Minimap } from './Minimap';
import { Sounds, loadSounds } from './Sounds';
import { Hud, debugLines } from './Hud';
import { makeHudIcons } from './icons';
import { Islands, loadIslandPictures } from './Islands';
import { LandingMarkers } from './LandingMarkers';
import { Auction } from './Auction';
import { LifeboatView } from './LifeboatView';
import { startDaylight } from '../sim/daylight';
import { FindsView } from './FindsView';
import { TreasureView } from './TreasureView';
import { NightView } from './NightView';
import { WeatherView } from './WeatherView';
import { enterMessage, weatherMessage } from '../view/weather';
import { DUTCHMAN_LEGEND, legendMarks, legendMessage } from '../view/legendUi';
import { LEGENDS } from '../sim/legends';
import { LegendView, loadDutchmanSheets } from './LegendView';
import { MythView } from './MythView';
import { HydraView } from './HydraView';
import { beastParts } from '../view/hydraShape';
import { songAt } from '../sim/sirens';
import { allHands } from '../sim/aboard';
import { mythMessage, mythNear } from '../view/myths';
import { NeonFx } from './NeonFx';
import { InfoCard } from './InfoCard';
import { LONG_PRESS_SECONDS } from '../view/ammoMenu';
import { clickIntent, loadClickMode, saveClickMode } from '../view/clickIntent';
import type { ClickIntent, ClickMode, ClickTarget } from '../view/clickIntent';
import type { InfoCardOptions } from './InfoCard';
import { directionFrame } from '../view/shipFrame';
import { clockWords, phaseMessage } from '../view/night';
import { toastMs } from '../view/toasts';
import { DAYLIGHT, dayClockS, dayNumber, lanternsLit, lightNow, phaseAt } from '../sim/daylight';
import { gazette } from '../view/gazette';
import type { Gazette } from '../view/gazette';
import { cellAt, spoutNear, startWeather, windAt } from '../sim/weather';
import { findMessage, knownFinds, relativeWords } from '../view/finds';
import { digBoardHint, treasureMarks, treasureMessage } from '../view/treasureUi';
import { BoardScreen } from './BoardScreen';
import { loadBoardArt } from './BoardStage';
import { loadVillageField } from './AssaultField';
import { shownNation } from '../sim/nation';
import { boardingOf } from '../sim/boarding';
import { RangeRings } from './RangeRings';
import { ScreenFit } from './ScreenFit';
import { loadCannonSheets } from './CannonArt';
import { loadShipSheets, makeShipTextures, showShip, showSails } from './ShipArt';
import { sailTint } from '../view/sailColour';
import { TouchControls } from './TouchControls';
import { TuningPanel, releaseFocus } from './TuningPanel';
import { Wake } from './Wake';
import { screenToWorld, turnAngle, worldToScreen, halfDiagonal } from '../view/worldTurn';
import { setWorldTurns, worldTurns } from '../view/turnMode';
import { PortCard } from './PortCard';
import { portCardView, portInView, portNear, portPoor, shipsAt } from '../view/portCard';
import { ShipyardWindow } from './ShipyardWindow';
import { refitMessage, shipyardView } from '../view/shipyard';
import type { LevelsView } from '../view/levels';
import { captainMessage, captainView } from '../view/captain';
import { CAPTAIN_SKILLS, freePoints, learningPlace } from '../sim/captain';
import { REFIT_PLACES } from '../sim/refit';
import { LevelsWindow } from './LevelsWindow';
import { IncidentCard } from './IncidentCard';
import { DiceWindow } from './DiceWindow';
import { aboardMessage, errandPins, incidentView } from '../view/aboard';
import { NO_DICE, diceMessage } from '../view/dice';
import { diceProblem, gameOf } from '../sim/dice';
import { dropWords, nameMessage } from '../view/goodName';
import { dealOf, governorMessage, governorView, peaceHere } from '../view/governor';
import { hostsOf } from '../sim/governor';
import { CaptainStar } from './CaptainStar';
import { TavernWindow } from './TavernWindow';
import { rumourText, tavernView } from '../view/tavern';
import type { TavernView } from '../view/tavern';
import { houseOf, rumoursOf, tavernNight } from '../sim/tavern';
import type { CardView } from '../view/portCard';
import mapPicture from '../data/mapPicture.json';
import { LETTER_WORDS, letters, onLetters, setLetters } from '../view/letters';
import { TEXT_SIZE_LABELS, nextTextSize, stepTextSize } from '../view/textSize';
import { ArenaHud } from './ArenaHud';
import { ArenaResults } from './ArenaResults';
import { PauseMenu } from './PauseMenu';
import { skillsText } from '../sim/skills';
import { arenaLines, battleLines, battleVerdict, endWords } from '../view/pauseStats';
import type { PauseText } from '../view/pauseStats';
import type { BattleShipRow } from '../view/pauseStats';
import { TurnDevice } from './TurnDevice';
import { isPortraitTouch } from '../view/pixelLayout';
import { arenaResults } from '../view/arenaResults';
import { ARENA, createArenaWorld } from '../sim/arena';
import { ArenaLog, calledShip, clock, headerLines, placeText, setLogYou, who } from '../view/arenaLog';
import type { PortStats } from '../view/portStats';
import { paint, textStyle } from './text';
import { prizeWindowOf } from '../sim/captains';

/** MP-1 (D107): the ship of the captain at this screen in Solo (the LAN client gets its own from the host in MP-3). */
const SOLO_SHIP_ID = 1;
const TARGET_ID = 2;
const SAIL_STEP = 0.25; // W / S change the sails by 25% per key press
const MAX_FRAME_SECONDS = 0.25; // ignore longer pauses (e.g. after a tab switch)

type KeyMap = Record<'N' | 'W' | 'A' | 'S' | 'D' | 'Z' | 'X' | 'SHIFT' | 'CTRL' | 'Q' | 'E' | 'R' | 'F' | 'G' | 'H' | 'I' | 'J' | 'M' | 'O' | 'Y' | 'V' | 'T' | 'L' | 'B' | 'C' | 'U' | 'P' | 'K' | 'SPACE', Phaser.Input.Keyboard.Key>;

/** The auto-bot arena (M3 step 2): time speeds, how fast the free view moves (screen px per second), where the log is kept. */
const ARENA_SPEEDS = [1, 2, 4, 8];
const FREE_VIEW_PX_PER_SECOND = 500;
/** The arena: the pointer must move this far (logical px) before the view leaves the ships. */
const DRAG_START_PX = 8;
// HC-1: the course cursor: a small ship's wheel (SVG), its hot spot in the middle
const COURSE_CURSOR = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><g fill="none" stroke="#0b2233" stroke-width="4"><circle cx="12" cy="12" r="6"/><path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19"/></g><g fill="none" stroke="#e8d49a" stroke-width="2"><circle cx="12" cy="12" r="6"/><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/></g></svg>')}") 12 12, pointer`;
const MYSTIC_EVENTS: ReadonlySet<string> = new Set(['dutchmanBorn', 'dutchmanMet', 'dutchmanSunk', 'dutchmanCurse', 'curseEnded', 'ghostBorn', 'ghostDestroyed', 'krakenBorn', 'krakenGrab', 'krakenSlain', 'hydraSlain']); // LS-8
const AIM_TOUCH_MS = 5000; // GN-2: a tapped aim stays this long
const AIM_HIT_PX = 56; // GN-2: a tap this close to the aim fires
/** UI-6: what the card knows of each town's picture (data/mapPicture.json). */
const TOWN_INFO = new Map<string, { size: string; fort: boolean; tower: boolean; houses: number }>(
  (mapPicture.towns ?? []).filter((t) => !t.village).map((t) => [t.port, { size: t.size, fort: !!(t as { fort?: unknown }).fort, tower: !!(t as { tower?: unknown }).tower, houses: t.houses.length }]),
);

/** AU2-1a: no room for the career: how often it is said, and how long a file just given counts as saved (steps). */
const NO_ROOM_EVERY_MS = 180000;
const FILED_TICKS = STEPS_PER_MINUTE;

/** Juice (M2 step 6): how long a hit ship flashes white, and how the view shakes (ms, share of the view). */
const HIT_FLASH_SECONDS = 0.1;
const SHAKE_MY_HIT = { ms: 170, intensity: 0.006 };
const SHAKE_MY_GUN = { ms: 70, intensity: 0.0015 };
const SHAKE_SINK = { ms: 320, intensity: 0.004 };

/**
 * Keys for the guns up / down: "+" and "-" on the main keyboard and on the number pad.
 * Browsers disagree on the codes of the main keys (Chrome/Safari 187/189, Firefox 61/173), so we take both.
 */
const RAISE_KEY_CODES = [187, 61, 107];
const LOWER_KEY_CODES = [189, 173, 109];

const ELEVATION_DEG_PER_SECOND = 4; // + / - held (the bot uses the same rate, data/bots.json)
const START_BOT_DISTANCE = 400; // metres, to windward (the panel button "put 400 m upwind")
const SHAKE_COLLISION = { ms: 260, intensity: 0.009 };

/**
 * The sea, set up for the M1 scale test (plan section 4.1, decision O3).
 * This scene only does three things:
 *  1. reads the keys and turns them into commands,
 *  2. asks the simulation to move on in time,
 *  3. draws what the simulation says, with the sizes set in the tuning panel.
 * All the rules live in `sim/`.
 */
/** M4d-8 (B7): logical heights up to this are a phone (240); a tablet is 400. */
const PHONE_HEIGHT_MAX = 300;

export class SeaScene extends Phaser.Scene {
  /** MP-1 (D107): the ship this screen steers and shows as "you" (was the module constant PLAYER_ID). */
  private myId = SOLO_SHIP_ID;
  /** MP-2: Solo with the LAN rules (URL ?net or the Tuning switch): the sea never stops, windows close by timers. */
  private netTest = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('net');
  /** MP-2: the world tick when your sunk ship gets a new sloop (LAN rules), or -1. */
  private respawnTick = -1;
  private sim!: SimulationLike;
  /** MP-3: the LAN game (URL ?join): the world comes from the host. null = Solo or the arena. */
  private lanClient: LanClient | null = null;
  private lanTools: LanTools | null = null; // MP-9: the corner menu (LOGS, SEND LOG, NEW SEA) of a joined LAN client
  private lanLogSendClock = 0; // MP-9: seconds since the log went to the host
  private lanPanel: LobbyPanel | null = null; // MP-4: the lobby (name box, players, START) until the game begins
  private lanHost = ''; // address:port of the host
  private lanReady = false; // the host has welcomed us and sent a world
  private lanNote: Phaser.GameObjects.Text | null = null;
  private lanFrames = 0;
  private lanWorstFrame = 0;
  private lanSlowFrames = 0;
  private lanLogClock = 0; // real seconds since the last LAN line in the battle log
  private readonly settings = new SettingsKeeper(); // SET-1: sound, zoom, Christmas, how the men are posted: kept in the browser
  private settingsClock = 0;
  private screenFit!: ScreenFit;
  private panel!: TuningPanel;
  private shipImages: Phaser.GameObjects.Image[] = [];
  private sailImages: Phaser.GameObjects.Image[] = []; // D78: the cloth layer over each ship's picture
  private water!: Phaser.GameObjects.TileSprite;
  private wake!: Wake;
  /** M4f-1: the camera that draws the HUD (it never turns); the main camera draws the sea and turns with your ship. */
  private uiCam!: Phaser.Cameras.Scene2D.Camera;
  private readonly newObjects: Phaser.GameObjects.GameObject[] = [];
  /** M4f-1: how far the main camera is turned now (radians, clockwise; 0 = the old look). */
  private turn = 0;
  private readonly seaTexts: Phaser.GameObjects.Text[] = [];
  private islands!: Islands;
  private cannonballs!: Cannonballs;
  private markers2!: LandingMarkers;
  private neon!: NeonFx; // LS-7b: neon sparks and bursts of the Flying Dutchman
  private mysticCard!: InfoCard; // LS-8: the Dutchman's curse, the Drowned, the kraken: neon cards
  private jobCard!: InfoCard; // LS-7b: a card in the middle: job taken / done / lost, the curse
  private lifeboats!: LifeboatView; // M4-11b: the survivors' boats
  private finds!: FindsView; // LS-1: finds at sea
  private treasureView!: TreasureView; // LS-4: the X, the dig, the wreck, the cove
  private night!: NightView; // LS-2: the night on the screen
  private weatherView!: WeatherView; // LS-3
  private legendView!: LegendView; // LS-5
  private songAgainAt = 0;
  private hydraView!: HydraView; // HYD-1
  private mythView!: MythView; // FUN-2: the sirens, St Elmo's fire
  private legendCard!: InfoCard; // LS-7: the Dutchman's picture with the lookout's and the bosun's words
  private legendStory!: InfoCard; // LS-7: the legend of the Flying Dutchman, over the card (a tap on her name)
  private lastWeather: string | null = null; // LS-3: the cell your ship was in last frame
  private spoutsTold = new Set<number>(); // LS-3: waterspouts you were warned of
  private auction!: Auction; // M4-12 (D100): the sale of a prize at a port
  private elevationDeg = 5; // what the keys ask for; sent as a command when it changes
  private rings!: RangeRings;
  private markers!: EdgeMarkers;
  private hud!: Hud;
  private banner!: Banner;
  private arenaResults!: ArenaResults;
  private sailHeld = 0; // seconds a sail key has been held (gas pedal)
  private sailHeldLevel: number | null = null;
  private pauseMenu!: PauseMenu; // M3 step 7c: ESC
  private shipConsole!: ShipConsole; // M4f-2: what is aboard (I)
  private paused = false;
  private ended = false; // M3 step 7c: a battle stopped with END GAME stays still under its banner
  private turnDevice!: TurnDevice;
  private peaceShown = false; // the results open by themselves once, when the arena reaches peace
  private chart!: Chart;
  private minimap!: Minimap;
  private portMarks!: PortMarks;
  private portTowns!: PortTowns;
  private lighthouses!: Lighthouses;
  private portNotesOn = false; // 3t: are the counters shown under the port names
  private economyWindow!: EconomyWindow; // E1-4: P or the gears item
  private tavern!: TavernWindow; // TAV-1: the room over the whole screen
  private governor!: LevelsWindow; // CR-3a: the governor of the port, the Dutch agent, the chief of the Brotherhood
  private governorHost = ''; // who of them
  private incident!: IncidentCard; // FUN-1: something small happens on board
  private dice!: DiceWindow; // FUN-1: the dice game of the crew
  private captainWindow!: LevelsWindow; // CR-2: the free captain's skills
  private captainFrom = -1; // UI-10: the port card he came from
  private captainStar!: CaptainStar;
  private captainPage = 'skills'; // REP-1: ... or 'name'
  private shipyard!: ShipyardWindow; // SH-1: the shipyard of the port, a window like the tavern
  private tavernStep = false; // ... Solo stands still under it: one step for what you paid for
  private portCard!: PortCard; // UI-6: the port card (a tap on a name or a ring, the (i) button, U)
  private weatherFailed = false; // HC-5
  private toastSlot: 'top' | 'bottom' = 'top'; // HC-5
  private slotHoldUntil = 0;
  private toastFading: { toast: ShipToast; left: number } | null = null; // HC-5: a closed message melts for 0.3 s
  private chase: { id: number; sentAt: number; lastAt: number } | null = null; // HC-5: following an enemy ship (client side: a new course every half second)
  private modHeld = false; // HC-4: CTRL or, on a Mac, the Command key is held (a course by click)
  private toastFade = 1; // HC-4: 1 = the message is solid, less = something to shoot at stands under it
  private uiLockUntil = 0; // HC-4
  private uiWasOpen = false;
  private ringDown: { x: number; y: number } | null = null; // UI-6: where a press began (a tap on a port's ring is a press and a release in one place)
  private infoPort = -1; // UI-6: the port the (i) button opens
  private shipBars!: ShipBars;
  private fog!: Fog;
  private xmas!: Christmas;
  private xmasKey = '';
  private xmasShips = new Set<number>();
  private escKey!: Phaser.Input.Keyboard.Key;
  private started = false; // false until the first duel has been set up
  private chartState: ChartState = newChart(ISLANDS); // what you have seen so far (view/chart.ts)
  private sounds!: Sounds;
  private hitFlash: number[] = []; // seconds of white flash left, per ship index
  private enterKey!: Phaser.Input.Keyboard.Key;
  private boardToast: { toast: ShipToast; until: number } | null = null; // M4-6: a message near your ship (boarding repelled ...)
  private readonly pinch = new PinchTracker();
  private readonly doubleTap = new DoubleTap(); // M4d-6
  private fireMode: 'aimed' | 'broadside' = 'aimed'; // GN-1: AIMED (a click aims the guns, the default) or BROADSIDE (the old way: a whole side at once)
  private aimNote!: Phaser.GameObjects.Text; // GN-1: a short word under the icon row: OUT OF ARC, RELOADING, AIMED FIRE ...
  private aimNoteUntil = 0;
  // GN-2: the aim. PC: while SHIFT is held the cross follows the mouse; touch: a first tap sets it for AIM_TOUCH_MS, a second tap on it fires.
  private aimTouch: { wx: number; wy: number; targetId: number | null; since: number; until: number } | null = null;
  /** GN-3: the guns settling on the current aim (PC: SHIFT held; touch: the tapped aim): 0..1 by `settleStep`, and the aim's last bearing from the bow. */
  private aimK = 0;
  /** HC-1 (your idea 20 Dec): a click on the sea steers (course) or fires (GN); kept in the browser. */
  private clickMode: ClickMode = loadClickMode();
  /** HC-1: a course waits a double-click's time (the second click of a double fires and cancels it). */
  private pendingCourse: { at: number; headingRad: number; x: number; y: number } | null = null;
  private cursorNow = '';
  private seaPress: { x: number; y: number; at: number } | null = null; // HC-6: a finger held on free sea = a course (phone)
  private shipPress: { x: number; y: number; at: number } | null = null; // GN-2d: a finger held on your own ship (the shot menu)
  private aimRel: number | null = null;
  private aimLockPc: number | null = null; // GN-3: PC: the enemy ship under the cursor while SHIFT is held (the aim follows it)
  private restoreElevation: { manualDeg: number; aimDeg: number; tick: number } | null = null; // M4d-8 (A2)
  private aimLogged = 0; // VIL 3: how many LAN shots wrote an AIM line
  private aimShowUntil = 0; // UI 4: until when the side aim crosses show after a double tap on the sea (scene clock, ms)
  private contactUntil = 0; // M4d-7: until when the fire buttons show (scene clock, ms)
  private knownIds = new Map<number, boolean>(); // M4d-6: which ships the player's ship sees (this frame)
  private backspaceKey?: Phaser.Input.Keyboard.Key;
  private choiceKeys: Phaser.Input.Keyboard.Key[] = [];
  private boardingUi!: BoardingUi; // M4-4: the board hint, the fight bar, the plunder window
  private boardScreen!: BoardScreen; // M4e-3: the full boarding screen when you grapple (Solo)
  private villageScreen!: VillageScreen; // VIL-2: your boats at a village: storm, withdraw, garrison
  private defenceCard!: DefenceCard; // VB-1d
  private wallsAsked = ''; // LAN-4
  private villageMarks!: VillageMarks; // VIL-2: the landing rings, piers and seen flags of the villages
  private pendingToast: ShipToast | null = null; // M4-7: the boarding win message, shown when the plunder window and its note are closed
  private choiceNote: ChoiceNote | null = null; // M4-4b: the detail message after a choice (OK closes it; the sea waits)
  private decisionPending = false; // a window choice waits for one simulation step
  private lastPlunder: { gold: number; cargoT: number; joined: number } | null = null;
  private capturedBy = 0; // the ship that took yours by boarding (for the banner)
  private raiseKeys: Phaser.Input.Keyboard.Key[] = [];
  private lowerKeys: Phaser.Input.Keyboard.Key[] = [];
  private ammoKeys: Phaser.Input.Keyboard.Key[] = [];
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: KeyMap;
  private touch: TouchControls | null = null;
  private lastRudder = 0;
  private cameraCentre: Point | null = null; // metres
  private readonly perf = new PerfMeter();
  private arenaSeed = 1; // the arena's seed: it also picks the bots' flags (view/flags.ts)
  private spyglassLeft = 0; // seconds of looking through the spyglass left (0 = not looking)
  private spyglass!: Spyglass;
  private readonly captainsRead = new Set<number>(); // ST-1: ships whose captain you have looked at through the spyglass
  private rakeSign!: BoardPainter; // ST-1: the plate RAKE HER STERN! under the short words at the top
  private rakeCryUntil = 0;
  private woundBar!: WoundBar; // ST-2
  private helmPad!: HelmPad; // ST-3
  private zoomGoal = 1; // the whole zoom step we are heading for
  private shownZoom = 1; // the zoom on the screen now (between steps only while changing)
  private targetCircle: Circle | null = null; // the circle the moving target sails round
  private ballsFired = 0; // your balls since the last reset (for the hit count)
  private cameraLead = { x: 0, y: 0 }; // the smoothed look-ahead of the camera (M3 step 8)
  private sales = new Map<number, { t: number; x: number; y: number; reappeared: boolean }>(); // M4d-9 (auction 2): ship id -> the show after its sale
  private saleHidden: boolean[] = []; // M4d-9: this frame the ship is hidden by its sale show (no flag)
  private wreckAge: number[] = []; // seconds each sunk ship has been a wreck (0 = afloat)
  private sunkBy = 0; // the ship that sank you (for the banner)
  private enemyBalls = 0; // the enemy's balls this duel (for the banner)
  private enemyHullHits = 0; // its hull hits on you this duel
  private myDuelHullHits = 0; // your hull hits this duel (the panel's hit count can be reset by hand)
  private hullHits = 0;
  // --- The auto-bot arena (M3 step 2) ---
  private arena = false; // true: no player ship, every ship is a bot (sim/arena.ts); you watch
  private focusIndex = 0; // the ship the camera and the HUD follow (index in world.ships); 0 = yours in a battle
  private autoFocus = true; // follow the bot with the most wins (until you pick one with NEXT / Space)
  private freeView: Point | null = null; // metres: you dragged the view away from the ships
  private timeScale = 1;
  private soloSpeed = 1; // M4b 5b-2: the time speed you chose in Solo (T); held at x1 while a ship is in view
  private soloRun = 1; // the speed that runs now
  private consoleLive = false; // 13c: the ship card is open in port water: the sea goes on, so the stores fill up before your eyes
  private consoleClock = 0;
  private arenaHud!: ArenaHud;
  private roster!: Roster;
  private dim!: Phaser.GameObjects.Graphics;
  private dimOn = false;
  private ordersWindow!: OrdersWindow; // SO-1: the helmsman's standing orders, over the chart
  private orders = loadOrders();
  private ordersSentAt = -1e9;
  private targetWindow!: TargetWindow; // JOB-1: what is known of the ship on the target card
  private targetWindowId: number | null = null; // whose window is open
  private cardTargetId: number | null = null; // whose card is up
  private taskPins!: TaskPins; // JOB-1: the pins of your goal and job in the game window
  private pinsNow: readonly TaskPin[] = [];
  private ammoMenu: AmmoMenu | null = null; // M4d-3: the shot menu (long press on a fire button)
  private readonly gunHud = newGunHud(); // GH-1: when the readiness arcs, the strip dots and the shot frames show
  private gunHudAlpha = 0;
  private gunPokeUntil = 0; // GH-1: the elevation keys were used (scene clock, ms)
  private gunArcs: GunArcs | null = null; // HC-6: the readiness arcs round your ship (phone)
  private elevMovedAt: number | null = null; // HC-6: when the elevation slider last moved (seconds)
  private strips: Strips | null = null; // M4d-3: the sail and gun strips
  private notchCache = { key: '', notches: [] as { range: number; value: number }[] };
  private topPanel: TopPanel | null = null; // M4d-2: a phone's top buttons in a sliding panel (MOB-1: only in the arena)
  // MOB-1: a touch screen at sea: the menu button, the short message, the round button; what stands on the screen now
  private touchMenu: TouchMenu | null = null;
  private shortLine: ShortLine | null = null;
  private actionBtn: ActionButton | null = null;
  private readonly screenMode = newScreenMode();
  private look: ScreenLook = screenLook('sail', true, false);
  private actionNow: ActionWord | null = null;
  private dangerUntil = -1; // seconds: somebody shoots at you
  private messages!: Messages; // M4d-1: the MESSAGES strip and its list
  private readonly messageLog = new MessageLog();
  private helmNotes!: HelmNotes; // D73 AUTO, and the bosun (24 Nov)
  private bosun = newBosunMemory(); // M4b 5d: who is still in the battle (solo)
  private rosterMemory = newRosterMemory();
  private m4 = newM4Tally(); // M4-3 (your note 3 Dec): surrenders, boardings, prizes, cargo for the H screen
  private goal: GoalState | null = null; // D77: the goal of this battle
  private announce!: Announce; // MP-13: "X reached his goal" in the middle of the screen (LAN)
  private goalNumber = 0; // LIFE-1: how many goals this battle had before this one
  private goalEndS = -1; // LIFE-1: when the goal ended (game seconds); the next one comes FLEET.nextGoalSeconds later
  private goalLogged = false; // M4g-3: the goal's end is written to the battle log once
  private goalFlashUntil = -1; // seconds: the goal's result shows in the bosun's place until then
  private arenaLog = new ArenaLog();
  private arenaStartedAt = '';
  private battleLog = new ArenaLog(); // M3 step 7d: the log of a battle against bots
  private battleStartedAt = '';
  private battleSeed = 0; // M4f-2: kept with the session save
  private battleModes = new Map<number, string>();
  private arenaModes = new Map<number, string>(); // the last bot mode written to the log
  private logSaveSeconds = 0;

  private resumeLast = false; // VB-1f: CONTINUE on the title screen
  private startInArena = false; // M4e-1 (D105): the title screen's ARENA button starts the scene in the arena

  constructor() {
    super('Sea');
  }

  private side: PlayerSide = 'renegade'; // M4c-1 (D97): the side you sail for in Solo, chosen on the title screen
  private navyNation: SimNation = 'england';

  private startCareerNow = false; // CR-0: NEW CAREER on the title screen
  private resumeCareer = false; // CR-0: CONTINUE of a career

  init(data?: { arena?: boolean; side?: PlayerSide; resume?: boolean; career?: 'new' | 'go' }): void {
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
    this.m4 = newM4Tally(); // M4-3: the statistics of surrenders, boardings and prizes start again
    const join = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('join') : null;
    if (join !== null && !this.startInArena) {
      // MP-3 / MP-4: a LAN game: the lobby panel asks for the name and shows who waits; the world comes from the host (the page's own address, or ?join=address:port).
      const query = new URLSearchParams(window.location.search);
      this.lanHost = join !== '' ? join : window.location.host;
      this.lanClient = new LanClient();
      this.lanClient.key = playerKey(lastingStorage());
      this.lanClient.invite = keptInvite(lastingStorage());
      this.sim = this.lanClient.sim;
      let remembered = '';
      try {
        remembered = window.localStorage.getItem('naval.lanName') ?? '';
      } catch {
        // storage may be refused (private mode): the name is typed again
      }
      const asked = query.get('name') ?? remembered;
      this.lanPanel = new LobbyPanel(
        {
          onAction: (action, name, code) => (action === 'start' ? this.lanClient?.start() : this.lanConnect(name, true, code)),
          onSide: (choice) => {
            this.lanClient?.chooseSide(choice); // LAN-3: my own side; the page remembers it for the next time
            try {
              window.localStorage.setItem('naval.lanSide', choice);
            } catch {
              // storage may be refused: it is chosen again next time
            }
          },
          onNewSea: () => void fetch(`${window.location.protocol}//${this.lanHost}/new`, { method: 'POST' }).catch(() => undefined),
        },
        asked,
      );
      // MP-7/MP-8: the splash behind the lobby panel, with the name of the game (stopped when the game begins); the panel stands below the name
      const belowName = (fraction: number): void => this.lanPanel?.setTopFraction(fraction);
      this.game.events.on('lan-title-bottom', belowName);
      this.scene.launch('Title', { lan: true });
      this.events.once('shutdown', () => {
        this.game.events.off('lan-title-bottom', belowName);
        this.scene.stop('Title');
      });
      let again = false;
      try {
        again = window.sessionStorage.getItem('naval.lanAuto') === '1';
        window.sessionStorage.removeItem('naval.lanAuto');
      } catch {
        // as above
      }
      if (takeAway(lastingStorage(), this.lanHost, Date.now())) again = true; // MOB-4: the phone threw the sleeping page away
      if ((query.has('name') || again) && asked !== '') this.lanConnect(asked); // a link with ?name=, or the page came back after a NEW SEA
    } else this.sim = new Simulation(createWorld());
    const isTouch = this.sys.game.device.input.touch;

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
    this.woundBar = new WoundBar(this, (wound) => this.sim.queueCommand({ type: 'mendFirst', shipId: this.myId, wound }));
    this.helmPad = new HelmPad(this, (order) => this.orderHelm(order));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      const i = (HELM_KEYS as readonly string[]).indexOf(e.key); // ST-3: 5 6 7 8 9 0
      if (i >= 0 && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !this.screenTaken()) this.orderHelm(HELM_ORDERS[i]!);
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
    this.portTowns = new PortTowns(this, (name) => this.openPortCard(PORTS.findIndex((p) => p.name === name))); // after ShipBars: it uses the flag pictures made there
    this.portCard = new PortCard({
      touch: isTouch && !this.arena, // MOB-3b
      view: (i) => this.portCardFor(i),
      size: (i) => TOWN_INFO.get(PORTS[i]?.name ?? '')?.size ?? 'small',
      act: (id) => this.boardAct(id), // LS-6: the quest board's buttons
      tavern: (index) => this.openTavern(index), // TAV-1
      shipyard: (index) => this.openShipyard(index), // SH-1
      governor: (index) => this.openGovernor(index), // CR-3a
      captain: (index) => { // UI-10
        this.openCaptain();
        this.captainFrom = this.captainWindow.isOpen() ? index : -1;
      },
    });
    this.shipyard = new ShipyardWindow({
      view: (i) => this.shipyardFor(i),
      buy: (row) => {
        const place = REFIT_PLACES.find((p) => p === row);
        if (place) this.sim.queueCommand({ type: 'buyRefit', shipId: this.myId, place });
        this.tavernStep = true; // (Solo stands still under the window: one step carries it out)
      },
      left: (port) => this.backToPort(port),
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.shipyard.destroy());
    this.governor = new LevelsWindow({
      view: (i) => this.governorFor(i),
      tab: (key) => (this.governorHost = key),
      buy: (row) => {
        const d = dealOf(row);
        if (row.startsWith('mend:')) this.sim.queueCommand({ type: 'mendName', shipId: this.myId, side: row.slice(5) }); // REP-1
        if (d) this.sim.queueCommand({ type: 'governor', shipId: this.myId, ...d });
        this.tavernStep = true;
      },
      left: (port) => this.backToPort(port),
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.governor.destroy());
    this.captainWindow = new LevelsWindow({
      view: () => {
        const me = this.ship(this.myId);
        return me && !me.sunk ? captainView(this.sim.world, me, this.captainPage) : null;
      },
      tab: (key) => (this.captainPage = key),
      buy: (row) => {
        const skill = CAPTAIN_SKILLS.find((s) => s === row);
        if (skill) this.sim.queueCommand({ type: 'learnSkill', shipId: this.myId, skill });
        this.tavernStep = true;
      },
      left: () => {
        if (this.captainFrom >= 0) this.backToPort(this.captainFrom);
        this.captainFrom = -1;
      },
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.captainWindow.destroy());
    this.incident = new IncidentCard({
      answer: (answer) => {
        this.sim.queueCommand({ type: 'incident', shipId: this.myId, answer });
        this.tavernStep = true;
      },
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.incident.destroy());
    this.dice = new DiceWindow({
      game: () => gameOf(this.sim.world, this.myId),
      problem: () => {
        const me = this.ship(this.myId);
        const p = me ? diceProblem(this.sim.world, me) : 'busy';
        return p ? NO_DICE[p] : '';
      },
      start: () => {
        this.sim.queueCommand({ type: 'diceStart', shipId: this.myId });
        this.tavernStep = true;
      },
      bid: (b) => this.sim.queueCommand({ type: 'diceBid', shipId: this.myId, ...b }),
      call: () => this.sim.queueCommand({ type: 'diceCall', shipId: this.myId }),
      next: () => this.sim.queueCommand({ type: 'diceNext', shipId: this.myId }),
      leave: () => {
        this.sim.queueCommand({ type: 'diceLeave', shipId: this.myId });
        this.tavernStep = true;
      },
      knock: (loud) => {
        const me = this.ship(this.myId);
        if (me) this.sounds.play('hit_wood', me.x, me.y, me, 400, loud ? 0.5 : 0.3, 0);
      },
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.dice.destroy());
    this.captainStar = new CaptainStar(this, () => this.openCaptain());
    this.tavern = new TavernWindow({
      view: (i, sitting) => this.tavernFor(i, sitting),
      night: () => tavernNight(this.sim.world),
      buy: (seller, turn) => {
        this.sim.queueCommand({ type: 'buyRumour', shipId: this.myId, seller, turn });
        this.tavernStep = true;
      },
      left: (port) => this.backToPort(port), // TAV-4: back to where you came from
      read: (port, seller) => {
        const r = rumoursOf(this.sim.world, this.myId).find((q) => q.port === port && q.seller === seller);
        return r ? rumourText(this.sim.world, r, PORTS) : null;
      },
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.tavern.destroy());
    this.portCard.setInfoButton(false, () => this.openPortCard(this.infoPort));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.portCard.destroy());
    this.lighthouses = new Lighthouses(this);
    this.fog = new Fog(this);
    this.xmas = new Christmas(this);
    this.rings = new RangeRings(this);
    this.markers2 = new LandingMarkers(this);
    this.neon = new NeonFx(this);
    this.auction = new Auction(this);
    this.cannonballs = new Cannonballs(this);
    this.lifeboats = new LifeboatView(this); // after Cannonballs: it makes the boat picture
    this.finds = new FindsView(this); // LS-1 (D110)
    this.treasureView = new TreasureView(this); // LS-4 (D110)
    this.night = new NightView(this, () => this.tellTime()); // LS-2; LS-3b: a tap on the sky dial tells the time
    this.weatherView = new WeatherView(this); // LS-3
    this.legendView = new LegendView(this); // LS-5
    this.mythView = new MythView(this); // FUN-2
    this.hydraView = new HydraView(this); // HYD-1
    this.legendCard = new InfoCard(this, 150);
    this.legendStory = new InfoCard(this, 170);
    this.jobCard = new InfoCard(this, 155);
    this.mysticCard = new InfoCard(this, 152);
    this.markers = new EdgeMarkers(this);

    const keyboard = this.input.keyboard;
    if (!keyboard) {
      throw new Error('Keyboard input is not available');
    }
    this.cursors = keyboard.createCursorKeys();
    const modSync = (e: KeyboardEvent): void => void (this.modHeld = e.ctrlKey || e.metaKey);
    window.addEventListener('keydown', modSync);
    window.addEventListener('keyup', modSync);
    window.addEventListener('blur', () => void (this.modHeld = false));
    this.events.once('shutdown', () => {
      window.removeEventListener('keydown', modSync);
      window.removeEventListener('keyup', modSync);
    });
    this.keys = keyboard.addKeys('N,W,A,S,D,Z,X,SHIFT,CTRL,Q,E,R,F,G,H,I,J,M,O,Y,V,T,L,B,C,U,P,K,SPACE') as KeyMap;
    this.raiseKeys = RAISE_KEY_CODES.map((code) => keyboard.addKey(code));
    this.lowerKeys = LOWER_KEY_CODES.map((code) => keyboard.addKey(code));
    this.ammoKeys = [Phaser.Input.Keyboard.KeyCodes.ONE, Phaser.Input.Keyboard.KeyCodes.TWO, Phaser.Input.Keyboard.KeyCodes.THREE].map((code) => keyboard.addKey(code));
    this.choiceKeys = [Phaser.Input.Keyboard.KeyCodes.ONE, Phaser.Input.Keyboard.KeyCodes.TWO, Phaser.Input.Keyboard.KeyCodes.THREE, Phaser.Input.Keyboard.KeyCodes.FOUR].map((code) => keyboard.addKey(code)); // M4-4: the plunder window
    this.backspaceKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.BACKSPACE);
    keyboard.addCapture(Phaser.Input.Keyboard.KeyCodes.TAB); // the browser must not move the focus
    this.enterKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    this.escKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    keyboard.on('keydown-PAGEUP', () => this.hud.scrollDebug(-this.hud.debugPage())); // Squadrons 3: the help list (H) scrolls by pages
    keyboard.on('keydown-PAGEDOWN', () => this.hud.scrollDebug(this.hud.debugPage()));
    makeHudIcons(this);

    // On phones and tablets there is no keyboard, so show buttons.
    if (isTouch) {
      this.touch = new TouchControls(
        this,
        () => this.toggleSpyglass(),
        (side) => this.fireTouchButton(side),
        () => {
          const next = nextAmmo(this.sim.world.ships.find((x) => x.id === this.myId)!);
          if (next) this.sim.queueCommand({ type: 'setAmmo', shipId: this.myId, ammo: next }); // HC-8: the middle of the fire cross
        },
        (anchor) => this.ammoMenu?.open(anchor),
        (direction) => this.changeSails(direction), // HC-8: up / down on the movement pad
        () => this.onPauseKey(),
        () => this.cycleClock(),
        () => this.panel.openFromButton(), // M4e-5c: the gear in the top panel
        () => this.toggleConsole(), // M4c-5b: the ship card
        () => this.callHelp(), // 13c: call the friends
        () => this.toggleLanterns(), // LS-3b: the lantern button beside the binoculars
      );
      this.stick = new FireStick(this, { px: viewJson.fireStick.tapPx, seconds: viewJson.fireStick.tapSeconds }, {
        onStart: () => (this.shiftFrom = { ...this.shift }),
        onDrag: (dx, dy) => this.stickDrag(dx, dy),
        onTap: () => this.fireStick(false),
        onNext: () => this.stickNext(),
      });
      this.controls = new ControlsWindow(this, () => this.setupChanged());
    }
    this.sounds = new Sounds(this);
    this.hud = new Hud(
      this,
      isTouch,
      () => this.panel.toggleSound(),
      () => this.chart.setOpen(!this.chart.isOpen()),
      () => this.toggleSpyglass(),
      () => this.panel.setAutoZoom(!this.panel.values.autoZoom),
      () => this.toggleConsole(),
      () => this.cycleClock(),
      () => this.toggleLanterns(), // LS-3b: the lantern icon of the top row
      () => (this.targetWindow.isOpen() ? this.closeTargetWindow() : void (this.targetWindowId = this.cardTargetId)), // JOB-1: the target card
    );
    this.targetWindow = new TargetWindow(this, (yes) => this.answerTarget(yes));
    this.taskPins = new TaskPins(this);
    // UI-9 (your wish 23 Dec): TAB shows the goals, SHIFT + TAB the messages. By the key event, so a quick press is never lost.
    this.input.keyboard?.on('keydown-TAB', (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.shiftKey) this.toggleMessages();
      else this.toggleGoals();
    });
    this.input.keyboard?.on('keydown-N', () => this.targetWindow.isOpen() && this.answerTarget(false)); // JOB-1: CHASE HER? [N]
    // Mouse wheel: roll to zoom in and out (this turns the automatic combat zoom off: you took over; rolling out at
    // the lowest zoom opens the spyglass for a few seconds);
    // press the wheel to look through the spyglass.
    this.input.on('wheel', (p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      if (this.boardScreen.isOpen()) return; // BS-1b: there the wheel looks closer at the two ships
      if (this.paused) return; // LIFE-1: the wheel scrolls the statistics of the pause window
      const over = (r: { x: number; y: number; w: number; h: number } | null): boolean => r !== null && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
      if (this.ordersWindow.isOpen() && over(this.ordersWindow.bounds())) return stepMessageSize(-dy); // UI-10: the wheel over the orders: the letters
      if (over(this.targetWindow.bounds())) return this.targetWindow.setLarge(dy < 0);
      if (over(this.boardingUi.toastBounds())) return; // (the message itself listens to the wheel)
      if (this.messages.windowOpen() || this.roster.isExpanded()) return; // TAV-4 (your test 23 Dec): under MESSAGES or GOALS the wheel scrolls their list, never the sea
      if (this.messages.over(p.x, p.y)) return; // the wheel over the messages list scrolls the list
      if (this.windowRects().some((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) && !this.chart.isOpen()) return; // HC-4: the wheel over a card or a window never zooms the sea
      if (this.portCard.isOpen()) return;
      const dbg = this.hud.debugBounds(); // Squadrons 3: the wheel over the help list (H) scrolls it
      if (dbg && p.x >= dbg.x && p.x <= dbg.x + dbg.w && p.y >= dbg.y && p.y <= dbg.y + dbg.h && this.hud.scrollDebug(Math.sign(dy) * 3)) return;
      if (this.chart.isOpen()) return; // M4d-3: the wheel zooms the chart while it is open
      // Rolling out at the lowest zoom opens the spyglass look-out for a few seconds (view/wheelZoom.ts).
      const action = wheelAction(dy, this.spyglassLeft > 0, this.panel.values.zoom <= (viewJson.manualZoomSteps[0] ?? 1) + 1e-6);
      if (action === null) return;
      if (action === 'spyglassOn') this.spyglassLeft = viewJson.spyglassSeconds;
      else if (action === 'spyglassOff') this.spyglassLeft = 0;
      else {
        this.panel.setAutoZoom(false);
        this.stepManualZoom(action === 'zoomIn' ? 1 : -1);
      }
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.middleButtonDown()) this.toggleSpyglass();
    });
    // M4-6: two fingers on the sea pinch to zoom (a phone or an iPad); the automatic combat zoom steps aside, as for the wheel.
    this.input.on('pointermove', () => {
      const a = this.input.pointer1;
      const b = this.input.pointer2;
      const w = this.scale.width;
      const h = this.scale.height;
      // UI-10: two fingers over a parchment change its letters, not the sea
      if (a.isDown && b.isDown && (!this.chart.isOpen() || this.ordersWindow.isOpen())) { // (MOB-2: the orders lie over the chart)
        const r = this.readingAt((a.downX + b.downX) / 2, (a.downY + b.downY) / 2);
        if (r) {
          const by = this.pinch.move(Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y));
          if (by !== 0 && r === 'target') this.targetWindow.setLarge(by > 0);
          else if (r === 'log') this.messages.stepLetters(by);
          else if (r === 'screen') this.setTextBig(by);
          else if (by !== 0) {
            stepMessageSize(by);
            if (this.shipConsole.isShown()) this.shipConsole.layout(this.scale.width, this.scale.height);
          }
          return;
        }
      }
      if (this.chart.isOpen() || this.messages.windowOpen() || this.roster.isExpanded() || this.touchMenu?.isOpen() || !a.isDown || !b.isDown || !onSea(a.downX, a.downY, w, h) || !onSea(b.downX, b.downY, w, h)) return; // (an open chart pinches itself, M4d-3)
      if (this.onControls(a.downX, a.downY) || this.onControls(b.downX, b.downY)) return; // MOB-3: two thumbs at work (the pad and the joystick) are no pinch
      const step = this.pinch.move(Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y));
      if (step === 0) return;
      this.doubleTap.reset();
      // M4e-5c (your test 6 Dec): the pinch works like the mouse wheel: step by step, and spreading out past the widest
      // zoom opens the spyglass (fingers together again put it away).
      if (this.fightView()) { // MOB-2: a fight has its own zoom, until it is over
        const steps = viewJson.fightZoomSteps;
        const at = steps.reduce((best, z, i) => (Math.abs(z - (this.fightZoom ?? viewJson.fightCamera.zoom)) < Math.abs((steps[best] ?? 1) - (this.fightZoom ?? viewJson.fightCamera.zoom)) ? i : best), 0);
        const act = wheelAction(-step, this.spyglassLeft > 0, at === 0);
        if (act === 'spyglassOn') this.spyglassLeft = viewJson.spyglassSeconds;
        else if (act === 'spyglassOff') this.spyglassLeft = 0;
        else if (act !== null) this.fightZoom = steps[Math.max(0, Math.min(steps.length - 1, at + (act === 'zoomIn' ? 1 : -1)))] ?? null;
        return;
      }
      const action = wheelAction(-step, this.spyglassLeft > 0, this.panel.values.zoom <= (viewJson.manualZoomSteps[0] ?? 1) + 1e-6);
      if (action === 'spyglassOn') this.spyglassLeft = viewJson.spyglassSeconds;
      else if (action === 'spyglassOff') this.spyglassLeft = 0;
      else if (action !== null) {
        this.panel.setAutoZoom(false);
        this.stepManualZoom(action === 'zoomIn' ? 1 : -1);
      }
    });
    this.input.on('pointerup', () => this.pinch.end());
    this.input.mouse?.disableContextMenu(); // GN-2d: the right button fires one gun, so no browser menu over the sea
    // M4d-6 (your idea 4 Dec): a double tap / double click on an enemy ship fires the side that points at it, at the right elevation.
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[] = []) => {
      if (this.announce?.press(p.x, p.y)) return; // MP-13: the X of the goal message
      if (this.pressOnUi(p, over, this.touch === null && !this.modClick(p))) return; // HC-4 (your test 21 Dec): a press that began on a window, a card or a button never reaches the sea
      const single = p.button === 2 && this.fireMode === 'aimed' && !this.touch; // GN-2d: PC right click = one gun
      if ((p.button !== 0 && !single) || this.arena || this.chart.isOpen() || this.paused || this.ended || this.banner.isShown() || this.boardScreen.isOpen() || this.villageScreen.isOpen()) return;
      const sea = this.fireMode === 'aimed' ? onAimSea(p.x, p.y, this.scale.width, this.scale.height, [], !!this.touch) && !this.minimapHit(p.x, p.y) && !this.uiUnder(p) : onSea(p.x, p.y, this.scale.width, this.scale.height);
      if (!sea) return;
      if (this.input.pointer1.isDown && this.input.pointer2.isDown) return void this.doubleTap.reset(); // M4e-5c: two fingers = a pinch, never a double tap
      const second = this.doubleTap.tap(this.time.now / 1000, p.x, p.y);
      // GN-1: the default fire mode is AIMED: a click trains the guns of the side that faces it on the point; a second click calls the volley.
      // GN-2: PC: SHIFT held = a settled shot, no SHIFT = a hasty shot. Touch: tap = aim, tap on the aim = fire.
      if (this.fireMode === 'aimed') {
        if (second) this.doubleTap.reset();
        // GN-2d (your wish 20 Dec): on a phone the shot menu opens from your own ship: a double tap on her, or a long press (update)
        if (this.touch && this.onMyShip(p.x, p.y)) {
          if (second) this.openShipAmmoMenu();
          else this.shipPress = { x: p.x, y: p.y, at: this.time.now };
          return;
        }
        if (this.touch) {
          // HC-6 (your wish 21 Dec): on a phone a plain tap aims (a tap on a port opens its card on release); a LONG press on free sea sets the course
          if (this.mapBigUntil > this.time.now && !second) return void (this.mapBigUntil = 0); // MOB-2: a tap beside the big map only closes it
          const onFoe = this.clickTarget(p.x, p.y)?.kind === 'foe';
          const does = tapDoes(this.screenMode.mode, onFoe);
          if (this.helpOn() && does === 'aim') return this.stickTap(p.x, p.y, second); // MOB-3: the joystick aims; a tap picks the target
          if (second && does === 'aim') return void this.courseClick(p.x, p.y, true);
          const at = this.toWorld(p.x, p.y, this.panel.values.pixelsPerMetre * this.shownZoom);
          if (this.portAt(at.x, at.y, this.panel.values.pixelsPerMetre * this.shownZoom) >= 0) return;
          // MOB-2 (your test 26 Dec): a tap never steers: it aims (an enemy, or the sea in a fight); a finger HELD on a quiet sea sets the course
          if (does === 'aim') this.touchAimTap(p.x, p.y, false);
          else {
            this.seaPress = { x: p.x, y: p.y, at: this.time.now };
            if (this.holdHints-- > 0) this.say('HOLD THE SEA: COURSE', true, 1800);
          }
          return;
        }
        if (this.clickMode === 'course' && !single && !(this.touch === null && this.keys.SHIFT.isDown && !this.modClick(p))) return void this.courseClick(p.x, p.y, second, this.touch === null && this.modClick(p));
        if (this.touch) this.touchAimTap(p.x, p.y, second);
        else this.fireAimed(p.x, p.y, second && !single, this.keys.SHIFT.isDown ? this.aimK : 0, this.keys.SHIFT.isDown ? this.aimLockPc : null, { single, deliberate: this.keys.SHIFT.isDown });
        return;
      }
      if (second) this.fireAt(p.x, p.y);
    });
    // UI-6: a tap (press and release in one place) on the inner ring of a port opens its card.
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[] = []) => {
      this.ringDown = p.button === 0 && !this.pressOnUi(p, over) ? { x: p.x, y: p.y } : null;
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const down = this.ringDown;
      this.ringDown = null;
      if (down) this.tapPortRing(down, p);
    });
    this.roster = new Roster(this, (action) => this.giveUpTask(action));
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
      onNext: () => this.nextFocus(),
      onSpeed: () => this.nextSpeed(),
      onLog: () => this.downloadLog(),
      onLeave: () => this.showArenaResults(),
      onEyes: () => this.toggleBotEyes(),
    });
    // The arena: drag the sea to look round (the view leaves the ships until NEXT / Space).
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.arena || !p.isDown || p.middleButtonDown() || this.arenaHud.onButton(p.x, p.y)) return;
      // A tap that wobbles a few pixels is not a drag (M3 step 4c: it used to unhook the view).
      if (this.freeView === null && Math.hypot(p.x - p.downX, p.y - p.downY) < DRAG_START_PX) return;
      const s = this.panel.values.pixelsPerMetre * this.shownZoom;
      const from = this.freeView ?? this.cameraCentre ?? { x: 0, y: 0 };
      this.freeView = { x: from.x - (p.x - p.prevPosition.x) / s, y: from.y - (p.y - p.prevPosition.y) / s };
    });
    this.chart = new Chart(
      this,
      isTouch,
      () => this.chart.setOpen(false),
      // D73: a click on the chart in route mode adds a point (a fifth wipes the oldest); CLEAR wipes the route.
      (sea) => this.sim.queueCommand({ type: 'setRoute', shipId: this.myId, points: withPoint(routeOf(this.sim.world, this.myId)?.points ?? [], sea), known: [...this.chartState.known] }), // M4g: the helmsman gets your chart
      () => this.sim.queueCommand({ type: 'clearRoute', shipId: this.myId }),
      (index, sea) => this.sim.queueCommand({ type: 'setRoute', shipId: this.myId, points: movePoint(routeOf(this.sim.world, this.myId)?.points ?? [], index, sea), known: [...this.chartState.known] }),
      (index) => this.openPortCard(index), // UI-7: the arena's chart: a tap on a town opens its card
      () => this.ordersWindow.show(this.scale.width, this.scale.height, this.touch !== null, this.orders), // SO-1
    );
    this.ordersWindow = new OrdersWindow(this, (o) => {
      this.orders = o;
      this.ordersSentAt = -1e9;
      saveOrders(o);
    });
    this.helmNotes = new HelmNotes(this);
    if (isTouch) {
      this.touchMenu = new TouchMenu(this, (id) => this.pickMenu(id));
      this.shortLine = new ShortLine(this);
      this.actionBtn = new ActionButton(this, () => this.pressAction());
    }
    this.dim = this.add.graphics().setScrollFactor(0).setDepth(124.6);
    this.aimNote = this.add.text(0, 0, '', textStyle('main', '#ffd27a')).setScrollFactor(0).setDepth(104).setOrigin(0.5, 0).setAlign('center').setVisible(false); // GN-1
    this.aimNote.setShadow(1, 1, '#000000', 0, false, true);
    this.minimap = new Minimap(this, isTouch, (sea) => {
      // M3 step 7c: in the arena a click on the minimap moves the view there (M still opens the chart).
      if (this.arena && !this.chart.isOpen()) this.freeView = sea;
      else if (this.touch && !this.chart.isOpen() && this.mapBigUntil <= this.time.now) this.mapBigUntil = this.time.now + viewJson.touchMap.openSeconds * 1000; // MOB-2: the first tap makes it big for a while
      else {
        this.mapBigUntil = 0;
        this.chart.setOpen(!this.chart.isOpen());
      }
    });
    this.boardingUi = new BoardingUi(
      this,
      () => this.boardPlayer(),
      (choice) => this.decide(choice),
      () => {
        this.choiceNote = null;
      },
    );
    // M4e-3 (D102): your grapple opens the boarding screen; each wave is one step of the sea with your plan.
    this.boardScreen = new BoardScreen(this, {
      onPlan: (plan) => {
        this.sim.queueCommand({ type: 'boardPlan', shipId: this.myId, plan });
        this.decisionPending = true;
      },
      onParley: (share) => {
        this.sim.queueCommand({ type: 'boardParley', shipId: this.myId, share });
        this.decisionPending = true;
      },
      onLeave: () => {
        this.sim.queueCommand({ type: 'boardLeave', shipId: this.myId });
        this.decisionPending = true;
      },
      onAnswer: (answer) => {
        this.sim.queueCommand({ type: 'boardAnswer', shipId: this.myId, answer });
        this.decisionPending = true;
      },
      onYield: () => {
        this.sim.queueCommand({ type: 'boardYield', shipId: this.myId });
        this.decisionPending = true;
      },
      onClosed: () => undefined,
      onSound: () => this.panel.toggleSound(),
      sfx: (key, loudness, pan) => this.sounds.playUi(key, loudness, pan, key.startsWith('bs-cry') ? 0 : 120), // BS-1c: the words of a captain keep their pitch
      soundOn: () => this.panel.values.sound,
      posting: this.settings.posting,
    }, isTouch);
    // VIL-2: the village screen (Solo stands still while it is open; LAN: the time runs, see sim/villages.ts).
    this.announce = new Announce(this);
    this.villageScreen = new VillageScreen(this, isTouch, {
      posting: this.settings.posting,
      sfx: (key, loudness, pan) => this.sounds.playUi(key, loudness, pan, key.startsWith('bs-cry') ? 0 : 120),
      onAttack: (men, means, mind, how) => {
        this.sim.queueCommand({ type: 'villageAttack', shipId: this.myId, men, means, mind, ...how });
        this.decisionPending = true;
      },
      onSiege: (on) => {
        this.sim.queueCommand({ type: 'villageSiege', shipId: this.myId, on });
        this.decisionPending = true;
      },
      onBlock: (on) => {
        this.sim.queueCommand({ type: 'villageBlock', shipId: this.myId, on });
        this.decisionPending = true;
      },
      onSortie: (villageId) => this.sim.queueCommand({ type: 'villageSortie', shipId: this.myId, villageId }),
      onSpies: (villageId) => this.sim.queueCommand({ type: 'villageCounter', shipId: this.myId, villageId }),
      onRound: (style, help, citadel, mind, block) => {
        this.sim.queueCommand({ type: 'villageRound', shipId: this.myId, style, help, citadel, mind, ...(block ? { block } : {}) });
        this.decisionPending = true;
      },
      onDeed: (deed, road) => {
        this.sim.queueCommand({ type: 'villageDeed', shipId: this.myId, deed, road });
        this.decisionPending = true;
      },
      onWithdraw: (mind) => {
        this.sim.queueCommand({ type: 'villageWithdraw', shipId: this.myId, mind });
        this.decisionPending = true;
      },
      onCrew: (ashore) => {
        this.sim.queueCommand({ type: 'villageCrew', shipId: this.myId, ashore });
        this.decisionPending = true;
      },
      onDone: () => {
        this.sim.queueCommand({ type: 'villageLeave', shipId: this.myId });
        this.decisionPending = true;
      },
      onWatch: (villageId, watch) => {
        this.settings.posting.watch = watch;
        this.sim.queueCommand({ type: 'villageWatch', shipId: this.myId, villageId, watch });
        this.decisionPending = true;
      },
      onArms: (villageId, arms) => {
        this.settings.posting.arms = arms;
        this.sim.queueCommand({ type: 'villageArms', shipId: this.myId, villageId, arms });
        this.decisionPending = true;
      },
      // LAN-4: the captain on the walls
      onCommand: (villageId, on) => this.sim.queueCommand({ type: 'villageCommand', shipId: this.myId, villageId, on }),
      onPosts: (villageId, men) => this.sim.queueCommand({ type: 'villagePosts', shipId: this.myId, villageId, men }),
      onTrick: (villageId, trick) => this.sim.queueCommand({ type: 'villageTrick', shipId: this.myId, villageId, trick }),
      onHelp: (villageId, men) => this.sim.queueCommand({ type: 'villageHelp', shipId: this.myId, villageId, men }),
      onDefend: (villageId, style) => this.sim.queueCommand({ type: 'villageDefend', shipId: this.myId, villageId, style }),
      onAnswer: (villageId, accept) => this.sim.queueCommand({ type: 'villageAnswer', shipId: this.myId, villageId, accept }),
    });
    // VB-1d: somebody attacks your village while you sail.
    this.defenceCard = new DefenceCard(this, {
      onWatch: (villageId, watch) => this.sim.queueCommand({ type: 'villageWatch', shipId: this.myId, villageId, watch }),
      onArms: (villageId, arms) => this.sim.queueCommand({ type: 'villageArms', shipId: this.myId, villageId, arms }),
      onAnswer: (villageId, accept) => this.sim.queueCommand({ type: 'villageAnswer', shipId: this.myId, villageId, accept }),
      onCommand: (villageId) => this.sim.queueCommand({ type: 'villageCommand', shipId: this.myId, villageId, on: true }),
    });
    this.banner = new Banner(this, () => this.sailAgain(), () => this.downloadLog()); // last: drawn on top of everything
    this.turnDevice = new TurnDevice(this);
    this.arenaResults = new ArenaResults(
      this,
      () => {
        this.arenaResults.hide();
        this.leaveArena();
      },
      () => this.arenaResults.hide(),
      () => this.downloadLog(),
    );
    this.shipConsole = new ShipConsole(this, () => this.toggleConsole());
    this.pauseMenu = new PauseMenu(
      this,
      () => this.setPaused(false),
      () => this.downloadLog(),
      () => this.endGame(),
      () => this.toggleTextSize(),
      () => {
        if (this.controls) return this.controls.show(); // MOB-3: a touch screen: the help, the hand, the buttons
        this.toggleFireMode(); // GN-1: the FIRE button of the pause window
        if (this.paused) this.showPauseMenu();
      },
      () => {
        // HC-1: CLICK: COURSE (a click steers) / CLICK: FIRE (a click fires, as in GN)
        this.clickMode = this.clickMode === 'course' ? 'fire' : 'course';
        saveClickMode(this.clickMode);
        this.pendingCourse = null;
        if (this.paused) this.showPauseMenu();
      },
      () => this.openCaptain(), // CR-2
      () => {
        this.setPaused(false); // MOB-1: the settings panel, from MORE in the menu of a touch screen
        this.panel.openFromButton();
      },
      () => this.openDice(), // FUN-1
    );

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
        lanRules: this.netTest,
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
        onPlaceTarget: (d) => this.placeTarget(d),
        onTargetClass: () => this.placeTarget(this.targetDistance()),
        onWindDrift: (on) => (this.sim.tuning.windDrift = on),
        onHuntPlayer: (on) => {
          this.sim.tuning.huntPlayer = on;
          this.battleLog?.add(worldSeconds(this.sim.world), on ? 'TEST: "bots hunt me" is ON: warships and pirates are told where you are every 20 s' : 'TEST: "bots hunt me" is off');
        },
        onHidePirates: (on) => this.hidePirates(on),
        onLanRules: (on) => this.setLanRules(on),
        onTargetCircle: () => (this.targetCircle = null),
        onTargetBehaviour: () => (this.targetCircle = null),
        onRestart: () => (this.lanClient ? this.openSoloTab(false) : this.restart()), // MP-12b: a LAN page keeps its game; Solo opens in a new tab
        onArena: () => (this.lanClient ? this.openSoloTab(true) : this.enterArena()), // MP-12b: the arena too (it ran under the LAN game, F12)
        onLeaveArena: () => this.leaveArena(),
        onArenaSpeed: (x) => (this.timeScale = x),
        onDownloadLog: () => this.downloadLog(),
        onRestartServer: () => restartServer(),
        onPlaceUpwind: (d) => this.placeTargetUpwind(d || START_BOT_DISTANCE),
        onResetHits: () => {
          this.ballsFired = 0;
          this.hullHits = 0;
        },
        onWind: (fromBearingDeg, strength) =>
          this.sim.queueCommand({ type: 'setWind', fromRad: bearingDegToHeadingRad(fromBearingDeg), strength }),
      },
      isTouch,
    );
    if (this.touch) this.panel.useGearButton(); // M4e-5c: the gear is a top-panel button on touch screens
    this.screenFit.apply();
    // M4f-2: a battle kept in the browser's session (the page was thrown out of memory while the phone was locked) goes on;
    // else the first duel: bots at random places.
    const kept = this.startInArena || this.lanClient ? null : (this.resumeCareer ? loadCareer() : this.startCareerNow ? null : (loadSession() ?? (this.resumeLast ? loadLast() : null)));
    if (kept) this.restoreSession(kept);
    else if (!this.lanClient) this.restart(); // a LAN client starts when the host has sent the world (see joinLan)
    const hide = (): void => (document.visibilityState === 'hidden' ? this.onHidden() : this.onShown());
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', this.onLeaving);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', this.onLeaving);
    });
    if (this.startInArena) this.enterArena(); // M4e-1: from the title screen's ARENA (after its code)

    // A click or tap on the sea gives the keyboard back to the game (see releaseFocus).
    this.input.on('pointerdown', () => releaseFocus());
  }

  /**
   * LS-5c (18 Dec: the watcher's page froze on the Brainbox arena, only the HTML LOG button still worked): Phaser stops its loop for good if a
   * frame throws. Here a frame that throws is caught, written to the log once per kind (text + place) and the next frame goes on.
   */
  update(time: number, delta: number): void {
    try {
      this.updateFrame(time, delta);
    } catch (e) {
      this.frameErrors += 1;
      const text = e instanceof Error ? `${e.message} @ ${(e.stack ?? '').split('\n').slice(1, 3).join(' | ').trim()}` : String(e);
      const key = text.slice(0, 120);
      if (!this.frameErrorKinds.has(key) && this.frameErrorKinds.size < 20) {
        this.frameErrorKinds.add(key);
        const at = this.sim ? this.sim.world.tick * STEP_SECONDS : 0;
        this.battleLog.add(at, `FRAME ERROR: ${text.slice(0, 400)}`);
        this.arenaLog.add(at, `FRAME ERROR: ${text.slice(0, 400)}`);
      }
    }
  }

  private frameErrors = 0;
  private readonly frameErrorKinds = new Set<string>();

  private updateFrame(_time: number, delta: number): void {
    const v = this.panel.values;
    const seconds = Math.min(delta / 1000, MAX_FRAME_SECONDS);
    if ((this.settingsClock += seconds) >= 1) {
      this.settingsClock = 0;
      this.settings.keep(v); // SET-1: only a change is written
    }
    this.keepLine(); // MOB-4 (also while the phone is held upright)
    // A touch screen held upright (M3 step 4c): ask to turn it, and hold the game until then.
    const upright = isPortraitTouch(window.innerWidth, window.innerHeight, this.touch !== null);
    this.turnDevice.update(upright, this.cameras.main.width, this.cameras.main.height);
    if (upright) return;
    if (this.lanClient && !this.lanReady) {
      this.waitForHost(seconds);
      return;
    }
    // M3 step 7c: ESC closes the chart, else pauses (and resumes).
    if (Phaser.Input.Keyboard.JustDown(this.escKey)) {
      if (this.villageScreen.isOpen() && !this.paused) this.villageScreen.key('esc'); // VIL-2: Esc = WITHDRAW / DONE
      else this.onPauseKey();
    }
    if (this.paused) {
      // Paused: no orders and no simulation; the picture stays as it is.
    } else if (this.arena) this.readArenaInput(seconds);
    else {
      this.readInput(seconds);
      this.steerTarget();
    }

    if (!this.paused) this.saveClock += seconds; // AU2-1a: nothing changes in the pause
    if (this.saveClock >= SAVE_EVERY_SECONDS) this.saveNow();

    // 1. Let the simulation catch up with real time (the arena can run faster).
    const simStart = performance.now();
    const soloSunk = !!this.ship(this.myId)?.sunk;
    this.soloRun = this.arena || this.lanOn() || this.dice.isOpen() ? 1 : effectiveSoloSpeed(this.soloSpeed, somebodyInView(this.sim.world, this.myId, viewJson.soloSlowRangeM) || soloSunk || mythNear(this.sim.world, this.ship(this.myId)));
    // UI 2: the clock (rows of watches) shows the time speed in Solo and in the arena, on a phone and on a computer.
    const shownSpeed = this.arena ? this.timeScale : this.lanOn() ? 1 : this.soloSpeed;
    const heldBack = !this.arena && this.soloRun < this.soloSpeed;
    this.touch?.setSpeed(shownSpeed, heldBack);
    this.hud.setClock(true, shownSpeed, heldBack);
    {
      // LS-3b: the lantern button (a world with night, your ship afloat): lit or dark
      const lanternShip = this.arena ? undefined : this.ship(this.myId);
      const showLantern = !!lanternShip && !lanternShip.sunk && !!this.sim.world.daylight;
      this.touch?.setLantern(showLantern, !!lanternShip && lanternsLit(lanternShip));
      this.hud.setLantern(showLantern, !!lanternShip && lanternsLit(lanternShip));
    }
    if (!this.arena) this.openBoardingScreen();
    const asking = !this.arena && (prizeWindowOf(this.sim.world, this.myId) !== undefined || this.choiceNote !== null || this.boardScreen.isOpen() || (this.villageScreen.isOpen() && !this.villageScreen.waits()));
    const oneStep = asking && this.decisionPending;
    if (oneStep) this.decisionPending = false;
    // MP-2: with the LAN rules the sea never waits for one person (pause, console, windows, banners): always x1.
    if (this.watching() && this.lanClient && this.timeScale !== this.lanClient.sim.rate) {
      this.timeScale = this.lanClient.sim.rate; // E2-1b: the watches show the host's arena speed
      this.panel.setArenaSpeed(this.timeScale);
    }
    const lan = this.lanOn() || this.watching(); // E1-5b: a watcher of the host's arena follows the host's clock (no pause, no speed)
    if (lan) this.decisionPending = false;
    const meNow = this.ship(this.myId);
    this.consoleLive = !!meNow && !meNow.sunk && inSafeWater(meNow.x, meNow.y);
    const paidStep = this.tavernStep;
    this.tavernStep = false;
    const alpha = this.sim.update(lan ? seconds : oneStep || paidStep ? STEP_SECONDS : this.paused || (this.shipConsole.isShown() && !this.consoleLive) || this.messages.windowOpen() || this.roster.isExpanded() || this.ordersWindow.isOpen() || this.touchMenu?.isOpen() || (this.houseOpen() && !this.dice.playing()) || this.panel.askingCode() || this.ended || this.banner.isShown() || asking ? 0 : seconds * (this.arena ? this.timeScale : this.soloRun * this.stickSlow()));
    this.perf.note(delta, performance.now() - simStart);
    this.consoleClock += seconds;
    if (this.shipConsole.isShown() && this.consoleClock >= 0.4) {
      this.consoleClock = 0;
      if (meNow && !meNow.sunk) this.shipConsole.refresh(shipCard(this.sim.world, meNow));
    }
    if (this.lanClient) this.followLan(seconds);
    if (this.arena) {
      this.pickFocus();
      if (this.sim.world.arena?.peace && !this.peaceShown) {
        this.peaceShown = true;
        this.showArenaResults();
      }
    }

    // 2. Zoom. Sailing: your zoom (keys, button, slider). Enemy near and auto zoom on:
    //    the largest whole step that shows both ships. The change is smoothed over ~0.25 s.
    const cam = this.cameras.main;
    this.spyglassLeft = Math.max(0, this.spyglassLeft - seconds);
    this.touch?.setSpyglass(this.spyglassLeft > 0);
    this.spyglass.update(this.spyglassLeft > 0, seconds, cam.width, cam.height);
    this.zoomGoal = this.spyglassLeft > 0 ? viewJson.spyglassZoom : this.chooseZoom();
    const k = 1 - Math.exp(-seconds / viewJson.zoomSmoothing);
    this.shownZoom += (this.zoomGoal - this.shownZoom) * k;
    if (Math.abs(this.zoomGoal - this.shownZoom) < 0.01) this.shownZoom = this.zoomGoal;

    // Screen pixels per game metre = base scale x zoom (plan section 4.0).
    const s = v.pixelsPerMetre * this.shownZoom;
    const halfW = cam.width / 2 / s; // half the view, in metres
    const halfH = cam.height / 2 / s;

    // 3. Draw every ship between the last two steps, so the motion looks smooth.
    const poses = this.sim.world.ships.map((_ship, i) => this.sim.pose(i, alpha));
    // M4f-1: the view turns so that your ship's bow points north-east (Solo, your ship only; the arena keeps the sea still).
    const focusPose = poses[this.focusIndex];
    this.turn = focusPose && !this.arena && !this.freeView && this.panel.values.worldTurns ? turnAngle(true, focusPose.headingRad) : 0;
    const turned = this.turn !== 0;
    // M4b step 3: the screen shows only what the viewer's ship knows. The arena observer sees everything, or
    // (step 4, B / EYES) only what the watched bot sees, with the same rules as a battle.
    const seeAll = observerSeesAll(this.arena, v.botEyes);
    const known = knownShips(this.sim.world, this.sim.world.ships[this.focusIndex]?.id ?? this.myId, seeAll);
    const blackSails = new Set(this.sim.world.bots.filter((b) => b.renegade).map((b) => b.shipId));
    const renegades = new Set([...blackSails, ...(this.sim.world.captains ?? []).filter((c) => sideOfCaptain(this.sim.world, c.shipId) === 'renegade').map((c) => c.shipId)]); // LAN-3: a captain who sails alone too
    this.sim.world.ships.forEach((ship, i) => {
      const pose = poses[i];
      const image = this.shipImages[i];
      if (!pose || !image) return;
      const owner = i === this.focusIndex ? 'player' : 'enemy';
      showShip(image, ship.shipClass, owner, v.shipArt, v.detailAtZoom, pose.x, pose.y, pose.headingRad, s, this.turn);
      // A sunk ship fades into the sea, stays a faint wreck for a while, then the picture goes (view/wreck.ts);
      // a placed one is solid again.
      this.wreckAge[i] = ship.sunk ? (this.wreckAge[i] ?? 0) + seconds : 0;
      const age = this.wreckAge[i] ?? 0;
      // M4d-9 (auction 2): a sold prize melts away and (Solo) comes back under its new flag.
      const sale = this.sales.get(ship.id);
      const saleK = !sale ? 1 : this.arena ? arenaSaleAlpha(sale.t, Math.hypot(ship.x - sale.x, ship.y - sale.y), viewJson.sale, viewJson.sale.arenaAwayM, viewJson.sale.arenaMaxHiddenSeconds) : saleAlpha(sale.t, viewJson.sale);
      this.saleHidden[i] = saleK < 0.5;
      image.setAlpha((ship.sunk ? wreckAlpha(age, viewJson.wreck) : 1) * saleK).setVisible(!(ship.sunk && wreckGone(age, viewJson.wreck)) && (known[i]?.shown ?? true));
      // A hit ship flashes white for a moment (fill tint), then shows its colours again.
      const flash = (this.hitFlash[i] ?? 0) - seconds;
      this.hitFlash[i] = flash;
      if (flash > 0) image.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      else image.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      // D78: sail colour. Black only for a renegade; a hidden pirate keeps its ordinary sails.
      const sails = this.sailImages[i];
      if (sails) {
        const trader = SHIP_CLASSES[ship.shipClass]?.trader === true;
        showSails(sails, image, ship.shipClass, v.shipArt, v.detailAtZoom, s, sailTint(this.arenaSeed, ship.id, trader, blackSails.has(ship.id)), flash > 0);
        sails.setAlpha(saleK);
      }
    });

    // Hull bars over the ships; in a duel your own ship has its panel, in the arena every ship gets one.
    const ships = this.sim.world.ships;
    // A battle against bots: "WANTED: ..." in red over an offender of a port's peace, you included (M3 step 6c).
    // (The arena draws its own names, with the same WANTED rule, in ArenaHud.)
    const wanted = (i: number): ShipLabel => {
      const sh = ships[i];
      if (!this.arena && sh && !sh.sunk && known[i]?.shown && i !== this.focusIndex) {
        // ST-1: through the spyglass: how her captain fights.
        const meNow = this.ship(this.myId);
        const character = this.spyglassLeft > 0 && sh.team !== meNow?.team && (known[i]?.level ?? 0) >= CHARACTER_LEVEL ? characterOf(this.sim.world, sh) : undefined;
        if (character) {
          this.captainsRead.add(sh.id);
          return { text: character.toUpperCase(), colour: '#9fe8ff' };
        }
      }
      const person = sh && this.lanClient ? this.captainNames().get(sh.id) : undefined; // MP 3b: the name of a human captain
      const name = !this.arena && sh && known[i]?.shown && (known[i]?.level ?? 0) >= 3 && isWanted(sh) ? shipLabel(sh, person ?? battleName(sh, this.myId), '#ffffff') : null;
      // MP 3b: a person's name in yellow over his ship (from the silhouette level on, for as long as the ship is drawn); not over your own ship.
      if (!name && person && sh && !sh.sunk && i !== this.focusIndex && known[i]?.shown) return { text: person, colour: sh.team === this.ship(this.myId)?.team ? '#ffd24a' : '#ff8a7a' }; // LAN-3: an enemy captain in red
      // M4-6 (your note 3 Dec): the speed of every ship in view beside its name; off by default (Y).
      if (!v.shipSpeeds || this.arena || !sh || sh.sunk || i === this.focusIndex || !known[i]?.shown || (known[i]?.detail ?? 0) === 0) return name;
      const speed = `${sh.speed.toFixed(1)} m/s`;
      return name ? { text: `${name.text}  ${speed}`, colour: name.colour } : { text: speed, colour: '#cfe6f7' };
    };
    // The arena (D47): sails and crew bars and a flag over every ship. A battle (M3 step 7d, D41,
    // since M4b step 5a by the sight lists): the flag from level 3 (400 m), the rough hull bar to hullGlimpseM
    // (450 m), sails and crew at level 4 (200 m); fog shrinks them; farther than that you cannot tell.
    // M4b 5b-2 (D82): the flag the watcher believes (its contact: a false flag beyond 300 m, black once seen black); SEE ALL: the real one.
    const watcherId = this.sim.world.ships[this.focusIndex]?.id ?? this.myId;
    const nationOf = (i: number): Nation => (flagSeen(this.sim.world, watcherId, ships[i]!, seeAll) as Nation | undefined) ?? nationFor(this.arenaSeed, ships[i]!.id);
    // M4b step 5a: the flag from the flag level, the bars by the same rule as the bots' lists (knownShips: rough hull
    // at 200-450 m, everything at the deck level), all of it shrunk by fog.
    const renegadeFlag = (nation: Nation, id: number): FlagKey => (nation === 'pirates' && renegades.has(id) && !this.sim.world.ships.find((sh) => sh.id === id)?.prizeOf ? 'renegade' : nation); // UI 4: a true renegade carries his own flag (LAN-3: the red one)
    const flag = (i: number): FlagKey | null => (!ships[i] || !known[i]?.shown || this.saleHidden[i] ? null : seeAll || (known[i]?.level ?? 0) >= 3 ? (ships[i]!.struck ? 'struck' : renegadeFlag(nationOf(i), ships[i]!.id)) : null); // M4-1: a struck ship shows the white flag
    const detail = (i: number): 0 | 1 | 2 => (known[i]?.shown ? known[i]!.detail : 0);
    // 3l: the Christmas skin; 10% of the ships (at least one) carry snow and a wreath beside the flag.
    this.xmas.enabled = v.christmas && isChristmasNow();
    this.islands.setWinter(this.xmas.enabled);
    const idKey = ships.map((sh) => sh.id).join(',');
    if (idKey !== this.xmasKey) {
      this.xmasKey = idKey;
      this.xmasShips = xmasShipIds(this.arenaSeed, ships.map((sh) => sh.id));
    }
    const xmasShip = (i: number): boolean => this.xmas.enabled && !!ships[i] && !ships[i]!.sunk && this.xmasShips.has(ships[i]!.id) && (known[i]?.shown ?? false);
    this.xmas.ships(this.shipImages, this.sailImages, xmasShip);
    // (M4f-1: the bars are drawn after the camera has moved, in screen places.)
    const drawBars = (): void => {
      const centre = { x: (cam.scrollX + cam.width / 2) / s, y: (cam.scrollY + cam.height / 2) / s };
      const onScreen = poses.map((p) => {
        if (!p) return undefined;
        const q = worldToScreen(p, centre, s, this.turn, cam.width, cam.height);
        return { x: q.x / s, y: q.y / s, headingRad: p.headingRad + this.turn };
      });
      this.shipBars.update(ships, onScreen, s, v.shipBars, (i) => !this.arena && i === this.focusIndex, wanted, flag, detail, (i) => known[i]?.dot ?? false, xmasShip, (i) => (ships[i] ? caravanMarkOf(this.sim.world, ships[i]!.id) : null));
    };
    this.islands.update(s, cam, turned);
    this.portTowns.update(s, worldSeconds(this.sim.world), v.shipArt, v.detailAtZoom, this.turn);
    this.lighthouses.update(s, worldSeconds(this.sim.world), this.sim.world);
    if (v.economyWindow) {
      v.economyWindow = false; // E1-4: the gears item is a button: it shows the window for 30 s
      this.economyWindow.show(this.time.now);
    }
    this.economyWindow.update(this.time.now, this.sim.world.tick, () => {
      const t = Math.floor(worldSeconds(this.sim.world));
      return economyReport(this.sim.world, PORTS, `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`);
    });
    const portNotes = v.portStats;
    this.updatePortCard();
    if (onTheSecond(this.sim.world)) this.portTowns.setPoor(new Set(PORTS.filter((_p, k) => portPoor(this.sim.world, k) === true).map((p) => p.name)));
    if (onTheSecond(this.sim.world) || this.portNotesOn !== portNotes) {
      this.portNotesOn = portNotes;
      const stats = (this.arena ? this.arenaLog : this.battleLog).portStats;
      this.portTowns.setNotes(portNotes ? new Map(PORTS.map((p, k) => [p.name, stats.label(k, this.sim.world.economy?.ports[k])])) : null);
    }
    const watched = this.sim.world.ships[this.focusIndex];
    this.portMarks.update(s, this.time.now / 1000, watched?.offender && !watched.sunk ? watched.offender.port : -1);
    this.villageMarks.update(s, this.time.now / 1000, this.arena ? spectatorVillages(this.sim.world) : !this.sim.world.villages ? NO_VILLAGES : chartVillages(this.sim.world, this.ship(this.myId)), VILLAGE_PIERS, this.turn);
    // M4b step 5a: fog is in the rules now (world.fog); the panel's "fog" switch adds or takes away the banks.
    if (!v.fog && this.sim.world.fog) delete this.sim.world.fog;
    if (v.fog && !this.sim.world.fog) this.sim.world.fog = makeFog(this.arenaSeed + this.sim.world.tick);
    this.fog.update(this.sim.world.fog, this.sim.world.wind, s, v.fog);
    if (this.pendingToast && !this.choiceNote && prizeWindowOf(this.sim.world, this.myId) === undefined) {
      this.boardToast = { toast: this.pendingToast, until: this.time.now + toastMs(10000) };
      this.pendingToast = null;
    }
    const events = this.sim.takeEvents();
    tallyM4(this.m4, events, this.sim.world.ships[this.focusIndex]?.id ?? this.myId);
    if (this.arena) this.recordArena(events, seconds);
    else if (this.started) this.recordBattle(events);
    for (const e of events) {
      if (this.arena) break; // the battle counters are for your own ship only
      if (e.type === 'gunFired' && e.shipId === this.myId) this.ballsFired++;
      if (e.type === 'respawn') forgetShip(this.rosterMemory, e.shipId); // LIFE-1: a new ship, a stranger
      if (e.type === 'hit' && e.byShipId === this.myId && e.zone === 'hull') this.hullHits++;
      if (e.type === 'gunFired' && e.shipId !== this.myId) this.enemyBalls++;
      if (e.type === 'hit' && e.byShipId !== this.myId && e.shipId === this.myId && e.zone === 'hull') this.enemyHullHits++;
      if (e.type === 'sunk' && e.shipId === this.myId) this.sunkBy = e.byShipId;
      if ((e.type === 'hit' && e.shipId === this.myId && e.byShipId !== this.myId) || (e.type === 'villageFired' && e.targetId === this.myId)) this.dangerUntil = worldSeconds(this.sim.world) + viewJson.screenMode.quietSeconds; // MOB-1: the guns come up
      this.boardScreen.onEvent(e, this.myId);
      this.villageScreen.onEvent(e, this.myId);
      if (e.type === 'goalDone' || e.type === 'goalFailed') this.onGoalEvent(e);
      if (e.type === 'daylight' || (e.type === 'lanterns' && e.shipId === this.myId)) {
        // LS-2: night falls, dawn breaks; your lanterns lit or dark
        const me = this.ship(this.myId);
        const nm = e.type === 'daylight' ? phaseMessage(e.phase, me && !this.arena ? lanternsLit(me) : null) : { title: 'LANTERNS', line: e.on ? 'LIT: YOU ARE SEEN FAR OFF AT NIGHT' : `PUT OUT: YOU SAIL DARK, AT NIGHT ${Math.round((1 - DAYLIGHT.darkSpeedFactor) * 100)}% SLOWER`, good: true };
        if (nm) {
          this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...nm });
          this.boardToast = { toast: nm, until: this.time.now + toastMs(6000) };
        }
      }
      const sm = standingMessage(e, this.myId) ?? governorMessage(e, this.myId); // CR-0: a side thinks otherwise of the free captain
      if (sm) {
        this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...sm });
        this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `CAREER: ${sm.title}. ${sm.line}`);
        this.boardToast = { toast: sm, until: this.time.now + toastMs(9000) };
      }
      const wm = weatherMessage(e, this.myId); // LS-3: a split sail, a waterspout
      if (wm) {
        this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...wm });
        this.boardToast = { toast: wm, until: this.time.now + toastMs(7000) };
      }
      const lm = legendMessage(e, this.myId, this.ship(this.myId)); // LS-5: whirlpool, the Dutchman, the kraken
      if (lm) {
        this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...lm });
        if ((e.type === 'dutchmanBorn' || e.type === 'dutchmanMet') && !this.arena && this.textures.exists('dutchman_32_1x')) {
          // LS-7: the lookout's call and the bosun's cry come on a card with her picture (the frame points her as she sails)
          const d = this.sim.world.legends?.dutchman;
          const opts = { tall: true, title: lm.title, body: lm.line, frame: d ? directionFrame(d.headingRad, 32) : 4 };
          this.openCard(this.legendCard, e.type === 'dutchmanMet' ? { ...opts, onTitle: () => this.openLegendStory() } : opts);
        } else if (MYSTIC_EVENTS.has(e.type) && !this.arena) {
          // LS-7b / LS-8: the curse, the victory, the Drowned, the kraken: every mystic message is a neon card in the middle of the screen
          this.openCard(this.mysticCard, { title: lm.title, body: lm.line, seconds: e.type === 'dutchmanCurse' ? 14 : 9, tall: true });
        } else if (e.type === 'hydraHit' || e.type === 'hydraGrown') this.say(lm.title, lm.good, 2200); // HYD-1: in the middle of a fight: short words, no parchment
        else this.boardToast = { toast: lm, until: this.time.now + (e.type === 'hydraRises' ? 4500 : toastMs(8000)) };
      }
      this.mythView.note(e);
      this.hydraView.note(e);
      const myth = this.arena ? null : mythMessage(e, this.myId, this.ship(this.myId)); // FUN-2
      if (myth) {
        this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...myth });
        this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `MYTH: ${myth.title} ${myth.line}`);
        this.boardToast = { toast: myth, until: this.time.now + toastMs(e.type === 'elmo' ? 6000 : 9000) };
      }
      const fm = findMessage(e, this.ship(this.myId)); // LS-1 (D110): finds at sea
      if (fm) {
        this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...fm });
        this.boardToast = { toast: fm, until: this.time.now + toastMs(8000) };
      }
      const tm = treasureMessage(e, this.ship(this.myId)); // LS-4 (D110): treasure maps, digging, secret places
      if (tm) {
        this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...tm });
        this.boardToast = { toast: tm, until: this.time.now + toastMs(8000) };
      }
      if (e.type === 'treasureDug' && e.shipId === this.myId && this.goal && noteDug(this.goal, e.empty ? 0 : e.gold)) this.goalFlashUntil = worldSeconds(this.sim.world) + 8; // LS-4: "find the treasure"
      const vt = villageToast(this.sim.world, e, this.myId); // VIL-2
      if (vt) this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...vt });
      // 13c (your test 12 Dec: an attack on your village was seen only in the MESSAGES list): the news of your own villages (alarm, lost, held, fight) also shows near the ship for 15 s.
      if (vt && ((e.type === 'villageSiege' && !this.villageScreen.isOpen()) || e.type === 'villageFired' || e.type === 'villageGunHit' || e.type === 'villageTerms' || (e.type === 'villageStormed' && e.shipId !== this.myId))) this.boardToast = { toast: vt, until: this.time.now + toastMs(15000) };
      if (e.type === 'manoeuvre' && e.shipId === this.myId) {
        const news = manoeuvreNews(e); // ST-3
        this.say(news.words, news.good, 2500);
      }
      if (e.type === 'helm' && e.shipId === this.myId && (e.what === 'alarm' || e.what === 'evade' || e.what === 'attack' || e.what === 'alongside')) {
        // SO-1: the ship's bell: three strokes for the alarm, one for bearing away
        const mine = this.ship(this.myId);
        if (mine) for (let i = 0; i < (e.what === 'alarm' ? 3 : 1); i++) this.time.delayedCall(i * 500, () => this.sounds.play('bell', mine.x, mine.y, mine, 400, 0.8, 0));
      }
      const toast = boardingToast(e, this.myId);
      if (toast) this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), title: toast.title, line: toast.line, good: toast.good });
      if (toast && e.type === 'captured') this.pendingToast = toast; // M4-7: the win message comes after the plunder window and its note
      else if (toast) this.boardToast = { toast, until: this.time.now + 10000 };
      if (e.type === 'captured') {
        if (e.byShipId === this.myId) this.lastPlunder = { gold: e.gold, cargoT: e.cargoT, joined: e.joined };
        if (e.shipId === this.myId) this.capturedBy = e.byShipId;
      }
      // M4-4: a ship you take (as a prize or as your new ship) counts for the goal like a ship you sank; a sunk one is counted by its `sunk` event.
      if (e.type === 'prizeChoice' && e.byShipId === this.myId && (e.choice === 'prize' || e.choice === 'take') && this.goal) {
        const afloat = this.sim.world.ships.filter((sh) => sh.id !== this.myId && sh.id !== e.shipId && !sh.sunk && sh.team !== (this.ship(this.myId)?.team ?? 0)).length;
        // M4c-1: a ship of your own side that you took (not likely) is no goal; "take a prize" is done by any enemy prize.
        const wasFriend = this.sim.world.ships.find((sh) => sh.id === e.shipId)?.prizeOf?.team === (this.ship(this.myId)?.team ?? 0);
        if (!wasFriend && (noteCaptured(this.goal) || noteSunk(this.goal, e.shipId, this.myId, this.myId, afloat))) this.goalFlashUntil = worldSeconds(this.sim.world) + 8;
      }
      if (e.type === 'sunk' && e.shipId !== this.myId && e.byShipId !== ABANDONED && this.goal) {
        const myTeam = this.ship(this.myId)?.team ?? 0;
        const afloat = this.sim.world.ships.filter((sh) => sh.id !== this.myId && !sh.sunk && (this.side === 'renegade' || sh.team !== myTeam)).length;
        const wasFriend = this.side !== 'renegade' && this.ship(e.shipId)?.team === myTeam; // M4c-1: a friend that went down is no kill
        if (!wasFriend && noteSunk(this.goal, e.shipId, e.byShipId, this.myId, afloat)) this.goalFlashUntil = worldSeconds(this.sim.world) + 8;
      }
      if (e.type === 'sunk' && e.shipId === this.myId && this.goal && noteLost(this.goal)) this.goalFlashUntil = worldSeconds(this.sim.world) + 8; // M4g-6: "survive" lost
      const cm = captainMessage(e, this.myId); // CR-2
      if (cm) {
        const { toast, ...m } = cm;
        this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...m });
        this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `CAPTAIN: ${m.title} ${m.line}`);
        if (toast) this.boardToast = { toast: m, until: this.time.now + toastMs(7000) };
      }
      const am = aboardMessage(e, this.myId) ?? diceMessage(e, this.myId); // FUN-1
      if (am) {
        const { toast, ...m } = am;
        if (e.type !== 'dice' || toast) this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...m });
        this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `ON BOARD: ${m.title} ${m.line}`);
        const mine = this.ship(this.myId);
        if (toast && !(mine && allHands(this.sim.world, mine))) this.boardToast = { toast: m, until: this.time.now + toastMs(8000) };
      }
      const nm = nameMessage(e, this.myId); // REP-1
      if (nm) {
        const { toast, ...m } = nm;
        this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...m });
        this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `NAME: ${m.title}: ${m.line}`);
        if (toast) this.boardToast = { toast: m, until: this.time.now + toastMs(7000) };
      }
      const rm = refitMessage(e, this.myId, (i) => PORTS[i]?.name ?? '?'); // SH-1
      if (rm) {
        this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...rm });
        this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `SHIPYARD: ${rm.line}`);
      }
      if (e.type === 'rumourBought' && e.shipId === this.myId) { // TAV-1: the scroll, the message, the task
        const r = rumoursOf(this.sim.world, this.myId).find((q) => q.id === e.rumourId);
        if (r) {
          const text = rumourText(this.sim.world, r, PORTS);
          const t = worldSeconds(this.sim.world);
          const line = `${text.line} (PAID ${e.gold} GOLD)`;
          this.messageLog.add({ atSeconds: t, title: 'RUMOUR', line, good: true });
          this.battleLog.add(t, `TAVERN: ${line}`);
          this.tavern.tell(text);
        }
      }
      if (e.type === 'rumourOver' && e.shipId === this.myId) {
        const t = worldSeconds(this.sim.world);
        const what = { treasure: 'THE BURIED GOLD', merchant: 'THE LADEN MERCHANT', village: 'THE FULL CHEST', outlaw: 'THE OUTLAW', informer: 'YOUR MAN IN THE VILLAGE' }[e.kind];
        const line = e.why === 'stale' ? `THE NEWS OF ${what} IS STALE NOW` : e.why === 'dropped' ? `YOU GIVE UP ${what}` : e.why === 'taken' ? `${what}: ${this.captainName(e.byShipId)} WAS FASTER` : `${what} IS NO MORE TO BE HAD`;
        this.messageLog.add({ atSeconds: t, title: 'RUMOUR', line, good: false });
        this.battleLog.add(t, `TAVERN: ${line}`);
      }
      if (e.type === 'contractStage' && e.shipId === this.myId) this.say(e.kind === 'epicMap' ? `YOU HAVE THE MAP: BRING IT TO ${e.toName.toUpperCase()}` : `THE BEAK IS YOURS: BRING IT TO ${e.toName.toUpperCase()}`, true, 6000);
      if (e.type === 'contractWait' && e.shipId === this.myId) this.say('THE CONTACT MEETS YOU ONLY IN THE DARK: WAIT HERE', true, 5000);
      if ((e.type === 'contractAccepted' || e.type === 'contractDone' || e.type === 'contractFailed') && e.shipId === this.myId) {
        // LS-6: the quest board's jobs
        const KIND = { valuables: 'THE VALUABLES', spy: 'THE SPY', vip: 'THE VIP', agent: 'THE AGENT', scout: 'THE SCOUT', hunt: 'THE HUNT', blockade: 'THE CARGO', alive: 'THE CAPTAIN', relief: 'THE VILLAGE', warrant: 'THE HUNT', guard: 'THE MERCHANT', epicMap: 'THE PIRATES MAP', epicBeak: 'THE KRAKEN BEAK' }[e.kind];
        const goalName = (e.type === 'contractAccepted' || e.type === 'contractDone' ? e.toName ?? PORTS[e.toPort]?.name ?? '?' : '?').toUpperCase();
        const t = worldSeconds(this.sim.world);
        let title = 'JOB';
        let line = '';
        let good = true;
        if (e.type === 'contractAccepted' && (isSpecial(e.kind) || e.kind === 'hunt' || e.kind === 'epicMap' || e.kind === 'epicBeak')) {
          title = isSpecial(e.kind) ? 'SPECIAL JOB' : e.kind === 'hunt' ? 'HUNT' : 'EPIC JOB';
          line = isSpecial(e.kind) ? missionTaken(e.kind, goalName, e.pay) : e.kind === 'hunt' ? `HUNT THE ${goalName} (SINK OR TAKE HER) FOR ${e.pay} GOLD. SHE IS ${this.huntWhere()}` : e.kind === 'epicMap' ? `FETCH THE PIRATES MAP AT ${goalName}, THEN HOME FOR ${e.pay} GOLD. THE PIRATES WILL HUNT YOU` : `SLAY THE KRAKEN IN THE FAR NORTH AND BRING THE BEAK HOME FOR ${e.pay} GOLD`;
        } else if (e.type === 'contractAccepted') line = `${KIND} ABOARD: TO ${goalName}${e.kind === 'agent' ? ' (THE CENTRE CIRCLE)' : ''}${e.nightOnly ? ', AFTER DARK' : ''} FOR ${e.pay} GOLD`;
        else if (e.type === 'contractDone') {
          title = 'JOB DONE';
          line = isSpecial(e.kind) ? `${missionDone(e.kind, goalName)}: ${e.gold} GOLD PAID${e.jobs ? ` (JOB ${e.jobs} DONE)` : ''}` : e.kind === 'hunt' ? `THE ${goalName} IS YOURS: ${e.gold} GOLD PAID${e.jobs ? ` (JOB ${e.jobs} DONE)` : ''}` : e.kind === 'epicMap' || e.kind === 'epicBeak' ? `GREAT DEED! ${e.gold} GOLD PAID${e.jobs ? ` (JOB ${e.jobs} DONE)` : ''}` : `${KIND} ${e.kind === 'scout' ? 'MET AT' : 'LANDED AT'} ${goalName}: ${e.gold} GOLD PAID${e.jobs ? ` (JOB ${e.jobs} DONE)` : ''}`;
        } else {
          title = e.reason === 'abandoned' ? 'JOB GIVEN UP' : 'JOB LOST';
          good = false;
          line = orderLost(e.kind, e.reason) ?? (e.reason === 'taken' ? `${this.captainName(e.byShipId)} DID THE JOB FIRST: NO PAY FOR YOU` : e.reason === 'fallen' ? 'THE VILLAGE HAS FALLEN' : e.reason === 'held' ? 'THE VILLAGE HELD OUT WITHOUT YOU: NO PAY' : e.reason === 'gone' ? (e.kind === 'alive' ? 'NOBODY CAN TAKE HIM ALIVE NOW' : e.kind === 'relief' ? 'THERE IS NOTHING TO RELIEVE ANY MORE' : 'THE HUNTED SHIP IS GONE: SOMEBODY ELSE SANK HER') : e.reason === 'late' ? `${KIND} WAITED TOO LONG` : e.reason === 'lost' ? `${KIND} WENT DOWN WITH YOUR SHIP` : `YOU GAVE UP THE JOB`);
        }
        this.messageLog.add({ atSeconds: t, title, line, good });
        this.battleLog.add(t, `CONTRACT: ${title} ${line}`);
        // LS-7b (your test 19 Dec): a card in the middle of the screen, not only a line in the messages
        if (!this.arena && !this.roster.isExpanded()) { // TAV-4: a job given up in GOALS needs no card over that window
          const pay = e.type === 'contractAccepted' ? e.pay : e.type === 'contractDone' ? e.gold : 0;
          const card =
            e.type === 'contractAccepted'
              ? { title: isSpecial(e.kind) ? 'SPECIAL JOB' : 'JOB TAKEN', body: isSpecial(e.kind) ? line : `${line}. DELIVER IT SAFE: IF YOUR SHIP SINKS OR THE TIME RUNS OUT, THE JOB IS LOST.`, seconds: isSpecial(e.kind) ? 11 : 7 }
              : e.type === 'contractDone'
                ? { title: 'JOB DONE! WELL SAILED, CAPTAIN!', body: `${line}. ${pay} GOLD IS IN YOUR CHEST. THE PORT REMEMBERS A CAPTAIN WHO KEEPS HIS WORD.`, seconds: 9 }
                : { title: title, body: line, seconds: 7 };
          this.openCard(this.jobCard, card);
          const mine = this.ship(this.myId);
          if (mine && e.type === 'contractDone') this.sounds.play('bell', mine.x, mine.y, mine, 400, 0.8, 300);
        }
      }
      if (e.type === 'jobNews' && e.shipId === this.myId) { // CR-3b
        const mine = this.ship(this.myId);
        const about = e.what === 'far' ? this.ship(contractOf(this.sim.world, this.myId)?.wardId ?? -1) : e.otherId !== undefined ? this.ship(e.otherId) : undefined;
        const m = jobNews(e, mine && about ? whereWords(mine, about).toUpperCase() : '');
        this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...m });
        this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `JOB: ${m.title} ${m.line}`);
        this.boardToast = { toast: m, until: this.time.now + toastMs(8000) };
      }
      if (e.type === 'reliefHour' && contractOf(this.sim.world, this.myId)?.toVillage === e.villageId) {
        const at = this.sim.world.villages?.find((q) => q.id === e.villageId)?.name.toUpperCase() ?? 'THE VILLAGE';
        const m = { title: `THEY GO FOR ${at}!`, line: 'THE RAIDER MAKES FOR THE PIER. STOP HIM AT SEA, OR LIE AT THE PIER AND COMMAND THE WALLS', good: false };
        this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...m });
        this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `MISSION: ${m.title}`);
        this.boardToast = { toast: m, until: this.time.now + toastMs(10000) };
      }
      if (e.type === 'hit' && e.byShipId === this.myId && e.zone === 'hull') this.myDuelHullHits++;
      if (e.type === 'villageStormed' && e.won && e.shipId === this.myId) this.postAsUsual(e.villageId);
      if (e.type === 'villageStormed' && e.won && e.shipId === this.myId && this.goal && noteVillage(this.goal)) this.goalFlashUntil = worldSeconds(this.sim.world) + 8; // MP-13: "take villages"
      if (e.type === 'happeningTaken' && e.kind === 'castaways' && e.men > 0 && e.shipId === this.myId && this.goal && noteRescue(this.goal)) this.goalFlashUntil = worldSeconds(this.sim.world) + 8; // LS-1: "rescue castaways"
      if (this.goal && noteGold(this.goal, goldOfEvent(e, this.myId))) this.goalFlashUntil = worldSeconds(this.sim.world) + 8; // M4g-3 (D99): "earn gold"
    }
    if (this.goal && this.goal.status === 'open' && this.goal.goal.kind === 'survive' && noteTime(this.goal, worldSeconds(this.sim.world))) this.goalFlashUntil = worldSeconds(this.sim.world) + 8; // M4g-6: "survive N minutes"
    if (this.goal && this.goal.status === 'open' && this.goal.goal.kind === 'carry') {
      // LS-5c: valuables / spy / VIP: aboard in the first port, landed in the second.
      const clockS = worldSeconds(this.sim.world);
      this.goal.clockS = clockS;
      const g = this.goal.goal;
      const r = noteCarry(this.goal, this.ship(this.myId), clockS, PORTS);
      if (r === 'loaded') {
        const word = g.what === 'valuables' ? 'THE VALUABLES ARE ABOARD' : g.what === 'spy' ? 'THE SPY IS ABOARD' : 'THE VIP IS ABOARD';
        this.messageLog.add({ atSeconds: clockS, title: 'GOAL', line: `${word}: SAIL TO ${g.toName.toUpperCase()}${g.limitMin ? ` WITHIN ${g.limitMin} MIN` : ''}`, good: true });
        this.battleLog.add(clockS, goalLine(this.goal, (id) => who(this.sim.world, id)));
        this.goalFlashUntil = clockS + 8;
      } else if (r === 'done' || r === 'failed') this.goalFlashUntil = clockS + 8;
    }
    if (this.goal && this.goal.status === 'open' && this.goal.goal.kind === 'reachPort' && noteArrived(this.goal, this.ship(this.myId), PORTS)) this.goalFlashUntil = worldSeconds(this.sim.world) + 8; // "reach a port"
    if (this.goal && this.goal.status !== 'open' && this.goalEndS >= 0 && worldSeconds(this.sim.world) >= this.goalEndS + FLEET.nextGoalSeconds && !this.ship(this.myId)?.sunk && !this.lanOn()) this.nextGoal();
    if (this.goal && this.goal.status !== 'open' && !this.goalLogged) {
      this.goalLogged = true;
      this.goalEndS = worldSeconds(this.sim.world);
      const done = this.goal.status === 'done';
      this.messageLog.add({ atSeconds: this.goalEndS, title: done ? 'GOAL DONE' : 'GOAL LOST', line: `${goalLine(this.goal, (id) => this.goalNameOf(id)).replace(/^GOAL (DONE|LOST): /, '')}. A NEW GOAL SOON`, good: done });
      this.battleLog.add(this.sim.world.tick * STEP_SECONDS, goalLine(this.goal, (id) => who(this.sim.world, id)));
    }
    // M4b step 5a: no smoke, flash, sound or balls of a ship you cannot see or hear (a shot reveals the shooter
    // within revealM, so this hides only far-off gunfire).
    const seenEvents = events.filter((e) => e.type !== 'gunFired' || shotSeen(known, this.sim.world, e.shipId, seeAll));
    this.playJuice(seenEvents, halfW);
    this.cannonballs.play(seenEvents, s, this.sim.world.wind, (id) => this.ship(id)?.headingRad);
    this.cannonballs.burn(this.sim.world.ships.filter((sh, i) => (known[i]?.shown ?? true) && !sh.sunk), s, this.sim.world.wind, this.paused ? 0 : seconds); // ST-2
    this.cannonballs.update(this.sim.world.balls.filter((b) => shotSeen(known, this.sim.world, b.shipId, seeAll)), alpha * STEP_SECONDS, s, seconds);

    const me = poses[this.focusIndex];
    const myShip = this.sim.world.ships[this.focusIndex];
    if (!me || !myShip) return;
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
    this.restoreElevationWhenFired();
    this.aimNote.setVisible(this.time.now < this.aimNoteUntil).setPosition(Math.round(this.scale.width / 2), Math.round(this.scale.height * (this.touch ? 0.34 : 0.2)));
    const nearFoe = this.sim.world.ships.some((sh) => sh.id !== this.myId && !sh.sunk && sh.team !== myShip.team && !sh.abandoned && (this.knownIds.get(sh.id) ?? false) && Math.hypot(sh.x - myShip.x, sh.y - myShip.y) <= FIRE_BUTTONS_RANGE_M);
    if (nearFoe) this.contactUntil = Math.max(this.contactUntil, this.time.now + 4000);
    if (this.touch) {
      this.stepScreen(myShip);
      const slot = ammoSlots(myShip).find((x) => x.loaded);
      this.touch.setFight(this.time.now < this.contactUntil);
      this.touch.setReload(myShip.reloadPort, myShip.reloadStarboard, myShip.reloadBow ?? 0, myShip.reloadStern ?? 0, (SHIP_CLASSES[myShip.shipClass]?.sternGuns ?? 0) > 0, (SHIP_CLASSES[myShip.shipClass]?.bowGuns ?? 0) > 0);
      if (slot) this.touch.setShot(slot.type, slot.count);
    }
    this.auction.update(this.sim.world, s, seconds);
    this.stepSales(seconds);
    this.lifeboats.update(this.sim.world, s, seconds);
    this.finds.update(this.sim.world, knownFinds(this.sim.world, this.sim.world.ships[this.focusIndex]?.id ?? this.myId, seeAll), s, seconds); // LS-1
    this.treasureView.update(this.sim.world, this.sim.world.ships[this.focusIndex]?.id ?? this.myId, seeAll, s, seconds); // LS-4
    {
      // LS-2: the night: the veil, the lanterns of the ships you see, the town windows, the lighthouses, the sun / moon icon
      const mb = this.minimap.bounds();
      const centre = this.cameraCentre ?? { x: 0, y: 0 };
      try {
        this.weatherView.update(this.sim.world, s, seconds, { x: centre.x, y: centre.y, half: Math.max(this.scale.width, this.scale.height) / s / 2 + 120 }); // LS-3
      } catch (e) {
        if (!this.weatherFailed) this.battleLog.add(worldSeconds(this.sim.world), `WEATHER VIEW ERROR: ${String(e).slice(0, 200)}`); // HC-5: a broken picture of the weather must not stop the frame (the camera, the keys)
        this.weatherFailed = true;
      }
      this.noteWeather();
      this.legendCard.update(this.ordersWindow.isOpen() && !this.lanOn() ? 0 : seconds);
      this.legendStory.update(this.ordersWindow.isOpen() && !this.lanOn() ? 0 : seconds);
      this.jobCard.update(this.ordersWindow.isOpen() && !this.lanOn() ? 0 : seconds);
      this.mysticCard.update(this.ordersWindow.isOpen() && !this.lanOn() ? 0 : seconds);
      this.legendView.update(this.sim.world, s, seconds, { x: centre.x, y: centre.y, half: Math.max(this.scale.width, this.scale.height) / s / 2 + 120 }, this.ship(this.myId), seeAll, this.turn); // LS-5 / LS-7
      this.hydraView.update(this.sim.world, s, seconds, { x: centre.x, y: centre.y, half: Math.max(this.scale.width, this.scale.height) / s / 2 + 120 }, this.turn); // HYD-1
      this.mythView.update(this.sim.world, s, seconds, { x: centre.x, y: centre.y, half: Math.max(this.scale.width, this.scale.height) / s / 2 + 120 }, this.arena ? undefined : this.ship(this.myId), (i) => seeAll || !!known[i]?.shown || this.sim.world.ships[i]?.id === this.myId, this.turn); // FUN-2
      const listener = this.arena ? undefined : this.ship(this.myId);
      if (listener && !listener.sunk && this.time.now >= this.songAgainAt && songAt(this.sim.world, listener)) {
        this.songAgainAt = this.time.now + 7200; // the song goes on as long as you are in it
        this.sounds.play('siren-song', centre.x, centre.y, centre, 400, 0.8, 0);
      }
      this.night.update(this.sim.world, this.sim.world.ships, (i) => seeAll || !!known[i]?.shown || !!known[i]?.dot || this.sim.world.ships[i]?.id === this.myId, this.arena ? undefined : this.ship(this.myId), s, seconds, { w: this.scale.width, h: this.scale.height }, { x: centre.x, y: centre.y, half: Math.max(this.scale.width, this.scale.height) / s / 2 + 120 }, this.touch !== null && !this.arena ? null : mb ? { x: mb.x - 34, y: mb.y + 2 } : { x: this.scale.width - 220, y: 6 });
    }
    this.boardScreen.update(this.sim.world, seconds);
    this.announce.update(seconds);
    if (!this.arena) {
      const away = this.boardScreen.isOpen();
      const gone = away || this.ended; // AU2-1a: END GAME in the pause over a siege: the verdict must not lie under the village
      this.villageScreen.update(gone ? null : homeView(this.sim.world, this.myId), gone ? null : assaultView(this.sim.world, this.myId), gone ? null : wallsView(this.sim.world, this.myId), seconds, this.lanOn());
      const danger = this.lanOn() && !away ? defenceView(this.sim.world, this.myId) : null;
      if (danger?.canCommand && homeView(this.sim.world, this.myId)?.villageId === danger.villageId && this.wallsAsked !== `${danger.villageId}-${danger.attackerId}`) {
        // LAN-4: you stand in your village when their boats come: the garrison window turns into the defence (once for each attacker)
        this.wallsAsked = `${danger.villageId}-${danger.attackerId}`;
        this.sim.queueCommand({ type: 'villageCommand', shipId: this.myId, villageId: danger.villageId, on: true });
      }
      const covered = away || this.arena || !this.started || this.paused || this.ended || this.villageScreen.isOpen() || this.chart.isOpen() || this.portCard.isOpen() || this.houseOpen() || this.messages.windowOpen() || this.roster.isExpanded() || this.shipConsole.isShown() || this.banner.isShown();
      this.woundBar.update(covered || this.arena ? null : woundRow(myShip, hudLayout(this.scale.width, this.scale.height, this.touch !== null, this.hud.isShipOpen()), this.touch !== null), this.time.now / 1000);
      this.stepHelmPad(myShip, covered);
      this.defenceCard.update(covered ? null : defenceView(this.sim.world, this.myId), this.scale.width, this.scale.height);
    }
    const fight = this.fightWindow();
    this.screenFit.setFight(fight); // UI-11
    if (fight !== this.pauseOverFight) {
      this.pauseOverFight = fight;
      this.pauseMenu.raise(fight); // AU2-1a
      if (this.paused) this.showPauseMenu();
    }
    this.panel.setShown(!this.boardScreen.isOpen() && !this.villageScreen.isOpen());
    this.lanTools?.setShown(!this.boardScreen.isOpen() && !this.villageScreen.isOpen(), this.touch === null || !!this.arena);
    this.rings.update(me.x, me.y, me.headingRad, s);
    const myParams = SHIP_CLASSES[myShip.shipClass];
    if (myParams) {
      this.updateAimView(myShip, myParams, seconds);
      this.stepStick(myShip);
      this.stepCourse(myShip);
      this.stepUiLock();
      this.stepOrders(seconds);
      this.stepToastFade();
      if (this.gunArcs) {
        const arcsOn = this.started && !this.arena && !myShip.sunk && !this.chart.isOpen() && !this.boardScreen.isOpen() && !this.villageScreen.isOpen();
        // GH-1: shown while a manned gun loads, you aim, the slider or keys move the guns, a gun note shows, or a foe is near; 4 s after.
        const now = this.time.now;
        const marked = this.touch !== null && rangeMarkShown(now / 1000, this.elevMovedAt);
        const busy = gunsLoading(myShip, myParams) || marked || now < this.aimNoteUntil || now < this.aimShowUntil || now < this.contactUntil || now < this.gunPokeUntil;
        this.gunHudAlpha = stepGunHud(this.gunHud, { nowS: now / 1000, seconds, busy, blocked: !arcsOn || inSafeWater(myShip.x, myShip.y) }, viewJson.gunHud);
        if (this.gunHudAlpha > 0.01) this.gunArcs.update(myShip, myParams, myShip.x, myShip.y, s, this.sim.world.wind.strength, marked ? gunRange(myShip, myParams) : 0, 0.8 * this.gunHudAlpha);
        else this.gunArcs.clear();
      }
      this.neon.update(seconds, s);
      // M4-7: a chaser's diamond only when a foe is in its arc (the first look of a foe, not four sights at once).
      const hostile = this.sim.world.ships.filter((sh) => sh.team !== myShip.team && !sh.abandoned);
      const shown = (['bow', 'stern'] as const).filter((side) => foeInChaserArc(myShip, hostile, side, viewJson.chaserMarkerArcDeg, viewJson.chaserMarkerRangeM));
      this.markers2.update(myShip, myParams, s, this.sim.world.wind.strength, seconds, 0, shown, this.time.now < this.aimShowUntil || hostile.some((sh) => !sh.sunk && Math.hypot(sh.x - myShip.x, sh.y - myShip.y) <= viewJson.sideMarkerRangeM), this.fireMode === 'aimed');
    }

    // 4. The camera (M3 step 8, replaces the camera circle of D43): your ship (or the watched bot) stays in the
    // middle of the screen; under way the view looks ahead along its heading, at most one hull length at full
    // speed (view/combatCamera.ts leadOffset). The lead is smoothed, the ship itself is never left behind.
    // The spyglass (or the panel's "look ahead" off) puts the ship exactly in the middle.
    const spyglassOn = this.spyglassLeft > 0;
    const myClass = SHIP_CLASSES[myShip.shipClass];
    const framed = this.framed === null || spyglassOn || !this.fightView() ? undefined : this.ship(this.framed);
    const goalLead = framed
      ? fightShift(myShip, framed, v.pixelsPerMetre * this.zoomGoal, cam.width, cam.height, this.turn, viewJson.fightCamera) // MOB-2: you and the enemy between the buttons
      : v.combatCamera && !spyglassOn && myClass
        ? leadOffset(me.headingRad, myShip.speed, myClass.maxSpeed, myClass.length * viewJson.cameraLeadHulls, halfW, halfH, viewJson.cameraCircleMaxShare)
        : { x: 0, y: 0 };
    this.cameraLead = smoothToward(this.cameraLead, goalLead, seconds, viewJson.combatCameraSmoothing * 3);
    if (this.freeView) {
      // The arena's free view: W A S D / arrows move it too.
      this.cameraCentre = this.freeView;
    } else {
      this.cameraCentre = { x: me.x + this.cameraLead.x, y: me.y + this.cameraLead.y };
    }
    cam.centerOn(this.cameraCentre.x * s, this.cameraCentre.y * s);
    cam.setRotation(this.turn);
    drawBars();

    // The water slides under the camera. Whole zoom steps keep the water pixels even.
    const z = this.shownZoom;
    this.water.setTileScale(z);
    this.water.setPosition(cam.width / 2, cam.height / 2);
    this.water.tilePositionX = (cam.scrollX + cam.width / 2 - this.water.width / 2) / z;
    this.water.tilePositionY = (cam.scrollY + cam.height / 2 - this.water.height / 2) / z;

    // The chart learns what is on the screen now: islands, and where the other ships are.
    const seaView = {
      minX: this.cameraCentre.x - halfW,
      maxX: this.cameraCentre.x + halfW,
      minY: this.cameraCentre.y - halfH,
      maxY: this.cameraCentre.y + halfH,
    };
    discover(this.chartState, ISLANDS, seaView);
    // A wreck that has melted away is off the chart too.
    const gone = this.sim.world.ships.filter((sh, i) => sh.sunk && wreckGone(this.wreckAge[i] ?? 0, viewJson.wreck)).map((sh) => sh.id);
    const knownById = new Map(this.sim.world.ships.map((sh, i) => [sh.id, !!(known[i]?.shown || known[i]?.dot)]));
    this.knownIds = knownById;
    updateSightings(
      this.chartState,
      this.sim.world.ships.filter((sh, i) => i !== this.focusIndex && !gone.includes(sh.id)),
      seaView,
      // M4b step 3: in a battle a ship is "in sight" when the viewer's ship has it in view (also off the screen), not when it is on the screen.
      seeAll ? undefined : (sh) => knownById.get(sh.id) ?? false,
      myShip.team,
      (sh) => {
        const k = flag(this.sim.world.ships.indexOf(sh)); // M4c-2: the flag as far as it can be seen (a struck ship's white flag is not a nation)
        return k && k !== 'struck' ? k : undefined;
      },
    );
    forget(this.chartState, gone);
    this.chart.setFinds(knownFinds(this.sim.world, this.arena ? (this.sim.world.ships[this.focusIndex]?.id ?? -1) : this.myId, this.arena && observerSeesAll(this.arena, v.botEyes))); // LS-1
    // LS-3b: the watcher of the arena sees every weather cell and waterspout on the chart; a captain does not (his eyes are the weather's first sign)
    this.chart.setTreasure(treasureMarks(this.sim.world, this.arena ? (this.sim.world.ships[this.focusIndex]?.id ?? -1) : this.myId, this.arena && observerSeesAll(this.arena, v.botEyes))); // LS-4
    this.chart.setLegends(legendMarks(this.sim.world, this.ship(this.myId), this.arena && observerSeesAll(this.arena, v.botEyes))); // LS-5b
    this.chart.setWeather(this.arena ? (this.sim.world.weather?.cells ?? []) : [], this.arena ? (this.sim.world.weather?.spouts ?? []) : []);
    this.pinsNow = this.arena || !this.started ? [] : taskPins({ world: this.sim.world, goal: this.shownGoal(), job: contractOf(this.sim.world, this.myId), rumours: rumoursOf(this.sim.world, this.myId), ports: PORTS, sightings: this.chartState.sightings, me: myShip, ward: this.wardShip() }).concat(witnessPins(this.sim.world, this.chartState.sightings), errandPins(this.sim.world, this.myId)); // JOB-1; CR-1: the witnesses
    this.pinsNow = this.pinsNow.concat(this.signPins()); // MOB-5
    this.chart.setPins(this.pinsNow);
    this.minimap.setPins(this.pinsNow);
    this.chart.setVillages(this.arena ? spectatorVillages(this.sim.world) : chartVillages(this.sim.world, myShip)); // VIL-2
    this.chart.update(this.chartState, myShip, this.sim.world.wind, this.arena ? [] : (routeOf(this.sim.world, this.myId)?.points ?? []), !this.arena, this.arena ? [] : (routeOf(this.sim.world, this.myId)?.legs ?? []), this.arena ? [] : (routeOf(this.sim.world, this.myId)?.later ?? []));

    // 5. Edge markers for ships within sighting range that are off the screen.
    const contacts: Contact[] = [];
    // (M4b step 3: in a battle, the ships in view of your ship, at whatever distance it can see them.)
    const enemies = poses.filter((_p, i) => i !== this.focusIndex && !this.sim.world.ships[i]?.sunk && (seeAll || known[i]?.shown || known[i]?.dot));
    for (const p of enemies) {
      const distance = Math.hypot(p.x - me.x, p.y - me.y);
      if (seeAll && distance > viewJson.sightingRange) continue;
      const at = this.toScreen(p.x, p.y, s);
      const sh = this.sim.world.ships[poses.indexOf(p)];
      contacts.push({ screenX: at.x, screenY: at.y, distance, ...(this.sim.world.career && sh && neutralTo(this.sim.world, myShip, sh) ? { calm: true } : {}) });
    }
    const hudRects = hudLayout(cam.width, cam.height, this.touch !== null);
    const buttonRects = this.touch ? this.touchRects(cam.width, cam.height) : [];
    this.markers.update(contacts, cam.width, cam.height, [hudRects.ship, hudRects.target, hudRects.guns, { ...hudRects.minimap, x: hudRects.minimap.x - 40, w: hudRects.minimap.w + 40 }, hudRects.sound, ...(this.touch ? [] : [{ ...goalsIconPc(), w: PAPER_W_PC, h: 42 }]), ...buttonRects]);

    if (this.chart.isOpen() || myShip.sunk || this.endCardsShown()) this.taskPins.hide();
    else this.taskPins.update(this.pinsNow, myShip, (x, y) => this.toScreen(x, y, s), s, cam.width, cam.height, [hudRects.ship, hudRects.target, hudRects.guns, { ...hudRects.minimap, x: hudRects.minimap.x - 40, w: hudRects.minimap.w + 40 }, hudRects.sound, ...buttonRects]);

    // 6. Numbers.
    const layout = this.screenFit.layout;
    this.panel.info.pixelScale = `x${layout.pixelScale} (${layout.width} x ${layout.height})`;
    this.panel.info.view = `${Math.round(halfW * 2)} x ${Math.round(halfH * 2)}`;
    this.panel.info.zoomNow = `x${this.zoomGoal}${this.spyglassLeft > 0 ? ' (spyglass)' : this.zoomGoal !== v.zoom ? ' (auto)' : ''}`;
    const wind = this.sim.world.weather ? { ...this.sim.world.wind, ...windAt(this.sim.world, myShip.x, myShip.y) } : this.sim.world.wind; // LS-3: the wind your ship feels (a squall's gusts)
    const params = SHIP_CLASSES[myShip.shipClass];
    const sailing = params ? sailingInfo(myShip, params, wind) : { twaDeg: 0, share: 0, noGoDeg: 0 };
    // JOB-1 (your wish 22 Dec): the card shows the ship you chase, else the one you aim at, else the nearest foe in view, else a friend.
    const aimId = this.helpOn() ? this.stickShip() : this.touch ? (this.aimTouch?.targetId ?? null) : this.aimLockPc;
    const chaseId = this.chase?.id ?? null;
    const wardId = this.wardShip()?.id; // CR-3b: the merchant in your care is a friend: a raider goes first on the card, no word about raking her
    const picked = pickTarget(this.sim.world.ships.flatMap((sh, i) => (sh.id === myShip.id || sh.sunk ? [] : [{ id: sh.id, distanceM: Math.hypot(sh.x - myShip.x, sh.y - myShip.y), shown: known[i]?.shown ?? true, dot: known[i]?.dot ?? false, friend: sh.team === myShip.team || sh.id === wardId }])), chaseId, aimId);
    const target = picked === null ? undefined : this.ship(picked);
    this.signTarget = target && !target.sunk && target.team !== myShip.team && target.id !== wardId ? target.id : null;
    this.signButton?.update(this.started && !this.paused && !myShip.sunk && !this.ended && !this.chart.isOpen() && !this.touchMenu?.isOpen() && !this.screenTaken() && this.hasMates(), this.signTarget !== null, cam.width, cam.height, this.touch !== null);
    this.cardTargetId = picked;
    const facts = target ? this.targetFacts(myShip, target, known[this.sim.world.ships.indexOf(target)]?.detail ?? 0, flag(this.sim.world.ships.indexOf(target))) : null;
    if (facts && picked === wardId) facts.friend = true;
    const rangeM = params ? gunRange(myShip, params) : 0;
    // Ship centres on the screen: a HUD panel over one of them turns see-through.
    // A wreck never makes a panel see-through: only ships that float count.
    const shipsOnScreen = poses.flatMap((p, i) => (this.sim.world.ships[i]?.sunk || !(known[i]?.shown ?? true) ? [] : [this.toScreen(p.x, p.y, s)]));
    // The minimap's frame: the box that holds the (turned) screen.
    const cosT = Math.abs(Math.cos(this.turn));
    const sinT = Math.abs(Math.sin(this.turn));
    const viewNow = { x: (cam.scrollX + cam.width / 2) / s, y: (cam.scrollY + cam.height / 2) / s, halfW: halfW * cosT + halfH * sinT, halfH: halfW * sinT + halfH * cosT };
    this.minimap.update(v.minimap && !(this.touch !== null && this.chart.isOpen()) && !this.endCardsShown(), this.chartState, myShip, shipsOnScreen, seconds, this.panel.openWidthCss() / layout.cssZoom, viewNow, this.arena ? [] : (routeOf(this.sim.world, this.myId)?.points ?? []), this.arena ? [] : (routeOf(this.sim.world, this.myId)?.legs ?? []), this.arena ? [] : (routeOf(this.sim.world, this.myId)?.later ?? []));
    this.hud.setDebugBeside(this.arena && this.arenaHud.right() > 0 ? { x: this.arenaHud.right() + 10, y: this.arenaHud.top() + 3 } : null);
    this.hud.update({
      soundOn: v.sound,
      autoElevation: this.fireMode === 'aimed',
      autoZoomOn: v.autoZoom,
      spyglassOn: this.spyglassLeft > 0,
      ...(!this.arena && sideOfCaptain(this.sim.world, myShip.id) === 'renegade' ? { myFlag: 'renegade' as const } : {}),
      minimapOn: v.minimap,
      covered: this.chart.isOpen() || this.messages.windowOpen() || this.roster.isExpanded() || this.paused || this.shipConsole.isShown() || this.banner.isShown(),
      ordersOpen: this.ordersWindow.isOpen(),
      repairSeaShare: DAMAGE.repair.seaMaxShare,
      repairPortShare: PORTS.length > 0 ? DAMAGE.port.maxShare : 0,
      safeWater: inSafeWater(myShip.x, myShip.y),
      offender: !myShip.offender ? 'no' : myShip.offender.forgiveLeft < DAMAGE.port.law.forgiveSeconds ? 'outside' : 'inside',
      pardonSeconds: myShip.offender?.forgiveLeft ?? 0,
      ships: shipsOnScreen,
      seconds,
      ship: myShip,
      hullMax: params?.hullPoints ?? 1,
      sailShare: sailShare(myShip),
      crewShare: crewShare(myShip),
      ammoSlots: ammoSlots(myShip),
      gunHudAlpha: this.gunHudAlpha,
      coveredRightPx: this.panel.openWidthCss() / layout.cssZoom,
      sailing,
      wind,
      rangeM,
      target: target
        ? {
            shipClass: target.shipClass,
            distance: Math.hypot(target.x - myShip.x, target.y - myShip.y),
            hull: target.hull,
            hullMax: SHIP_CLASSES[target.shipClass]?.hullPoints ?? 1,
            sunk: target.sunk,
            repairing: target.repairing,
            sailShare: sailShare(target),
            crewShare: crewShare(target),
            // M4b step 3: the card shows only what can be seen from here (class and distance; the hull bar within 450 m; sails and crew within 200 m).
            detail: known[this.sim.world.ships.indexOf(target)]?.detail ?? 0, // M4b step 5a: the same rule as the ship bars
            speedMs: v.shipSpeeds && (known[this.sim.world.ships.indexOf(target)]?.detail ?? 0) > 0 ? target.speed : undefined, // M4d-2: the speed on the card (Y)
            name: facts?.name, // LIFE-1: read off her stern where her flag can be seen
            words: facts ? classWords(facts) : '',
            friend: facts?.friend ?? false,
            chased: target.id === chaseId,
            chosen: target.id === chaseId || target.id === aimId,
            flag: flag(this.sim.world.ships.indexOf(target)), // M4c-2: the target's flag, as far as it can be seen
          }
        : null,
      turnRad: this.turn,
      debug: v.debugText,
      debugMarks: v.debugText ? this.sim.world.bots.flatMap((bot, k, all) => { const m = caravanMarkOf(this.sim.world, bot.shipId); return m ? [{ fromEnd: 2 + (all.length - k), colour: markColour(m) }] : []; }) : [], // the bot lines are followed by '' and the perf line
      debugLines: v.debugText
        ? (this.arena ? ['SPACE next ship  T speed  L log', 'B bot view  + / - zoom  ESC pause', 'H hide this', ''] : []).concat(debugLines({
            ship: myShip,
            sailing,
            wind,
            tick: this.sim.world.tick,
            rangeM,
            ballsFired: this.ballsFired,
            hullHits: this.hullHits,
            gunsPerSide: params?.gunsPerSide ?? 1,
            viewWidthM: halfW * 2,
            viewHeightM: halfH * 2,
            zoom: this.zoomGoal,
            logicalWidth: layout.width,
            logicalHeight: layout.height,
            pixelScale: layout.pixelScale,
          })
            // In the arena you do not steer: the arena keys instead of the ship keys (a shorter box, M3 step 6b).
            .filter((_line, i) => !this.arena || i === 0 || i >= 8))
            // M4-3: surrender, boarding, prizes and cargo of this game, and the state of the ship you sail or follow.
            .concat(['', ...m4TallyLines(this.m4), `mine: taken ${this.m4.myCaptures}, gold ${this.m4.myGold}`, shipM4Tag(this.sim.world, myShip), ''])
            .concat(this.lanLines())
            .concat(this.botLine())
            .concat(['', this.perf.line(this.game.loop.actualFps)])
        : [],
    });
    this.hud.setMenuMode(this.touch !== null && !this.arena);
    this.stepTargetWindow(facts && target ? { id: target.id, facts } : null);
    this.drawRakeSign(myShip, facts && target && !facts.friend && !this.arena ? target : null);
    // 3l: snow and baubles on the plates, the minimap frame and the open chart; a garland on PAUSED / ARENA RESULTS.
    {
      const frames: Rect[] = [...this.hud.plateRects()];
      const mini = this.minimap.bounds();
      if (mini && !this.chart.isOpen()) frames.push(mini);
      this.xmas.frame(this.time.now / 1000, frames, this.chart.bounds(), this.pauseMenu.bounds() ?? this.arenaResults.bounds());
    }

    if (this.arena) this.topPanel?.update(seconds, this.scale.width, this.scale.height, '', false); // (no speed on the chevron: your note 4 Dec)
    else this.topPanel?.hide(); // MOB-1: at sea the menu button took its place
    // 7. The end of the duel: a banner, then "sail again" (button or Enter).
    if (this.arena) {
      this.boardingUi.update(null, null, null, false);
      this.boardingUi.ropes([]);
      this.roster.hide();
      this.messages.hide();
      this.helmNotes.update('', '', { x: 0, y: 0 });
      this.arenaHud.update(this.sim.world, poses, s, myShip.id, this.freeView === null, this.timeScale, clock(this.sim.world.tick * STEP_SECONDS), {
        known,
        decorated: (id) => this.xmas.enabled && this.xmasShips.has(id),
        mark: (id) => caravanMarkOf(this.sim.world, id),
        botEyes: v.botEyes,
        speeds: v.shipSpeeds,
        ships: shipsOnScreen,
        ship: belowPanels(this.hud.shipRect(), this.hud.targetRect()),
        avoid: hudRects.target,
        seconds,
      });
      return;
    }
    // M4b 5d (D75): the list of the other ships (a battle only, not the arena).
    updateRosterMemory(this.rosterMemory, this.sim.world.ships, known, this.myId);
    const shipBox = this.hud.shipRect();
    const nameOf = (id: number): string => this.goalNameOf(id);
    const goalFull = this.started ? goalLine(this.shownGoal(), nameOf) : '';
    // A phone: a shorter line (it must stay clear of the top buttons).
    const goalText = this.touch !== null ? goalFull.replace('GOAL: ', '').replace('THE ', '').replace('GOAL DONE: ', 'DONE: ').replace('GOAL LOST: ', 'LOST: ') : goalFull;
    // M4g-5 (your note 9 Dec): GOALS and MESSAGES are two icons in a column, GOALS on top. JOB-1: each opens one parchment page.
    this.roster.update(this.started, this.touch !== null ? goalsButton(this.scale.width, this.scale.height) : goalsIconPc(), worldSeconds(this.sim.world) < this.goalFlashUntil, () =>
      goalsPage({
        goal: this.shownGoal(),
        job: contractOf(this.sim.world, this.myId),
        drop: this.dropLine(),
        ward: wardWords(this.wardShip(), this.ship(this.myId)),
        tick: this.sim.world.tick,
        nameOf: (id) => this.goalNameOf(id), // the goal names her from the start, met or not
        portName: (i) => PORTS[i]?.name ?? '?',
        rumours: rumoursOf(this.sim.world, this.myId).map((r) => ({ id: r.id, kind: r.kind, line: rumourText(this.sim.world, r, PORTS).line, heardAt: `${houseOf(PORTS[r.port]!).name.toUpperCase()}, ${(PORTS[r.port]?.name ?? '?').toUpperCase()}`, left: (r.expireTick - this.sim.world.tick) / STEPS_PER_SECOND })),
        where: (no) => {
          const pin = this.pinsNow.find((p) => p.no === no);
          return pin ? `${pin.note !== undefined ? `${pin.note}: ` : ''}${whereWords(myShip, pin)}` : '';
        },
      }),
      this.touch === null,
    );
    // A phone: the strip and its list step aside while a boarding message, the plunder window or a banner needs the place (your screenshots 4 Dec).
    const crowded = (this.touch !== null && ((this.boardToast !== null && this.boardToast.until > this.time.now) || this.choiceNote !== null || prizeWindowOf(this.sim.world, this.myId) !== undefined || this.banner.isShown() || this.ended)) || (this.touch === null && v.debugText); // a computer: the help / debug text (H) takes the strip's place
    const career = this.sim.world.career;
    const starShown = this.started && !this.ended && !this.arena && !crowded && !this.boardScreen.isOpen() && !this.villageScreen.isOpen() && !this.chart.isOpen() && !this.banner.isShown();
    const look = !starShown || this.touch !== null ? null : !career || freePoints(career) <= 0 ? 'grey' : learningPlace(this.sim.world, myShip) !== null ? 'blink' : 'gold';
    this.captainStar.update(look, starIcon(this.scale.width, this.scale.height, this.touch !== null, this.roster.bottom() + 4)); // CR-2, UI-10: the third of the column
    this.messages.update(this.messageLog, this.scale.width, this.scale.height, this.touch !== null, crowded || this.touch !== null, this.touch === null ? this.roster.bottom() + 4 : undefined); // (MOB-1: a touch screen opens them from the menu)
    // M4d-3: the sail and gun strips and the shot menu (a phone).
    const shipParams = SHIP_CLASSES[myShip.shipClass];
    if (this.strips && shipParams) {
      const key = `${myShip.shipClass}|${loadableAmmo(myShip)}`;
      if (key !== this.notchCache.key) this.notchCache = { key, notches: gunNotches((deg) => gunRange({ ...myShip, elevationDeg: deg }, shipParams), GUNS.maxElevationDeg) };
      this.strips.update(this.scale.width, this.scale.height, myShip.elevationDeg / GUNS.maxElevationDeg, this.notchCache.notches);
    }
    if (this.touch) {
      this.watchShipPress();
      this.watchSeaPress();
    }
    this.ammoMenu?.update(myShip, this.scale.width, this.scale.height);
    // D73 AUTO / HEADWIND - TACKING, and the bosun's word below half the hull (24 Nov).
    const route = routeOf(this.sim.world, this.myId);
    const full = SHIP_CLASSES[myShip.shipClass]?.hullPoints ?? myShip.hull;
    const bosun = myShip.sunk ? '' : bosunNote(this.bosun, myShip.hull / full, myShip.repairing, worldSeconds(this.sim.world), viewJson.bosunBelowHull, viewJson.bosunSeconds);
    this.helmNotes.update(
      autoNote(!!route && !myShip.sunk, routeTacking(route), route?.course),
      worldSeconds(this.sim.world) < this.goalFlashUntil ? goalText : this.touch !== null ? bosun.replace(', OR ', '\nOR ') : bosun, // the goal's result for 8 s, else the bosun; a phone: two short lines between the buttons
      this.touch !== null ? { x: shipBox.x + 2, y: shipBox.y + shipBox.h + 17 } : { x: shipBox.x, y: shipBox.y - 12 }, // MOB-1: under the status word (the short message stands beside the panel)
      this.touch !== null ? { x: this.scale.width / 2, y: this.scale.height - 40 } : undefined, // a phone: bottom middle, clear of the buttons
      '', // Squadrons 3: no words for the time speed any more: the clock icon shows it (gold: running, orange: held at x1)
    );
    // M4-4: boarding: the hint, the fight bar, the plunder window, the grapple ropes.
    const world = this.sim.world;
    const waiting = this.ordersWindow.isOpen() && !this.lanOn(); // Solo stands still under the orders: a message waits too
    if (waiting && this.boardToast) this.boardToast.until += seconds * 1000;
    if (this.boardingUi.takeToastClose()) this.closeToast(); // LS-8: the X (HC-5: it melts)
    if (this.boardToast && this.boardingUi.takeToastTouch()) this.boardToast.until = Math.max(this.boardToast.until, this.time.now + toastMs(6000)); // LS-7: a message being read stays
    const hint = this.chart.isOpen() || this.targetWindow.isOpen() ? null : (this.actionHint(world, myShip) ?? digBoardHint(world, myShip, this.touch !== null) ?? villageHint(world, myShip, this.touch !== null) ?? boatHint(world, myShip));
    const toastNow = waiting ? null : this.boardToast && this.boardToast.until > this.time.now && !this.anyCardOpen() && !this.targetWindow.isOpen() ? this.boardToast.toast : this.toastFading ? this.toastFading.toast : null;
    const whole = this.stepShortLine(toastNow, hint);
    this.boardingUi.update(this.touch !== null && hint?.reason === 'ok' ? null : hint, this.boardScreen.isOpen() ? null : boardingBar(world, this.myId), this.choiceNote ? null : plunderWindow(world, this.lastPlunder, this.myId), this.touch !== null, this.choiceNote, whole ? toastNow : null, this.windowRects()); // LS-8: a card on the screen hides the little message under it
    this.chart.locked = this.ordersWindow.isOpen() || this.messages.windowOpen() || this.roster.isExpanded();
    this.stepDim();
    this.boardingUi.ropes(
      (world.boardings ?? []).flatMap((b) => {
        const ia = world.ships.findIndex((sh) => sh.id === b.attackerId);
        const ib = world.ships.findIndex((sh) => sh.id === b.defenderId);
        const pa = poses[ia];
        const pb = poses[ib];
        const cls = SHIP_CLASSES[world.ships[ia]?.shipClass ?? ''];
        if (!pa || !pb || !cls) return [];
        const span = (cls.length / 4) * s;
        return [{ ax: pa.x * s, ay: pa.y * s, bx: pb.x * s, by: pb.y * s, hx: Math.cos(pa.headingRad) * span, hy: Math.sin(pa.headingRad) * span }];
      }),
    );
    const mineTeam = myShip.team;
    const foes = this.sim.world.ships.filter((sh) => sh.id !== this.myId && sh.team !== mineTeam && !sh.abandoned); // M4-4: your prizes are no foes
    const takenLine = this.capturedBy > 0 ? `Taken by the ${this.ship(this.capturedBy)?.shipClass ?? 'ship'}'s boarders` : '';
    if (this.boardScreen.isOpen()) {
      // M4e-4: the boarding screen shows its own end card first; the banner comes after CONTINUE.
    } else if (this.lanOn()) {
      this.lanRespawn(myShip); // MP-2: no end banner in a LAN game: a new sloop after a delay; the sea goes on
    } else if (myShip.sunk && this.sim.world.career) {
      this.banner.setButton('A NEW SHIP');
      this.banner.request('lose', takenLine !== '' ? takenLine : `HALF THE GOLD IS SAVED: ${this.sim.world.career.purse ?? 0}`, this.duelStats());
    } else if (myShip.sunk) this.banner.request('lose', takenLine !== '' ? takenLine : this.sunkBy < 0 ? (seaCause(this.sunkBy) ? `Sunk by ${seaCause(this.sunkBy)}` : villageOfOwner(this.sunkBy) > 0 ? 'Sunk by the village guns' : 'Sunk by the shore guns') : `Sunk by ${calledShip(this.sim.world, this.sunkBy)}`, this.duelStats());
    else if (!this.sim.world.fleet && v.targetBehaviour === 'bot' && foes.length > 0 && foes.every((sh) => sh.sunk || this.traderGone(sh, myShip))) {
      // M3 step 7d: a trader that got clean away (beyond TRADER_GONE_M) does not keep the battle going.
      const sunk = foes.filter((sh) => sh.sunk).length;
      const gone = foes.length - sunk;
      const line = gone > 0 ? `${sunk} sunk, ${gone} trader${gone > 1 ? 's' : ''} got away` : foes.length === 1 ? `Enemy ${foes[0]?.shipClass ?? 'ship'} sunk` : `All ${foes.length} enemies sunk`;
      const done = goalBannerWord(this.shownGoal(), nameOf);
      this.banner.request('win', line, this.duelStats(), done !== '' ? 'GOAL DONE!' : undefined); // D77: the title tells the goal is done
    }
    this.banner.update(seconds, this.touch !== null);
    if (this.banner.isShown() && Phaser.Input.Keyboard.JustDown(this.enterKey)) this.sailAgain();
  }

  /** Which whole zoom step to show now. */
  /** M4f-1: the screen place (logical pixels) of a world place (metres), with the camera's turn. */
  private toScreen(x: number, y: number, s: number): { x: number; y: number } {
    const cam = this.cameras.main;
    return worldToScreen({ x, y }, { x: (cam.scrollX + cam.width / 2) / s, y: (cam.scrollY + cam.height / 2) / s }, s, this.turn, cam.width, cam.height);
  }

  /** The opposite: the world place (metres) under a screen place. */
  private toWorld(x: number, y: number, s: number): { x: number; y: number } {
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
    if (!v.autoZoom || !me || this.freeView) return v.zoom;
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
    this.shipConsole.layout(layout.width, layout.height);
    const buttons = hudLayout(layout.width, layout.height, this.touch !== null).sound;
    this.chart.layout(layout.width, layout.height, buttons.y + buttons.h + 6);
    // Phone: the tuning gear, see-through, half over the lower edge of the minimap, near the right edge.
    this.placeGear(layout);
    this.minimap.layout(layout.width, layout.height);
  }

  /** M4e-3: open the boarding screen when your own grapple holds (a struck ship is taken at once and opens nothing). */
  private openBoardingScreen(): void {
    if (this.boardScreen.isOpen()) return;
    const world = this.sim.world;
    const b = boardingOf(world, this.myId);
    if (!b) return;
    const attacking = b.attackerId === this.myId;
    const me = this.ship(this.myId);
    const foe = this.ship(attacking ? b.defenderId : b.attackerId);
    if (!me || !foe) return;
    this.boardScreen.open(world, me, foe, { a: me.nation ?? 'pirates', d: this.sim.world.bots.some((b) => b.renegade && b.shipId === foe.id) && (foe.nation === 'pirates') ? 'renegade' : shownNation(foe, 0, 0) ?? 'pirates' }, attacking ? 'attack' : 'defence');
  }

  /** Keys -> commands. Rudder and elevation are held; sails change one step per key press. */
  private readInput(seconds: number): void {
    // M4e-3: the boarding screen takes Enter / Space (READY), 1-3 (styles), Q W E (where the men go), 4 (AUTO); the ship takes no order meanwhile.
    if (this.villageScreen.isOpen()) {
      // VIL-2: the village screen takes Enter / Esc and the arrows; the ship takes no order meanwhile.
      const KD = Phaser.Input.Keyboard;
      const shift = this.keys.SHIFT.isDown;
      if (this.enterKey && KD.JustDown(this.enterKey)) this.villageScreen.key('enter');
      if (KD.JustDown(this.cursors.left)) this.villageScreen.key(shift ? 'left10' : 'left');
      if (KD.JustDown(this.cursors.right)) this.villageScreen.key(shift ? 'right10' : 'right');
      if (KD.JustDown(this.keys.R)) this.villageScreen.key('rush'); // VIL-4: the style of the next wave
      if (KD.JustDown(this.keys.V)) this.villageScreen.key('volley');
      if (KD.JustDown(this.keys.H)) this.villageScreen.key('hold');
      if (KD.JustDown(this.keys.Q)) this.villageScreen.key('quick'); // VB-2a: the bosun leads, or you again
      [...this.ammoKeys, this.keys.E, this.keys.Z, this.keys.W, this.keys.S, this.keys.G, this.keys.SPACE, this.cursors.up, this.cursors.down].forEach((k) => k && KD.JustDown(k));
      return;
    }
    if (this.boardScreen.isOpen()) {
      const KD = Phaser.Input.Keyboard;
      if ((this.enterKey && KD.JustDown(this.enterKey)) || KD.JustDown(this.keys.SPACE)) this.boardScreen.key('ready');
      this.choiceKeys.forEach((k, i) => {
        if (!KD.JustDown(k)) return;
        this.boardScreen.key(i === 3 ? 'auto' : (i as 0 | 1 | 2));
      });
      // BS-1b: Q W E: where the men go
      ([['post0', this.keys.Q], ['post1', this.keys.W], ['post2', this.keys.E]] as const).forEach(([k, key]) => key && KD.JustDown(key) && this.boardScreen.key(k));
      [this.keys.Z, this.keys.S, this.keys.G, this.cursors.up, this.cursors.down].forEach((k) => k && KD.JustDown(k));
      return;
    }
    // M4-4: the plunder window: keys 1..4 decide; the ship takes no other order meanwhile (the sea waits).
    if (this.choiceNote) {
      // The detail message: Enter, Space or G (or a tap on OK) closes it.
      if ([this.keys.SPACE, this.keys.G, this.enterKey].some((k) => k && Phaser.Input.Keyboard.JustDown(k))) this.choiceNote = null;
      return;
    }
    const asking = plunderWindow(this.sim.world, this.lastPlunder, this.myId);
    if (asking) {
      this.choiceKeys.forEach((k, i) => {
        if (!Phaser.Input.Keyboard.JustDown(k)) return;
        const choice = choiceForKey(asking, String(i + 1));
        if (choice !== null) this.decide(choice);
      });
      [this.keys.Q, this.keys.E, this.keys.Z, this.keys.SPACE, this.keys.W, this.keys.S, this.keys.G, this.cursors.up, this.cursors.down].forEach((k) => k && Phaser.Input.Keyboard.JustDown(k));
      return;
    }
    // A sunk ship takes no orders until "Sail again" (M3 step 4b); the view keys below still work.
    if (!this.ship(this.myId)?.sunk) this.readShipInput(seconds);
    else {
      // Read (and forget) the presses, so a key pressed while sunk does not act after "Sail again".
      const KD = Phaser.Input.Keyboard;
      [this.keys.Q, this.keys.E, this.keys.Z, this.keys.SPACE, this.keys.W, this.keys.S, this.cursors.up, this.cursors.down, ...this.ammoKeys].forEach((k) => k && KD.JustDown(k));
    }

    if (Phaser.Input.Keyboard.JustDown(this.keys.G)) this.boardPlayer(); // M4-4: grapple and board
    const pressedY = Phaser.Input.Keyboard.JustDown(this.keys.Y);
    if (pressedY && this.targetWindow.isOpen()) this.answerTarget(true); // JOB-1: CHASE HER? [Y]
    else if (pressedY) this.panel.values.shipSpeeds = !this.panel.values.shipSpeeds; // M4-6: ship speeds on / off
    if (Phaser.Input.Keyboard.JustDown(this.keys.U)) this.toggleNearestPortCard(); // UI-6: the card of the nearest port, 30 s
    if (Phaser.Input.Keyboard.JustDown(this.keys.K)) this.toggleLanterns(); // LS-2: lanterns lit / dark
    if (Phaser.Input.Keyboard.JustDown(this.keys.P) && this.sim.world.economy?.hidden !== true) this.economyWindow.toggle(this.time.now); // E1-4: the economy window, 30 s
    if (Phaser.Input.Keyboard.JustDown(this.keys.O)) this.panel.toggleSound(); // M4-6: O = sound off / on (M is the map now)
    if (Phaser.Input.Keyboard.JustDown(this.keys.T)) this.cycleSoloSpeed();
    if (Phaser.Input.Keyboard.JustDown(this.keys.N) && this.hasMates()) this.signButton?.toggle(); // MOB-5
    if (Phaser.Input.Keyboard.JustDown(this.keys.C)) this.callHelp(); // 13c: call the friends you see
    if (Phaser.Input.Keyboard.JustDown(this.keys.M)) this.chart.setOpen(!this.chart.isOpen());
    // M4-10 (your wish 4 Dec): no N any more: M opens and closes the chart, a click on it sets the route (D73).

    // H shows or hides the debug text (keys and all the numbers).
    if (Phaser.Input.Keyboard.JustDown(this.keys.H)) this.panel.toggleDebugText();
    if (Phaser.Input.Keyboard.JustDown(this.keys.B)) this.toggleFireMode(); // your wish 22 Dec: B (TAB is for GOALS and MESSAGES)
    if (Phaser.Input.Keyboard.JustDown(this.keys.I)) this.toggleConsole();
    if (Phaser.Input.Keyboard.JustDown(this.keys.J) && this.sim.world.career) this.openCaptain(); // CR-2
    // L saves the battle log (M3 step 7d), as in the arena.
    if (Phaser.Input.Keyboard.JustDown(this.keys.L)) this.downloadLog();

    // Zoom is only about the picture, so it does not go through the simulation.
    // M3 step 7c: Shift + / Shift - (Z now fires the bow chaser); + / - alone raise and lower the guns.
    if (this.keys.SHIFT.isDown) this.readZoomKeys();
    if (Phaser.Input.Keyboard.JustDown(this.keys.V)) this.toggleSpyglass();
  }

  /** Rudder, sails, guns, elevation and ammunition: only for a ship afloat. */
  private readShipInput(seconds: number): void {
    const left = this.keys.A.isDown || this.cursors.left.isDown || this.touch?.held === 'left';
    const right = this.keys.D.isDown || this.cursors.right.isDown || this.touch?.held === 'right';
    const rudder = left === right ? 0 : right ? 1 : 0 - 1;
    if (rudder !== this.lastRudder) {
      this.lastRudder = rudder;
      this.sim.queueCommand({ type: 'setRudder', shipId: this.myId, value: rudder });
    }

    const more = Phaser.Input.Keyboard.JustDown(this.keys.W) || Phaser.Input.Keyboard.JustDown(this.cursors.up);
    const less = Phaser.Input.Keyboard.JustDown(this.keys.S) || Phaser.Input.Keyboard.JustDown(this.cursors.down);
    if (more) this.changeSails(1);
    if (less) this.changeSails(-1);
    // Gas pedal: held longer than a tap, the sails go on changing (keys W / S / arrows and the + / - buttons).
    const moreDown = this.keys.W.isDown || this.cursors.up.isDown || this.touch?.held === 'up';
    const lessDown = this.keys.S.isDown || this.cursors.down.isDown || this.touch?.held === 'down';
    const pedalDir = moreDown === lessDown ? 0 : moreDown ? 1 : -1;
    const me = this.ship(this.myId);
    if (me && !me.sunk) {
      const level = this.sailHeldLevel ?? me.sailLevel;
      const r = sailPedal(this.sailHeld, pedalDir, level, seconds, viewJson.sailHoldDelaySeconds, viewJson.sailHoldPerSecond);
      this.sailHeld = r.held;
      this.sailHeldLevel = r.level; // ramping: our own level (the ship answers a step later); else read it from the ship
      if (r.level !== null) this.sim.queueCommand({ type: 'setSails', shipId: this.myId, value: r.level });
    }

    // Guns: Q fires the port (left) broadside, E the starboard (right) one;
    // + / - (or R / F, or the gun icons) raise and lower the guns.
    // Ammunition (M3 step 4): 1 round shot, 2 chain shot, 3 grape shot.
    AMMO.order.forEach((type, i) => {
      const key = this.ammoKeys[i];
      if (key && Phaser.Input.Keyboard.JustDown(key)) this.sim.queueCommand({ type: 'setAmmo', shipId: this.myId, ammo: type });
    });
    if (Phaser.Input.Keyboard.JustDown(this.keys.Q)) this.firePlayer('port');
    if (Phaser.Input.Keyboard.JustDown(this.keys.E)) this.firePlayer('starboard');
    // M4-6: the stern chasers (a trader you took): Backspace, or Shift + Space.
    const spaceDown = Phaser.Input.Keyboard.JustDown(this.keys.SPACE);
    if (spaceDown) this.firePlayer(this.keys.SHIFT.isDown ? 'stern' : 'bow');
    if (this.backspaceKey && Phaser.Input.Keyboard.JustDown(this.backspaceKey)) this.firePlayer('stern');
    const shift = this.keys.SHIFT.isDown; // Shift + / Shift - zoom (M3 step 7c)
    const up = this.keys.R.isDown || (!shift && this.raiseKeys.some((k) => k.isDown)) || this.hud.raise;
    const down = this.keys.F.isDown || (!shift && this.lowerKeys.some((k) => k.isDown)) || this.hud.lower;
    const raise = (up ? 1 : 0) - (down ? 1 : 0);
    if (raise !== 0) {
      const next = Math.max(0, Math.min(GUNS.maxElevationDeg, this.elevationDeg + raise * ELEVATION_DEG_PER_SECOND * seconds));
      if (next !== this.elevationDeg) {
        this.elevationDeg = next;
        this.gunPokeUntil = this.time.now + 1000; // GH-1: the arcs show while the guns move
        this.sim.queueCommand({ type: 'setElevation', shipId: this.myId, valueDeg: next });
      }
    }
  }

  /** + / - pressed now: one zoom step in or out (M3 step 7c: with Shift in a battle, alone in the arena). */
  private readZoomKeys(): void {
    const KD = Phaser.Input.Keyboard;
    let raise = false;
    let lower = false;
    for (const k of this.raiseKeys) if (KD.JustDown(k)) raise = true;
    for (const k of this.lowerKeys) if (KD.JustDown(k)) lower = true;
    if (raise) this.stepManualZoom(1);
    if (lower) this.stepManualZoom(-1);
  }

  /** One step in or out through view.json manualZoomSteps (keys Shift + / Shift -, the mouse wheel). */
  private stepManualZoom(direction: 1 | -1): void {
    const steps = viewJson.manualZoomSteps;
    const now = this.panel.values.zoom;
    let i = steps.findIndex((z) => z >= now - 1e-6);
    if (i < 0) i = steps.length - 1;
    const next = steps[Math.max(0, Math.min(steps.length - 1, i + direction))] ?? 1;
    this.panel.setZoom(next);
  }

  /**
   * The spyglass (V, or the button at the top on touch screens): the view zooms out
   * for spyglassSeconds, so you see far. Again to put it away sooner.
   */
  private toggleSpyglass(): void {
    this.spyglassLeft = this.spyglassLeft > 0 ? 0 : viewJson.spyglassSeconds;
  }

  /** One step more or less sail. Used by the keys and by the touch buttons. */
  private changeSails(direction: 1 | -1): void {
    const me = this.ship(this.myId);
    if (!me || me.sunk) return;
    const sails = me.sailLevel;
    this.sim.queueCommand({ type: 'setSails', shipId: this.myId, value: sails + direction * SAIL_STEP });
  }

  /** Put the target on your starboard beam, `distance` metres away, parallel to you. */
  private placeTarget(distance: number): void {
    const me = this.ship(this.myId);
    if (!me) return;
    const side = me.headingRad + Math.PI / 2; // starboard (clockwise from the bow)
    const x = me.x + Math.cos(side) * distance;
    const y = me.y + Math.sin(side) * distance;
    this.sim.queueCommand({ type: 'placeShip', shipId: TARGET_ID, x, y, headingRad: me.headingRad, shipClass: this.panel.values.targetClass });
    this.targetCircle = this.circleFrom(x, y, me.headingRad);
  }

  /** "3:42  hits: you 9  enemy 7" for the banner (fun check 1 wants duel times and hits). */
  private duelStats(): string {
    const seconds = Math.round(this.sim.world.tick * STEP_SECONDS);
    const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    return [`${time}  hits: you ${this.myDuelHullHits}  enemy ${this.enemyHullHits}`, ...m4FinalLines(this.m4)].join('\n');
  }

  /** Fire a broadside. A loaded battery also leaves a ghost cross where it was aimed. */
  /** MP-2: are the LAN rules on (the world says so)? */
  /** MP-13: a captain's goal is done (told to everybody: a message in the middle, a log line) or lost (his own log line). */
  private onGoalEvent(e: Extract<SimEvent, { type: 'goalDone' | 'goalFailed' }>): void {
    const world = this.sim.world;
    const mine = e.shipId === this.myId;
    if (!this.lanClient) this.battleLog.add(world.tick * STEP_SECONDS, `GOAL: ${e.name}: ${e.text}`); // 13d: in a LAN game the host writes the line once (not on every screen)
    if (mine) this.goalFlashUntil = worldSeconds(world) + 8;
    if (e.type === 'goalDone') {
      const me = captainOf(world, this.myId)?.name ?? '';
      this.announce.show('GOAL REACHED!', `${e.name}: ${e.text.replace('GOAL DONE: ', '')}`, pointsTable(world), me);
      this.messageLog.add({ atSeconds: worldSeconds(world), title: mine ? 'GOAL DONE' : `${e.name} REACHED A GOAL`, line: e.text.replace('GOAL DONE: ', ''), good: mine });
    } else if (mine) this.messageLog.add({ atSeconds: worldSeconds(world), title: 'GOAL LOST', line: e.text.replace('GOAL LOST: ', ''), good: false });
  }

  /** LAN-1: another captain by his name, for a message. */
  private captainName(shipId: number | undefined): string {
    return (shipId === undefined ? undefined : captainOf(this.sim.world, shipId)?.name) ?? 'ANOTHER CAPTAIN';
  }

  /** MP-13: the goal on the screen: in a LAN game the host's goal of this captain (in the world), else Solo's own. */
  private shownGoal(): GoalState | null {
    if (!this.lanOn()) return this.goal;
    const me = captainOf(this.sim.world, this.myId);
    return me ? (goalOf(this.sim.world, me.name)?.goal ?? null) : null;
  }

  /** E1-5b: this page only watches the host's arena (no ship, no orders, the host's clock). */
  private watching(): boolean {
    return this.arena && this.lanClient !== null;
  }

  private lanOn(): boolean {
    return !this.arena && !!this.sim.world.net;
  }

  /** MP-2 (Tuning switch): LAN rules on / off for this battle, and for the next ones. */
  private setLanRules(on: boolean): void {
    if (this.lanClient) return; // MP-3: the host decides the rules
    this.netTest = on;
    if (this.arena) return;
    this.sim.queueCommand({ type: 'setNet', on });
    if (on && this.paused) this.setPaused(false);
    this.battleLog?.add(worldSeconds(this.sim.world), on ? 'TEST: LAN rules ON (the sea never stops, windows close by timers, x1 only, a new sloop after a loss)' : 'TEST: LAN rules off');
  }

  /** MP-4: the name is chosen: connect to the host (it answers with the lobby, or with the world of a game already running). */
  private lanConnect(name: string, pick = false, code = ''): void {
    const c = this.lanClient;
    if (!c || c.status === 'connecting' || c.status === 'lobby' || c.status === 'joined') return;
    const clean = name.trim().toUpperCase();
    if (clean === '') return;
    if (code.trim() !== '') {
      keepInvite(lastingStorage(), code);
      c.invite = keptInvite(lastingStorage()) || code.trim().toUpperCase();
    }
    try {
      window.localStorage.setItem('naval.lanName', clean);
    } catch {
      // storage may be refused: nothing is lost but the memory of the name
    }
    c.connect(`${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${this.lanHost}`, clean, pick, this.lanSide());
  }

  /** MP-3 / MP-4: before the host's world has arrived: the lobby panel (name, players, START) and, when the world comes, the battle. */
  private waitForHost(seconds: number): void {
    const c = this.lanClient;
    if (!c) return;
    if (c.status === 'joined' && c.sim.hasWorld) {
      this.lanPanel?.destroy();
      this.lanPanel = null;
      this.scene.stop('Title');
      this.joinLan(c);
      return;
    }
    this.lanPanel?.render(lobbyView({ status: c.status, needInvite: c.needInvite, guest: c.guest, name: c.name, players: c.lobby?.players ?? [], leader: c.lobby?.leader ?? '', max: c.lobby?.max ?? 4, reason: c.reason, host: this.lanHost, choice: c.lobby?.choice ?? '', people: c.lobby?.people ?? [], running: c.lobby?.running ?? false }));
    void seconds;
  }

  private showLanNote(text: string): void {
    const cam = this.cameras.main;
    if (!this.lanNote) this.lanNote = this.add.text(0, 0, '', textStyle('main', '#ffffff')).setOrigin(0.5).setScrollFactor(0).setDepth(300).setAlign('center').setBackgroundColor('#10161c').setPadding(10, 8, 10, 6);
    this.lanNote.setText(text).setPosition(Math.round(cam.width / 2), Math.round(cam.height * 0.27)); // above the ship
  }

  /**
   * MOB-4: the line to the host, every frame. A phone that slept, a lost Wi-Fi, a host that starts again: the page connects anew by itself
   * under the same name and goes on where it was (before MOB-4 it loaded again, and the log of the battle was lost). The rules: net/lineWatch.ts.
   */
  private lanLost: { atMs: number; berth: Berth; hull: number } | null = null; // atMs: Date.now (the other clock may stand still in a sleep)

  private keepLine(): void {
    const c = this.lanClient;
    if (!c || c.name === '' || document.visibilityState === 'hidden') return; // (asleep: nobody is here to take the ship back; never answered yet: the lobby panel asks for the name and has its own button)
    if (c.needInvite) {
      if (this.lanReady) this.lanReload(); // MOB-5: the owner has changed the code: the lobby asks for the new one
      return;
    }
    const step = lineStep({ status: c.status, silent: c.silentSeconds, sinceTry: c.sinceTrySeconds, tries: c.tries });
    if (step === 'fine') {
      if (this.lanLost && this.lanReady && c.status === 'joined' && c.sim.hasWorld) this.lanBack(c);
      return;
    }
    if (this.lanReady && !this.lanLost) {
      const world = this.sim.world;
      this.lanLost = { atMs: Date.now() - this.shownAtMs < 10000 ? this.hiddenAtMs : Date.now(), berth: { seed: this.battleSeed, shipId: this.myId, tick: world.tick }, hull: this.hullPercent() };
      this.battleLog.add(world.tick * STEP_SECONDS, `LINE: the host is not heard for ${c.silentSeconds.toFixed(1)} s (${c.status}); connecting again`);
    }
    if (step === 'connect') c.connect(`${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${this.lanHost}`, c.name, !this.lanReady, this.lanSide());
  }

  /** MOB-4: aboard again. The same sea and ship: the screen goes on; another sea: the page loads again and goes straight aboard. */
  private lanBack(c: LanClient): void {
    const lost = this.lanLost!;
    this.lanLost = null;
    if (!sameBerth(lost.berth, { seed: c.seed, shipId: c.shipId, tick: this.sim.world.tick })) return this.lanReload();
    this.rebuildShipImages();
    this.wake.clear();
    const away = (Date.now() - lost.atMs) / 1000;
    this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `LINE: back aboard after ${away.toFixed(1)} s; hull ${lost.hull}% -> ${this.hullPercent()}%`);
    if (this.arena) return;
    const { short, ...m } = backWords(away, lost.hull, this.hullPercent(), !!routeOf(this.sim.world, this.myId));
    this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...m });
    this.say(short, m.good, 5000);
  }

  private hullPercent(): number {
    const me = this.ship(this.myId);
    return me && !me.sunk ? Math.round((100 * me.hull) / (SHIP_CLASSES[me.shipClass]?.hullPoints ?? me.hull)) : 0;
  }

  /** The side this browser chose last (the host proposes one when there is none). */
  private lanSide(): SideChoice | undefined {
    try {
      const side = window.localStorage.getItem('naval.lanSide');
      return isSideChoice(side) ? side : undefined;
    } catch {
      return undefined;
    }
  }

  /** Load the page again; it connects by itself with the same name. */
  private lanReload(): void {
    try {
      window.sessionStorage.setItem('naval.lanAuto', '1');
    } catch {
      // without it the name box is shown again
    }
    window.location.reload();
  }

  /** E1-5b: the host runs a bots-only arena: this page is a watcher (the arena screen on the host's world; no orders, the host's clock). */
  private watchLanArena(c: LanClient): void {
    this.arena = true;
    this.touch?.setShipButtonsVisible(false);
    this.strips?.setVisible(false);
    this.ammoMenu?.hide();
    this.arenaHud.setShown(true);
    this.battleSeed = c.seed;
    this.arenaSeed = c.seed;
    this.m4 = newM4Tally();
    this.started = true;
    this.rebuildShipImages();
    this.wake.clear();
    this.hitFlash = [];
    this.focusIndex = 0;
    this.autoFocus = true;
    this.freeView = null;
    this.cameraCentre = null;
    this.timeScale = 1;
    this.panel.setArenaSpeed(1);
    this.arenaModes.clear();
    this.peaceShown = false;
    this.ended = false;
    this.setPaused(false);
    this.startBattleLog(c.seed);
    // LS-5c: an error anywhere in the page (not only in our frame) goes into the log, once per kind.
    const seenErrors = new Set<string>();
    window.addEventListener('error', (ev) => {
      const t = `${ev.message} @ ${String(ev.filename).split('/').pop()}:${ev.lineno}`;
      if (seenErrors.has(t) || seenErrors.size >= 20) return;
      seenErrors.add(t);
      this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `PAGE ERROR: ${t.slice(0, 300)}`);
    });
    this.battleLog.add(0, `LAN: ${c.name} watches the host's arena (seed ${c.seed}, ${this.sim.world.ships.length} ships)`);
    this.arenaLog = new ArenaLog();
    this.arenaStartedAt = new Date().toLocaleString();
    const pilots = this.sim.world.arena?.pilots ?? [];
    for (const line of headerLines(this.sim.world, c.seed)) this.arenaLog.add(0, line);
    this.arenaLog.add(0, `arena watched from the host with ${pilots.length} bots (seed ${c.seed})`);
  }

  /** MP-3: the host has welcomed us and sent the world: start the battle on this screen as "you" = our ship. */
  private joinLan(c: LanClient): void {
    this.lanReady = true;
    this.signButton ??= new SignButton(this, (sign) => c.giveSign(sign, sign === 'hit' ? (this.signTarget ?? undefined) : undefined));
    c.onSign = (s) => this.seeSign(s);
    this.lanTools?.destroy();
    this.lanTools = new LanTools(!c.guest, {
      onLogs: () => window.open(`${c.httpBase}/logs`, '_blank'),
      onSendLog: () => void this.sendLanLog(),
      onNewSea: () => void fetch(`${c.httpBase}/new`, { method: 'POST' }).catch(() => undefined),
    });
    const onHide = (): void => {
      if (document.visibilityState === 'hidden') void this.sendLanLog(true); // a phone going to sleep: push the log while the page lives
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onHide);
      this.lanTools?.destroy();
      this.lanTools = null;
    });
    this.lanNote?.destroy();
    this.lanNote = null;
    this.myId = c.shipId;
    setLogYou(c.shipId);
    if (c.arena) {
      this.watchLanArena(c);
      return;
    }
    this.side = c.side as PlayerSide;
    this.navyNation = c.navyNation as SimNation;
    this.battleSeed = c.seed;
    this.goal = null;
    this.pendingToast = null;
    this.messageLog.clear();
    this.followLan(0);
    this.started = true;
    this.rebuildShipImages();
    this.wake.clear();
    this.elevationDeg = this.ship(this.myId)?.elevationDeg ?? 5;
    this.setPaused(false);
    this.startBattleLog(c.seed);
    this.battleLog.add(0, `LAN: joined the host as ${c.name} on ship ${c.shipId}; the host plays seed ${c.seed}, side ${c.side}; captains: ${(this.sim.world.captains ?? []).map((k) => `${k.name} (${k.side === 'navy' ? k.navy : k.side})`).join(', ')}`);
    const sl = sideLine(this.side, this.navyNation);
    this.messageLog.add({ atSeconds: 0, title: sl.title, line: sl.line, good: true });
    this.battleLog.add(0, `${sl.title}. ${sl.line}`);
  }

  /** MP 3b: ship id -> the name of the person who sails it (LAN only; the bots have none). */
  private captainNames(): Map<number, string> {
    const names = new Map<number, string>();
    for (const c of this.sim.world.captains ?? []) names.set(c.shipId, c.name);
    return names;
  }

  /** MP 3b: one line for the help window (H): the connection now. */
  private lanStatLine(): string {
    const c = this.lanClient;
    if (!c) return '';
    const r = this.sim as RemoteSimulation;
    return `LAN: ping ${c.rttMs} ms, picture ${Math.round(r.delaySeconds * 1000)} ms behind, ${Math.round(c.bytesIn / Math.max(1, r.snapshots))} bytes a snapshot`;
  }

  /** MP 3b: the lines of the help window (H) about the LAN game: who is on board, how the connection is. */
  private lanLines(): string[] {
    if (!this.lanClient) return [];
    const people = (this.sim.world.captains ?? []).map((c) => (c.shipId === this.myId ? `${c.name} (you)` : c.name));
    return ['', `CAPTAINS ${people.length}: ${people.join(', ')}`, this.lanStatLine()];
  }


  /** MP-3, every frame of a LAN client: follow our own ship, keep the ship pictures in step with the host's list, log the line quality. */
  private followLan(seconds: number): void {
    const c = this.lanClient;
    if (!c) return;
    const ships = this.sim.world.ships;
    const mine = ships.findIndex((s) => s.id === this.myId);
    if (mine >= 0) this.focusIndex = mine;
    if (this.lanReady && this.shipImages.length !== ships.length) this.rebuildShipImages(); // somebody joined: one more ship
    if (this.lanReady) {
      if (c.status === 'lobby') {
        // MP-4: the host began a new sea: everybody goes back to the lobby (the page loads again and connects by itself).
        this.lanReload();
        return;
      }
      if (this.lanLost) this.showLanNote(c.status === 'rejected' ? `THE HOST SAYS NO\n${c.reason.toUpperCase()}` : 'LINE LOST\nCONNECTING...');
      else if (this.lanNote) {
        this.lanNote.destroy();
        this.lanNote = null;
      }
      this.lanLogClock += seconds;
      this.lanLogSendClock = this.lanLogSendClock + seconds;
      if (this.lanLogSendClock >= 60 && c.status === 'joined') {
        this.lanLogSendClock = 0;
        void this.sendLanLog(true);
      }
      this.lanFrames += 1;
      if (seconds > this.lanWorstFrame) this.lanWorstFrame = seconds;
      if (seconds > 0.05) this.lanSlowFrames += 1; // a frame slower than 20 fps
      if (this.lanLogClock >= 30) {
        const r = this.sim as RemoteSimulation;
        this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `LAN: ping ${c.rttMs} ms (worst of the last minute ${c.worstRttMs}), ${r.snapshots} snapshots, ${Math.round(c.bytesIn / 1024)} KB received (${Math.round(c.bytesIn / Math.max(1, r.snapshots))} bytes a snapshot), ${r.stale} stale, ${r.dropped} orders not sent; picture ${Math.round(r.delaySeconds * 1000)} ms behind, clock reset ${r.resets} times; frames ${Math.round(this.lanFrames / this.lanLogClock)} a second, worst ${Math.round(this.lanWorstFrame * 1000)} ms, ${this.lanSlowFrames} slower than 50 ms; late snapshots: ${r.guessedFrames} of ${r.drawn} frames drawn ahead of the newest snapshot, ${r.frozenFrames} of them standing still, ${r.resyncs} whole worlds asked for in all`);
        r.drawn = 0;
        r.guessedFrames = 0;
        r.frozenFrames = 0;
        this.lanLogClock = 0;
        this.lanFrames = 0;
        this.lanWorstFrame = 0;
        this.lanSlowFrames = 0;
      }
    }
  }

  /** MP-9: post this browser's battle log to the host (every 60 s, when the page is hidden, and by the button). */
  private async sendLanLog(quiet = false): Promise<void> {
    const c = this.lanClient;
    if (!c || c.status !== 'joined') return;
    const text = this.battleLog.text(this.sim.world, this.battleStartedAt);
    await c.sendLog(text);
    if (!quiet) this.lanTools?.setNote(c.logSendNote);
  }

  /** MP-2 (LAN rules): your ship is lost: a new sloop in a port of your side after NET.respawnSeconds, in the same sea. */
  private lanRespawn(me: ShipState): void {
    const world = this.sim.world;
    if (!me.sunk) {
      if (this.lanClient && this.respawnTick >= 0) {
        // MP-3: the host has given us a new sloop.
        this.sunkBy = 0;
        this.capturedBy = 0;
        this.messageLog.add({ atSeconds: worldSeconds(world), title: 'A NEW SLOOP', line: 'Your new ship is ready in port', good: true });
        this.battleLog.add(world.tick * STEP_SECONDS, 'LAN: a new sloop for you in port');
      }
      this.respawnTick = -1;
      return;
    }
    if (this.respawnTick < 0) {
      this.respawnTick = world.tick + Math.round(NET.respawnSeconds / STEP_SECONDS);
      this.messageLog.add({ atSeconds: worldSeconds(world), title: 'YOUR SHIP IS LOST', line: `Your gold went down with her. A new sloop waits in port: ${NET.respawnSeconds} s`, good: false });
      this.battleLog.add(world.tick * STEP_SECONDS, `LAN: your ship is lost; a new sloop in ${NET.respawnSeconds} s`);
      return;
    }
    if (world.tick < this.respawnTick || this.lanClient) return; // MP-3: in a LAN game the host places the new sloop
    this.respawnTick = -1;
    const spot = respawnSpot(this.side, this.navyNation, me, PORTS);
    const sloop = SHIP_CLASSES['sloop'];
    const blocked = (x: number, y: number): boolean => !!sloop && touchesLand({ ...me, x, y, headingRad: 0 }, sloop, ISLANDS);
    this.sim.queueCommand({ type: 'placeShip', shipId: this.myId, x: spot.x, y: spot.y, headingRad: seaHeading(spot.x, spot.y, blocked), shipClass: 'sloop' });
    this.sunkBy = 0;
    this.capturedBy = 0;
    this.messageLog.add({ atSeconds: worldSeconds(world), title: 'A NEW SLOOP', line: 'Your new ship is ready in port', good: true });
    this.battleLog.add(world.tick * STEP_SECONDS, 'LAN: a new sloop for you in port');
    this.rebuildShipImages();
  }

  /** M4-4: the player's choice in the plunder window. The sea waits meanwhile, so one step is let through to carry the command out. */
  private decide(choice: PrizeChoice): void {
    const me = this.ship(this.myId);
    const prize = this.ship(prizeWindowOf(this.sim.world, this.myId)?.prizeId ?? -1);
    if (me && prize) this.choiceNote = makeChoiceNote(me, prize, choice, isHuman(this.sim.world, prize.id));
    this.sim.queueCommand({ type: 'prizeDecision', shipId: this.myId, prizeId: prizeWindowOf(this.sim.world, this.myId)?.prizeId ?? -1, choice });
    this.decisionPending = true;
  }

  /** M4-4: G or the BOARD button: grapple the nearest enemy when the rules allow (the hint says what is missing). */
  /** The button under the ship: a grapple that would hold comes first, then the boats of a ship aground, then what to do to board. */
  private actionHint(world: World, me: ShipState | undefined): BoardHint | null {
    const board = this.boardOrLand(world, me);
    return board?.reason === 'ok' ? board : (agroundHint(world, me, this.touch !== null) ?? board);
  }

  /** LAN-4: an enemy near the pier but out of the grapple's reach does not keep your boats from the village (its captain may lie there himself). */
  private boardOrLand(world: World, me: ShipState | undefined): BoardHint | null {
    const board = boardHint(world, me, this.touch !== null);
    return board && board.reason !== 'ok' && villageHint(world, me, this.touch !== null)?.reason === 'ok' ? null : board;
  }

  private boardPlayer(): void {
    const me = this.ship(this.myId);
    const hint = this.boardOrLand(this.sim.world, me);
    if (hint?.reason === 'ok') this.sim.queueCommand({ type: 'board', shipId: this.myId, targetId: hint.targetId });
    else if (agroundHint(this.sim.world, me, this.touch !== null)?.reason === 'ok') this.sim.queueCommand({ type: 'callBoats', shipId: this.myId }); // AG-1
    else if (!hint) {
      // LS-4: a map's landing (or the wreck) at hand: dig
      const dh = digBoardHint(this.sim.world, me, this.touch !== null);
      if (dh?.reason === 'ok') {
        this.sim.queueCommand({ type: 'dig', shipId: this.myId });
        return;
      }
      // VIL-2: no ship to board: land the boats at the village whose pier is near
      const village = hintVillageId(villageHint(this.sim.world, me, this.touch !== null));
      if (village !== undefined && villageHint(this.sim.world, me, this.touch !== null)?.reason === 'ok') {
        this.sim.queueCommand({ type: 'villageLand', shipId: this.myId, villageId: village });
        this.decisionPending = true;
      }
    }
  }

  /** Touch: the ammunition button loads the next kind (round, chain, grape). */
  /** M4d-9 (auction 2): advance the sale shows; in Solo the ship comes back under its new flag with a second flash and the bell. */
  private stepSales(seconds: number): void {
    for (const [id, sale] of this.sales) {
      sale.t += seconds;
      const ship = this.ship(id);
      if (!this.arena && !sale.reappeared && sale.t >= appearAt(viewJson.sale)) {
        sale.reappeared = true;
        if (ship && !ship.sunk) {
          this.auction.burst(ship.x, ship.y);
          const me = this.ship(this.myId);
          if (me) this.sounds.play('bell', ship.x, ship.y, { x: me.x, y: me.y }, this.cameras.main.width / 2 / (this.panel.values.pixelsPerMetre * this.shownZoom), 0.8, 0);
        }
      }
      const over = this.arena ? sale.t > viewJson.sale.arenaMaxHiddenSeconds || (ship && Math.hypot(ship.x - sale.x, ship.y - sale.y) > viewJson.sale.arenaAwayM) : saleDone(sale.t, viewJson.sale);
      if (over) this.sales.delete(id);
    }
  }

  /** M4d-6: the double tap at screen (x, y): the enemy ship under it, the gun side that points at it, the elevation that reaches it, fire.
   * Audit 5 Dec: no enemy under it on a touch screen = the open sea (show the fire buttons, then fire toward the tap). */
  private fireAt(x: number, y: number): void {
    const me = this.ship(this.myId);
    const params = me ? SHIP_CLASSES[me.shipClass] : undefined;
    if (!me || !params || me.sunk || !this.started) return;
    const s = this.panel.values.pixelsPerMetre * this.shownZoom;
    const foes = this.sim.world.ships
      .filter((sh) => sh.id !== this.myId && !sh.sunk && sh.team !== me.team && !sh.abandoned && (this.knownIds.get(sh.id) ?? false))
      .map((sh) => ({ id: sh.id, ...this.toScreen(sh.x, sh.y, s) }));
    const id = shipUnder(x, y, foes);
    const target = id === null ? undefined : this.ship(id);
    const reach = (deg: number): number => gunRange({ ...me, elevationDeg: deg }, params);
    let aimX: number;
    let aimY: number;
    let aimM: number;
    if (target) {
      const distance = Math.hypot(target.x - me.x, target.y - me.y);
      if (distance > reach(GUNS.maxElevationDeg)) return; // out of range: the tap does nothing
      aimX = target.x;
      aimY = target.y;
      aimM = Math.min(distance * AIM_OVERSHOOT, reach(GUNS.maxElevationDeg)); // a little far: more accurate (your tip 4 Dec)
    } else {
      this.aimShowUntil = this.time.now + SEA_TAP_SHOW_SECONDS * 1000; // UI 4: the side crosses show for a while
      // Audit 5 Dec (your rule): on a touch screen a double tap on the open sea first shows the fire buttons for 10 s;
      // while they show, the next one fires the side toward the tap, aimed at that distance (at most the longest shot).
      if (!this.touch) return;
      const now = this.time.now;
      const shown = this.scale.height > PHONE_HEIGHT_MAX || now < this.contactUntil;
      this.contactUntil = Math.max(this.contactUntil, now + SEA_TAP_SHOW_SECONDS * 1000);
      if (seaTapAction(shown) === 'reveal') return;
      const at = this.toWorld(x, y, s);
      aimX = at.x;
      aimY = at.y;
      aimM = Math.min(Math.hypot(aimX - me.x, aimY - me.y), reach(GUNS.maxElevationDeg));
    }
    const sides = (['port', 'starboard', 'bow', 'stern'] as const).filter((side) => gunsOn(params, side) > 0);
    const side = sideToward(me.headingRad, Math.atan2(aimY - me.y, aimX - me.x), sides);
    if (!side) return;
    const deg = elevationForRange(reach, aimM, GUNS.maxElevationDeg);
    // M4d-8 (A2, your rule 5 Dec): the double tap borrows the guns: once the salvo has left, they go back to the angle you set by hand.
    const manual = this.restoreElevation?.manualDeg ?? this.elevationDeg;
    this.elevationDeg = deg;
    this.sim.queueCommand({ type: 'setElevation', shipId: this.myId, valueDeg: deg });
    this.firePlayer(side);
    this.restoreElevation = { manualDeg: manual, aimDeg: deg, tick: this.sim.world.tick };
  }

  /** M4d-8 (A2): after a double-tap salvo has left (no shot of mine is still waiting), set the guns back to the hand-set angle. */
  private restoreElevationWhenFired(): void {
    const r = this.restoreElevation;
    if (!r) return;
    const world = this.sim.world;
    if (world.tick <= r.tick + 1 || (world.pendingShots ?? []).some((s) => s.shipId === this.myId)) return;
    this.restoreElevation = null;
    if (this.elevationDeg !== r.aimDeg) return; // you moved the guns yourself meanwhile: keep that
    this.elevationDeg = r.manualDeg;
    this.sim.queueCommand({ type: 'setElevation', shipId: this.myId, valueDeg: r.manualDeg });
  }

  /** GN-1: B (and the pause menu) switch between the aimed fire and the old whole-side broadside. */
  private toggleFireMode(): void {
    this.fireMode = this.fireMode === 'aimed' ? 'broadside' : 'aimed';
    this.say(this.fireMode === 'aimed' ? (this.touch ? 'AIMED FIRE: TAP THE SEA' : 'AIMED FIRE: CLICK THE SEA') : this.touch ? 'BROADSIDE: FIRE BUTTONS' : 'BROADSIDE: Q / E / SPACE', true, 2500);
  }

  /** GN-1: a short word under the icon row. */
  private say(words: string, good: boolean, ms: number): void {
    paint(this.aimNote, words, good ? '#9fe870' : '#ff9a7a');
    this.aimNoteUntil = this.time.now + ms;
  }

  /**
   * GN-2b: is a real button / zone of the interface under the pointer? Only THEN is the click not the sea's. The gun panel, for instance, is mostly
   * empty plate: a target 150 m below the ship stands behind it, and the click must reach the guns (your test 19 Dec).
   */
  private uiUnder(p: Phaser.Input.Pointer): boolean {
    return this.input.hitTestPointer(p).length > 0;
  }

  /** HC-4: the screen rectangles of the windows, cards and messages that are up now (a click on them is never a click on the sea). */
  private windowRects(): { x: number; y: number; w: number; h: number }[] {
    const list: ({ x: number; y: number; w: number; h: number } | null)[] = [
      this.woundBar.bounds(), // ST-2
      ...this.helmPad.bounds(), // ST-3
      this.legendCard.bounds(),
      this.legendStory.bounds(),
      this.jobCard.bounds(),
      this.mysticCard.bounds(),
      this.messages.bounds(),
      this.targetWindow.bounds(),
      this.ordersWindow.bounds(),
      this.pauseMenu.bounds(),
      this.chart.bounds(),
    ];
    return list.filter((r): r is { x: number; y: number; w: number; h: number } => r !== null);
  }

  /** UI-10: the parchment to read at this place of the screen, if any. */
  private readingAt(x: number, y: number): 'paper' | 'target' | 'log' | 'screen' | null {
    const over = (r: { x: number; y: number; w: number; h: number } | null): boolean => r !== null && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    if (this.touch && this.messages.windowOpen()) return 'log';
    if (this.messages.windowOpen() || this.roster.isExpanded() || this.ordersWindow.isOpen() || (this.touch && this.shipConsole.isShown())) return 'paper';
    if (this.touch && (this.touchMenu?.isOpen() || (this.paused && !this.anyCardOpen()))) return 'screen';
    if (over(this.targetWindow.bounds())) return 'target';
    return [this.boardingUi.toastBounds(), this.legendCard.bounds(), this.legendStory.bounds(), this.jobCard.bounds(), this.mysticCard.bounds()].some(over) ? 'paper' : null;
  }

  /** HC-4: did this press begin on the interface? `over` = what Phaser found under the pointer BEFORE any handler ran (a window that closes on this very press still counts). */
  private pressOnUi(p: Phaser.Input.Pointer, over: readonly unknown[] = [], toastsPass = false): boolean {
    const hits = toastsPass ? over.filter((o) => !this.boardingUi.isToast(o)) : over; // a plain click that only fires goes through a game message (your wish 21 Dec: a message must not hide the enemy)
    if (hits.length > 0 || this.time.now < this.uiLockUntil || this.portCard.isOpen() || this.houseOpen()) return true;
    const rects = this.windowRects();
    const toast = this.boardingUi.toastBounds();
    if (toast && !toastsPass) rects.push(toast);
    return rects.some((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
  }

  /** HC-4 (Mac): CTRL or Command held at the click. */
  private modClick(p: Phaser.Input.Pointer): boolean {
    const e = p.event as MouseEvent | undefined;
    return !!e && (e.ctrlKey || e.metaKey);
  }

  /** HC-4 (your wish 21 Dec): is a live target (a ship, a monster, a gun of a port or village) on the screen inside this rectangle? */
  private targetUnder(r: { x: number; y: number; w: number; h: number }): boolean {
    return this.targetsIn(r) > 0;
  }

  /** HC-5: how many live targets stand in (or within 24 px of) a screen rectangle. */
  private targetsIn(r: { x: number; y: number; w: number; h: number }): number {
    const me = this.ship(this.myId);
    if (!me) return 0;
    const s = this.panel.values.pixelsPerMetre * this.shownZoom;
    const world = this.sim.world;
    const pts: { x: number; y: number }[] = world.ships.filter((sh) => sh.id !== this.myId && !sh.sunk && (this.knownIds.get(sh.id) ?? false));
    pts.push(...beastParts(world)); // HYD-1
    for (const port of PORTS) if (Math.abs(port.x - me.x) < 1500 && Math.abs(port.y - me.y) < 1500) for (const gun of port.guns ?? []) pts.push(gun);
    for (const v of world.villages ?? []) if (Math.abs(v.x - me.x) < 1500 && Math.abs(v.y - me.y) < 1500 && villageGunCount(v) > 0) pts.push(...villageGunSpots(v));
    const m = 24;
    const mine = this.toScreen(me.x, me.y, s); // your own ship counts too: a message must not hide her
    pts.push({ x: me.x, y: me.y });
    void mine;
    return pts.filter((q) => {
      const sc = this.toScreen(q.x, q.y, s);
      return sc.x >= r.x - m && sc.x <= r.x + r.w + m && sc.y >= r.y - m && sc.y <= r.y + r.h + m;
    }).length;
  }

  /** HC-4: the game message turns transparent while a target stands under it (and solid again after). */
  private stepToastFade(): void {
    const r = this.boardingUi.toastBounds();
    if (this.toastFading) {
      this.toastFading.left -= this.game.loop.delta / 1000;
      if (this.toastFading.left <= 0) this.toastFading = null;
      else return void this.boardingUi.setToastAlpha(this.toastFading.left / 0.3);
    }
    // HC-5 (your question 21 Dec: where is the fight?): the "active" objects are the live targets and your own ship on the screen. A message moves to the other
    // edge (top / bottom) when something stands in its place and the other place is empty, and stays there at least 1.5 s so it does not jump.
    if (r && this.time.now >= this.slotHoldUntil) {
      const here = this.toastSlot;
      const other = here === 'top' ? 'bottom' : 'top';
      const o = this.boardingUi.toastRectIn(other);
      if (this.targetsIn(r) > 0 && o && this.targetsIn(o) === 0) {
        this.toastSlot = other;
        this.slotHoldUntil = this.time.now + 1500;
        this.boardingUi.setToastSlot(other);
      }
    }
    const goal = r && !this.chart.isOpen() && this.targetUnder(r) ? TOAST_FADE_MIN : 1; // over the chart there is nothing to see through to // your wish 21 Dec: the text must stay readable (above 50 %)
    this.toastFade += Math.sign(goal - this.toastFade) * Math.min(Math.abs(goal - this.toastFade), 0.1);
    this.boardingUi.setToastAlpha(r ? this.toastFade : 1);
  }

  /** TAB: the GOALS window, open and shut; it takes the place of MESSAGES. */
  private toggleGoals(): void {
    if (this.roster.isExpanded()) return this.roster.collapse();
    if (!this.started || this.arena || this.paused || this.ended || this.banner.isShown() || this.boardScreen.isOpen() || this.villageScreen.isOpen() || this.shipConsole.isShown() || this.houseOpen()) return;
    this.messages.closeWindow();
    this.ordersWindow.close();
    this.roster.expand();
  }

  /** SHIFT + TAB: the MESSAGES page, open and shut. */
  private toggleMessages(): void {
    if (this.messages.windowOpen()) return this.messages.closeWindow();
    if (!this.started || this.arena || this.paused || this.ended || this.banner.isShown() || this.boardScreen.isOpen() || this.villageScreen.isOpen() || this.shipConsole.isShown() || this.houseOpen()) return;
    this.roster.collapse();
    this.ordersWindow.close();
    this.messages.openWindow();
  }

  /** While a message or a card shows over the chart, the chart and the orders under it are dimmed (your test 22 Dec). */
  private stepDim(): void {
    const on = this.chart.isOpen() && (this.boardingUi.toastBounds() !== null || this.anyCardOpen());
    if (on === this.dimOn && !on) return;
    this.dimOn = on;
    this.dim.clear();
    if (on) this.dim.fillStyle(0x000000, 0.5).fillRect(0, 0, this.scale.width, this.scale.height);
  }

  /** SO-1: every frame: the window follows the chart; the ship's orders in the world are the ones you chose (a new battle, a LAN host that has not got them yet). */
  private stepOrders(seconds: number): void {
    if (this.ordersWindow.isOpen()) {
      if (!this.chart.isOpen() || this.arena) this.ordersWindow.close();
      else this.ordersWindow.show(this.scale.width, this.scale.height, this.touch !== null, this.orders, seconds, this.lanOn());
    }
    if (this.ordersWindow.isOpen() && !this.lanOn()) return; // Solo waits: the new orders go to the helmsman when the sheet is shut
    if (!this.started || this.arena || !this.ship(this.myId) || this.time.now - this.ordersSentAt < 1000 || sameOrders(ordersOf(this.sim.world, this.myId), this.orders)) return;
    this.ordersSentAt = this.time.now;
    this.sim.queueCommand({ type: 'setOrders', shipId: this.myId, orders: this.orders });
  }

  /** HC-4: every frame: when the last open window closes, the sea ignores clicks for a moment (a tap that closes a card must not steer). */
  private stepUiLock(): void {
    const open = !!this.touchMenu?.isOpen() || this.chart.isOpen() || this.anyCardOpen() || this.portCard.isOpen() || this.houseOpen() || this.messages.windowOpen() || this.roster.isExpanded() || this.boardScreen.isOpen() || this.villageScreen.isOpen() || this.shipConsole.isShown() || this.pauseMenu.isShown();
    if (this.uiWasOpen && !open) this.uiLockUntil = this.time.now + 300;
    this.uiWasOpen = open;
  }

  /** HC-1: what lies under a screen point that a click could mean: an enemy ship, a friend, a shore or village gun, a legend. */
  private clickTarget(x: number, y: number): ClickTarget {
    const me = this.ship(this.myId);
    if (!me) return null;
    const s = this.panel.values.pixelsPerMetre * this.shownZoom;
    const world = this.sim.world;
    const ships = world.ships.filter((sh) => sh.id !== this.myId && !sh.sunk && (this.knownIds.get(sh.id) ?? false));
    const id = shipUnder(x, y, ships.map((sh) => ({ id: sh.id, ...this.toScreen(sh.x, sh.y, s) })));
    const ship = id === null ? undefined : this.ship(id);
    if (ship) return ship.team === me.team && !ship.abandoned ? { kind: 'ally', id: ship.id, x: ship.x, y: ship.y } : { kind: 'foe', id: ship.id, x: ship.x, y: ship.y };
    const things: { x: number; y: number }[] = beastParts(world); // HYD-1
    for (const port of PORTS) if (Math.abs(port.x - me.x) < 1500 && Math.abs(port.y - me.y) < 1500) for (const gun of port.guns ?? []) things.push(gun);
    for (const v of world.villages ?? []) if (Math.abs(v.x - me.x) < 1500 && Math.abs(v.y - me.y) < 1500 && villageGunCount(v) > 0) things.push(...villageGunSpots(v));
    let best: { x: number; y: number } | null = null;
    let bestD = 24;
    for (const t of things) {
      const sc = this.toScreen(t.x, t.y, s);
      const d = Math.hypot(sc.x - x, sc.y - y);
      if (d <= bestD) {
        best = t;
        bestD = d;
      }
    }
    return best ? { kind: 'thing', x: best.x, y: best.y } : null;
  }

  /** HC-1: what a click at (x, y) would do now: the target under it and the intent (also for the cursor). */
  private clickPlan(x: number, y: number): { target: ClickTarget; intent: ClickIntent } {
    const me = this.ship(this.myId);
    const target = this.clickTarget(x, y);
    if (!me || !target) return { target, intent: 'course' };
    const foe = target.kind === 'foe' ? this.ship(target.id) : undefined;
    const reason = target.kind === 'ally' ? null : planAimedFire(me, target.x, target.y, foe).reason;
    return { target, intent: clickIntent(target, reason) };
  }

  /**
   * HC-1 (your idea 20 Dec): a click or tap when the click steers. Open sea: a course that way (after a double-click's wait); an enemy, gun or
   * legend the guns reach: fire (phone: the first tap aims, the second fires); out of reach, or a friend: a course towards it; a double click
   * or tap: fire at the point. A port mark opens its card (on release) and does not steer.
   */
  private courseClick(x: number, y: number, second: boolean, ctrl = false): void {
    const me = this.ship(this.myId);
    if (!me || me.sunk || !this.started) return;
    const s = this.panel.values.pixelsPerMetre * this.shownZoom;
    const at = this.toWorld(x, y, s);
    if (second) {
      this.pendingCourse = null;
      if (this.touch) {
        const live = this.aimTouch && this.time.now < this.aimTouch.until ? this.aimTouch : null;
        if (live) {
          const sc = this.toScreen(this.aimTouchWorld(live).x, this.aimTouchWorld(live).y, s);
          if (this.fireAimed(sc.x, sc.y, true, this.aimK, live.targetId, { deliberate: true })) this.aimTouch = null;
          return;
        }
      }
      const t = this.clickTarget(x, y);
      this.fireAimed(x, y, true, 0, t && t.kind === 'foe' ? t.id : null, { deliberate: true });
      return;
    }
    if (this.portAt(at.x, at.y, s) >= 0) return; // the port's buoy or town: its card opens on release (HC-4)
    if (this.touch) {
      // a tap on the live aim fires it (as before)
      const live = this.aimTouch && this.time.now < this.aimTouch.until ? this.aimTouch : null;
      if (live) {
        const w = this.aimTouchWorld(live);
        const sc = this.toScreen(w.x, w.y, s);
        if (Math.hypot(sc.x - x, sc.y - y) <= AIM_HIT_PX) return void this.touchAimTap(x, y, false);
      }
    }
    const { target, intent } = this.clickPlan(x, y);
    // HC-4 (your wish 21 Dec): on a computer a course needs CTRL + click; a plain click only fires at what the guns reach (a double click, SHIFT, the right button as before)
    const chaseIt = target?.kind === 'foe' && (intent === 'courseToTarget' || (ctrl && intent === 'fire')); // HC-5: a click on an enemy the guns do not reach (or CTRL + click on any enemy) is a CHASE
    if (chaseIt && target?.kind === 'foe') return void this.startChase(target.id);
    if (!this.touch && !ctrl && intent !== 'fire') return;
    if (intent === 'fire' && (this.touch || !ctrl)) {
      if (this.touch) this.touchAimTap(x, y, false); // the phone: the first tap on a target aims (the cross follows her), the second fires
      else this.fireAimed(x, y, false, 0, target && target.kind === 'foe' ? target.id : null);
      return;
    }
    if (!this.touch && ctrl && !target) {
      // HC-5 (your wish 21 Dec): CTRL + click sets a route point, the helmsman goes round land; CTRL + SHIFT + click adds a point (up to four, a fifth wipes the oldest)
      this.chase = null;
      const old = routeOf(this.sim.world, this.myId);
      const points = this.keys.SHIFT.isDown && old && old.points.length > 0 ? withPoint(old.points, at) : [{ x: at.x, y: at.y }];
      this.pendingCourse = null;
      this.sim.queueCommand({ type: 'setRoute', shipId: this.myId, points, known: [...this.chartState.known] });
      this.markers2.clearCourseMark();
      if (me.speed < 0.3 && me.sailLevel < 0.05) this.say('NO WAY ON: SET SAIL', false, 1800);
      return;
    }
    const goal = (intent === 'courseToTarget' || (ctrl && intent === 'fire')) && target ? target : at;
    const headingRad = Math.atan2(goal.y - me.y, goal.x - me.x);
    this.pendingCourse = { at: this.time.now + (this.touch ? DOUBLE_TAP_SECONDS * 1000 : 0), headingRad, x: goal.x, y: goal.y }; // a computer: CTRL + click goes at once (no double click to wait for)
  }

  /** HC-5 (your wish 21 Dec): CHASE: the helmsman follows an enemy ship, aiming a little ahead of her. Only `setCourse` commands, nothing in the sim. */
  /** HC-5: close the game message with a melt (the X or ESC). */
  private closeToast(): void {
    if (this.boardToast) this.toastFading = { toast: this.boardToast.toast, left: 0.3 };
    this.boardToast = null;
  }

  private startChase(id: number): void {
    const foe = this.ship(id);
    if (!foe || foe.sunk) return;
    const mine = this.ship(this.myId);
    if (this.touch && mine && Math.hypot(foe.x - mine.x, foe.y - mine.y) <= viewJson.touchHelm.chaseEndM) return void this.say('TOO CLOSE TO CHASE', false, 1800);
    this.noteTouch(`chase ship ${id}`);
    this.pendingCourse = null;
    this.chase = { id, sentAt: this.time.now, lastAt: -1e9 };
    const seenAs = contactOf(this.sim.world, this.myId, id);
    this.say(`CHASING THE ${(seenAs?.nation && foe.name ? foe.name : classWords({ shipClass: foe.shipClass, best: seenAs?.level ?? 1 })).toUpperCase()}: STEER TO STOP`, false, 2200);
    this.stepChase();
  }

  /** ST-3: an order to the helmsman about the enemy on the target card (or the one he is busy with). */
  private orderHelm(order: HelmOrder): void {
    const me = this.ship(this.myId);
    if (!this.started || this.arena || this.paused || this.ended || !me || me.sunk) return;
    const man = routeOf(this.sim.world, this.myId)?.man;
    if (order === 'off') {
      if (man) this.sim.queueCommand({ type: 'setRudder', shipId: this.myId, value: 0 });
      return;
    }
    const targetId = this.signTarget ?? man?.targetId ?? null;
    const foe = targetId === null ? undefined : this.ship(targetId);
    if (!foe || !canManoeuvre(this.sim.world, me, foe)) return void this.say('NO ENEMY TO STEER BY', false, 1500);
    this.chase = null;
    this.pendingCourse = null;
    this.noteTouch(`helm: ${order} against ship ${foe.id}`);
    this.sim.queueCommand({ type: 'manoeuvre', shipId: this.myId, order, targetId: foe.id });
  }

  /** ST-3: the pad stands there while an enemy is near, or while he is at work. */
  private stepHelmPad(me: ShipState, covered: boolean): void {
    const man = routeOf(this.sim.world, this.myId)?.man;
    const foe = this.signTarget === null ? undefined : this.ship(this.signTarget);
    const near = !!foe && Math.hypot(foe.x - me.x, foe.y - me.y) <= viewJson.helmPadM && canManoeuvre(this.sim.world, me, foe);
    const show = !covered && !me.sunk && (man !== undefined || (near && (this.touch === null || this.look.guns)));
    const { width, height } = this.scale;
    this.helmPad.update(show ? helmPadLayout(width, height, this.touch !== null, hudLayout(width, height, this.touch !== null, this.hud.isShipOpen())) : null, man?.order ?? null);
  }

  private stepChase(): void {
    const c = this.chase;
    const me = this.ship(this.myId);
    if (!c || !me) return;
    const foe = this.ship(c.id);
    const route = routeOf(this.sim.world, this.myId);
    if (me.sunk || !foe || foe.sunk || !(this.knownIds.get(foe.id) ?? false)) {
      this.chase = null;
      if (!me.sunk) this.say('CHASE ENDED', false, 1500);
      return;
    }
    if (this.time.now - c.sentAt > 600 && route?.course === undefined) return void (this.chase = null); // the rudder, the chart or a route took the helm back
    if (this.touch && Math.hypot(foe.x - me.x, foe.y - me.y) <= viewJson.touchHelm.chaseEndM) {
      this.chase = null; // MOB-2 (your test 26 Dec): near her the helm is yours: nothing turns the ship while you aim
      this.noteTouch(`the chase ends near ship ${c.id}`);
      return void this.say('CLOSE: THE HELM IS YOURS', false, 2200);
    }
    if (this.time.now - c.lastAt < 500) return;
    c.lastAt = this.time.now;
    const dist = Math.hypot(foe.x - me.x, foe.y - me.y);
    const lead = Math.min(dist / Math.max(4, me.speed), 10) * 0.7; // seconds ahead
    const gx = foe.x + Math.cos(foe.headingRad) * foe.speed * lead;
    const gy = foe.y + Math.sin(foe.headingRad) * foe.speed * lead;
    const heading = Math.atan2(gy - me.y, gx - me.x);
    const cur = route?.course;
    if (cur !== undefined && Math.abs(Math.atan2(Math.sin(heading - cur), Math.cos(heading - cur))) < 0.04) return;
    this.sim.queueCommand({ type: 'setCourse', shipId: this.myId, headingRad: heading });
    c.sentAt = this.time.now;
  }

  /** HC-1: each frame: a course whose double-click wait is over goes to the helmsman; the course line and the cursor. */
  private stepCourse(me: ShipState): void {
    const pc = this.pendingCourse;
    if (pc && this.time.now >= pc.at) {
      this.pendingCourse = null;
      this.sim.queueCommand({ type: 'setCourse', shipId: this.myId, headingRad: pc.headingRad });
      this.markers2.markCourse(pc.x, pc.y);
      if (me.speed < 0.3 && me.sailLevel < 0.05) this.say('NO WAY ON: SET SAIL', false, 1800);
    }
    // HC-3 (your wish 21 Dec): the chart owns the helm while it is open: a click not yet sent is dropped, and a route from the chart wipes the old course (line and ring)
    if (this.chart.isOpen() && this.pendingCourse) this.pendingCourse = null;
    if (this.chart.isOpen()) this.chase = null;
    this.stepChase();
    const route = routeOf(this.sim.world, this.myId);
    const hasCourse = route?.course !== undefined && !me.sunk;
    if (!hasCourse) this.markers2.clearCourseMark();
    this.markers2.setCourse(hasCourse ? { x: me.x, y: me.y, headingRad: route!.course! } : null);
    const sc = this.panel.values.pixelsPerMetre * this.shownZoom;
    this.markers2.setRoute(me.sunk || this.arena ? [] : clipPolyline(routePolyline(me, route), Math.hypot(this.scale.width, this.scale.height) / Math.max(sc, 0.01)));
    if (this.touch || this.arena) return;
    // the cursor tells what a click will do: a crosshair = fire, the wheel = a course
    let cursor = 'default';
    const windowOpen = this.chart.isOpen() || this.ended || this.banner.isShown() || this.boardScreen.isOpen() || this.villageScreen.isOpen() || this.shipConsole.isShown() || this.messages.windowOpen() || this.roster.isExpanded() || this.anyCardOpen();
    if (this.fireMode === 'aimed' && this.started && !this.paused && !me.sunk && !windowOpen) { // HC-3: an open chart or window: the usual arrow
      const p = this.input.activePointer;
      if (this.keys.SHIFT.isDown || this.clickMode === 'fire') cursor = 'crosshair';
      else if (this.modHeld) cursor = COURSE_CURSOR; // HC-4: the wheel only while CTRL is held
      else cursor = this.clickPlan(p.x, p.y).intent === 'fire' ? 'crosshair' : 'default';
    }
    if (cursor !== this.cursorNow) {
      this.cursorNow = cursor;
      this.input.setDefaultCursor(cursor);
    }
  }

  /** GN-2d: is this screen point on your own ship (a finger's width)? */
  private onMyShip(x: number, y: number): boolean {
    const me = this.ship(this.myId);
    if (!me || me.sunk) return false;
    const sc = this.toScreen(me.x, me.y, this.panel.values.pixelsPerMetre * this.shownZoom);
    return Math.hypot(sc.x - x, sc.y - y) <= 22;
  }

  private openShipAmmoMenu(): void {
    const me = this.ship(this.myId);
    if (!me || !this.ammoMenu) return;
    const sc = this.toScreen(me.x, me.y, this.panel.values.pixelsPerMetre * this.shownZoom);
    this.shipPress = null;
    this.ammoMenu.open({ x: sc.x - 24, y: sc.y - 12, w: 48, h: 48 }, true); // beside the ship, about level with her
  }

  /** GN-2d: each frame: a finger held still on your ship for a long press opens the shot menu. */
  private watchShipPress(): void {
    const sp = this.shipPress;
    if (!sp) return;
    const p = this.input.activePointer;
    if (!p.isDown || Math.hypot(p.x - sp.x, p.y - sp.y) > 10) return void (this.shipPress = null);
    if (this.time.now - sp.at >= LONG_PRESS_SECONDS * 1000) this.openShipAmmoMenu();
  }

  /** HC-6: each frame: a finger held still on free sea for COURSE_PRESS_SECONDS sets the course (on an enemy: a chase). */
  private watchSeaPress(): void {
    const sp = this.seaPress;
    if (!sp) return;
    const p = this.input.activePointer;
    if (!p.isDown || Math.hypot(p.x - sp.x, p.y - sp.y) > COURSE_PRESS_SLOP_PX || (this.input.pointer1.isDown && this.input.pointer2.isDown) || this.paused || this.chart.isOpen()) return void (this.seaPress = null);
    if (this.time.now - sp.at < COURSE_PRESS_SECONDS * 1000) return;
    this.seaPress = null;
    this.longPressCourse(sp.x, sp.y);
  }

  private holdHints = 2; // MOB-2: the first taps on a quiet sea tell what to do
  private routeAskedAt = -Infinity; // MOB-2: a hold on the sea asked to be repeated (a way from the chart is laid)
  private mapBigUntil = 0; // MOB-2: the map of a touch screen is big until then
  private fightZoom: number | null = null; // MOB-2: the zoom your fingers chose in this fight
  private framed: number | null = null; // MOB-2: the enemy the camera frames with you

  /** MOB-2: the log tells what the fingers did to the helm and the screen (a phone's log is read later). */
  private noteTouch(what: string): void {
    if (this.touch) this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `TOUCH: ${what}`);
  }

  /** MOB-2: does the fight camera of a touch screen lead now? */
  private fightView(): boolean {
    return this.touch !== null && !this.arena && !this.freeView && this.screenMode.mode === 'fight';
  }

  /** HC-6: the course (or chase) of a long press at screen (x, y). The marker stays on that point. */
  private longPressCourse(x: number, y: number): void {
    const me = this.ship(this.myId);
    if (!me || me.sunk || !this.started) return;
    if (this.touch) {
      const onRoute = (routeOf(this.sim.world, this.myId)?.points.length ?? 0) > 0;
      const does = holdDoes(this.screenMode.mode, this.clickTarget(x, y)?.kind === 'foe', onRoute, (this.time.now - this.routeAskedAt) / 1000, viewJson.touchHelm.askSeconds);
      if (does === 'nothing') return;
      if (does === 'ask') {
        this.routeAskedAt = this.time.now;
        return void this.say('ON ROUTE. HOLD AGAIN TO LEAVE IT', false, viewJson.touchHelm.askSeconds * 1000);
      }
      this.routeAskedAt = -Infinity;
      this.noteTouch(`course to (${Math.round(this.toWorld(x, y, this.panel.values.pixelsPerMetre * this.shownZoom).x)}, ${Math.round(this.toWorld(x, y, this.panel.values.pixelsPerMetre * this.shownZoom).y)})${onRoute ? ', the route is left' : ''}`);
    }
    const s = this.panel.values.pixelsPerMetre * this.shownZoom;
    const at = this.toWorld(x, y, s);
    const { target } = this.clickPlan(x, y);
    this.aimTouch = null; // the first touch of the press had set an aim: it is a course now
    if (target?.kind === 'foe') this.startChase(target.id);
    else {
      this.chase = null;
      this.pendingCourse = { at: this.time.now, headingRad: Math.atan2(at.y - me.y, at.x - me.x), x: at.x, y: at.y };
    }
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(15);
  }

  /** QB-3: where the hunted ship was when the job was taken (the port's tip): words from the view/placeWords helper. */
  /** CR-3b: the merchant in your care. */
  private wardShip(): ShipState | undefined {
    const id = contractOf(this.sim.world, this.myId)?.wardId;
    return id === undefined ? undefined : this.ship(id);
  }

  private huntWhere(): string {
    const c = contractOf(this.sim.world, this.myId);
    const s = c?.targetId !== undefined ? this.ship(c.targetId) : undefined;
    return s ? whereWords(this.ship(this.myId), s).toUpperCase() : 'SOMEWHERE AT SEA';
  }

  private anyCardOpen(): boolean {
    return this.legendCard.isOpen() || this.legendStory.isOpen() || this.jobCard.isOpen() || this.mysticCard.isOpen();
  }

  /** LS-8 (your test 19 Dec: the windows covered each other): one card at a time; a new one replaces the old (every message is also in the MESSAGES list). */
  private openCard(card: InfoCard, o: InfoCardOptions): void {
    for (const c of [this.legendCard, this.legendStory, this.jobCard, this.mysticCard]) if (c !== card) c.hide();
    this.boardToast = null;
    card.show(this.scale.width, this.scale.height, o);
  }

  /** The whole legend of the Flying Dutchman, with the picture of her captain; he laughs when it opens. */
  private openLegendStory(): void {
    this.openCard(this.legendStory, { title: 'THE FLYING DUTCHMAN', body: DUTCHMAN_LEGEND(LEGENDS.dutchman.graceS / 60, LEGENDS.dutchman.curseS / 60), seconds: 60, tall: true, art: this.textures.exists('dutchman_legend') ? 'dutchman_legend' : undefined });
    const me = this.ship(this.myId);
    if (me) this.sounds.play('dutchman-laugh', me.x, me.y, me, 400, 0.9, 0);
  }

  private minimapHit(x: number, y: number): boolean {
    const b = this.minimap.bounds();
    return !!b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  }

  /** GN-2 (touch): the first tap sets the aim (5 s); a tap on the aim fires; a tap elsewhere moves it. */
  private touchAimTap(x: number, y: number, second: boolean): void {
    const me = this.ship(this.myId);
    if (!me || me.sunk || !this.started) return;
    const s = this.panel.values.pixelsPerMetre * this.shownZoom;
    const live = this.aimTouch && this.time.now < this.aimTouch.until ? this.aimTouch : null;
    if (live) {
      const at = this.aimTouchWorld(live);
      const sc = this.toScreen(at.x, at.y, s);
      if (second || Math.hypot(sc.x - x, sc.y - y) <= AIM_HIT_PX) {
        if (this.fireAimed(sc.x, sc.y, second, this.aimK, live.targetId, { deliberate: second })) this.aimTouch = null;
        return;
      }
    }
    const at = this.toWorld(x, y, s);
    const foes = this.sim.world.ships
      .filter((sh) => sh.id !== this.myId && !sh.sunk && sh.team !== me.team && !sh.abandoned && (this.knownIds.get(sh.id) ?? false))
      .map((sh) => ({ id: sh.id, ...this.toScreen(sh.x, sh.y, s) }));
    const id = shipUnder(x, y, foes);
    if (id === null && portNear(PORTS, at.x, at.y, 22 / s) >= 0) return; // the port ring has its own tap
    // GN-3: a new aim keeps what the guns had settled, less the swing to the new point (settleStep in updateAimView)
    this.aimTouch = { wx: at.x, wy: at.y, targetId: id, since: this.time.now, until: this.time.now + AIM_TOUCH_MS };
  }

  /** Where the touch aim is now (it follows a locked ship). */
  private aimTouchWorld(a: { wx: number; wy: number; targetId: number | null }): { x: number; y: number } {
    const t = a.targetId === null ? undefined : this.ship(a.targetId);
    return t && !t.sunk ? { x: t.x, y: t.y } : { x: a.wx, y: a.wy };
  }

  /** GN-2 / GN-3: each frame: the cross, the arc of the side that serves it, and the scatter ellipse (only while aiming); the guns settle. */
  private updateAimView(me: ShipState, params: ShipParams, dtS: number): void {
    const s = this.panel.values.pixelsPerMetre * this.shownZoom;
    let world: { x: number; y: number } | null = null;
    let locked: number | null = null;
    if (this.fireMode === 'aimed' && !this.arena && !me.sunk) {
      if (this.touch) {
        if (this.aimTouch && this.time.now >= this.aimTouch.until) this.aimTouch = null;
        if (this.helpOn()) {
          world = this.stickPoint(me); // MOB-3: the joystick's aim: the target and the shift
          locked = world ? this.stickShip() : null;
        } else if (this.aimTouch) {
          world = this.aimTouchWorld(this.aimTouch);
          locked = this.aimTouch.targetId;
        }
      } else if (this.keys.SHIFT.isDown) {
        // GN-3 (review 19 Dec): the cursor over an enemy locks the aim on her, so tracking a moving ship no longer starts the settling again
        const ptr = this.input.activePointer;
        const foes = this.sim.world.ships
          .filter((sh) => sh.id !== this.myId && !sh.sunk && sh.team !== me.team && !sh.abandoned && (this.knownIds.get(sh.id) ?? false))
          .map((sh) => ({ id: sh.id, ...this.toScreen(sh.x, sh.y, s) }));
        locked = shipUnder(ptr.x, ptr.y, foes);
        const t = locked === null ? undefined : this.ship(locked);
        world = t ? { x: t.x, y: t.y } : this.toWorld(ptr.x, ptr.y, s);
      }
    }
    this.aimLockPc = this.touch ? null : locked;
    this.stickPlan = null;
    if (!world) {
      this.aimK = 0;
      this.aimRel = null;
      return void this.markers2.setAim(null);
    }
    const target = locked === null ? undefined : this.ship(locked);
    const plan = planAimedFire(me, world.x, world.y, target);
    this.stickPlan = plan;
    const origin = plan.side ? batteryOrigin(me, params, plan.side) : { x: me.x, y: me.y };
    // GN-3: the guns settle by the sim's rule, on the game's time (a pause no longer settles them), and lose it when the aim swings round
    if (plan.side && (plan.reason === 'ok' || plan.reason === 'reload' || plan.reason === 'crew')) {
      const rel = aimBearingRel(me, origin, world.x, world.y);
      this.aimK = settleStep(this.aimK, this.paused ? 0 : dtS * this.stickSlow(), this.aimRel === null ? 0 : rel - this.aimRel, me);
      this.aimRel = rel;
    } else {
      this.aimK = 0;
      this.aimRel = null;
    }
    const dist = Math.hypot(world.x - origin.x, world.y - origin.y);
    const spread = aimSpread(me, dist, this.aimK, this.sim.world.wind.strength);
    const k = viewJson.landingEllipseSigmas;
    // The guns of a side fire parallel: the strip is as wide as the battery seen from the line of fire (a broadside abeam: the length of its guns).
    const dirRad = Math.atan2(world.y - origin.y, world.x - origin.x);
    let halfStrip = 0;
    let halfDepth = 0;
    if (plan.side && gunsOn(params, plan.side) > 1) {
      const p0 = gunPosition(me, params, plan.side, 0);
      const p1 = gunPosition(me, params, plan.side, gunsOn(params, plan.side) - 1);
      halfStrip = Math.abs((p1.x - p0.x) * Math.sin(dirRad) - (p1.y - p0.y) * Math.cos(dirRad)) / 2;
      halfDepth = Math.abs((p1.x - p0.x) * Math.cos(dirRad) + (p1.y - p0.y) * Math.sin(dirRad)) / 2;
    }
    // GN-2c: on a locked ship, the point the balls fall on (her course x the gunners' share of the lead x the flight time)
    const flight = plan.guns[0]?.seconds;
    const fall = target && flight !== undefined ? { x: world.x + Math.cos(target.headingRad) * target.speed * leadShareOf(me) * flight, y: world.y + Math.sin(target.headingRad) * target.speed * leadShareOf(me) * flight } : undefined;
    const help = this.helpOn();
    this.markers2.setAim({ ...(help && target ? { from: { x: target.x, y: target.y } } : {}), ...(target && (!help || this.stick?.held || rakeFrom(me, target) !== null) ? { rake: { headingRad: target.headingRad, end: rakeFrom(me, target) } } : {}), fall, x: world.x, y: world.y, side: plan.side, ok: plan.reason === 'ok', settle: this.aimK, alongM: Math.max(1.5, halfDepth + spread.alongM * k), acrossM: Math.max(1.5, halfStrip + spread.acrossM * k), dirRad });
  }

  /** GN-1: a click (or tap) at screen (x, y): every gun of the side that faces it trains on that point and fires when loaded. */
  /** Returns false when the shot was held back in port water (a plain click there never fires). */
  private fireAimed(x: number, y: number, volley: boolean, settle = 1, lockedId: number | null = null, opts: { single?: boolean; deliberate?: boolean } = {}): boolean {
    const me = this.ship(this.myId);
    const params = me ? SHIP_CLASSES[me.shipClass] : undefined;
    if (!me || !params || me.sunk || !this.started) return true;
    const s = this.panel.values.pixelsPerMetre * this.shownZoom;
    const at = this.toWorld(x, y, s);
    // GN-2d (your test 20 Dec: a click on the port ring fired and the port punished you): in port water, yours or the point's, a plain
    // click or tap does not fire. PC: SHIFT + click (or Q / E / Space) fires; touch: a double tap.
    const portWater = (px: number, py: number): boolean => PORTS.some((port) => Math.hypot(port.x - px, port.y - py) <= DAMAGE.port.safeRange);
    if (!opts.deliberate && (portWater(me.x, me.y) || portWater(at.x, at.y))) {
      this.say(this.touch ? 'PORT WATER: DOUBLE TAP TO FIRE' : 'PORT WATER: SHIFT + CLICK TO FIRE', false, 1600);
      return false;
    }
    const foes = this.sim.world.ships
      .filter((sh) => sh.id !== this.myId && !sh.sunk && sh.team !== me.team && !sh.abandoned && (this.knownIds.get(sh.id) ?? false))
      .map((sh) => ({ id: sh.id, ...this.toScreen(sh.x, sh.y, s) }));
    const id = lockedId ?? shipUnder(x, y, foes);
    const target = id === null ? undefined : this.ship(id);
    // A click right on a port (its mark) opens the port card (tapPortRing): it does not fire, unless an enemy ship is under it.
    if (!target && portNear(PORTS, at.x, at.y, 22 / s) >= 0) return true;
    const plan = planAimedFire(me, target ? target.x : at.x, target ? target.y : at.y, target);
    if (plan.reason !== 'ok') {
      const why = plan.reason === 'arc' ? 'OUT OF ARC: TURN THE SHIP' : plan.reason === 'range' ? 'OUT OF RANGE' : plan.reason === 'crew' ? 'NO GUNNERS ON THAT SIDE' : 'RELOADING';
      this.say(why, false, 1200);
      this.markers2.addRefusal(at.x, at.y, 0.9); // GN-1b: a red cross where you clicked, so a refusal is never silent
      if (this.aimLogged < 60) {
        this.aimLogged++;
        this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `AIM REFUSED: ${plan.reason} at (${Math.round(at.x)}, ${Math.round(at.y)}), ${Math.round(Math.hypot(at.x - me.x, at.y - me.y))} m from ship ${me.id}, side ${plan.side ?? 'none'}`);
      }
      return true;
    }
    this.sim.queueCommand({ type: 'fireAt', ...(opts.single ? { single: true } : {}), shipId: this.myId, x: target ? target.x : at.x, y: target ? target.y : at.y, ...(target ? { targetId: target.id } : {}), ...(volley ? { volley: true } : {}), settle });
    this.markers2.addGhost(target ? target.x : at.x, target ? target.y : at.y, Math.max(...plan.guns.map((gun) => gun.seconds)) + 0.8);
    return true;
  }

  /**
   * HC-2: a fire button of the phone. With a live aim that this side serves, the side fires at it (a settled shot when the guns have settled);
   * otherwise the whole side fires its broadside as before. A button is a deliberate shot (it may fire in port water).
   */
  private fireTouchButton(side: Side): void {
    const me = this.ship(this.myId);
    const live = this.aimTouch && this.time.now < this.aimTouch.until ? this.aimTouch : null;
    if (me && live && this.fireMode === 'aimed') {
      const w = this.aimTouchWorld(live);
      const target = live.targetId === null ? undefined : this.ship(live.targetId);
      if (planAimedFire(me, w.x, w.y, target).side === side) {
        const sc = this.toScreen(w.x, w.y, this.panel.values.pixelsPerMetre * this.shownZoom);
        if (this.fireAimed(sc.x, sc.y, false, this.aimK, live.targetId, { deliberate: true })) this.aimTouch = null;
        return;
      }
    }
    this.firePlayer(side);
  }

  private firePlayer(side: Side): void {
    const me = this.ship(this.myId);
    const params = me ? SHIP_CLASSES[me.shipClass] : undefined;
    // M3 step 7f: no training: the bow chaser fires dead ahead, you aim by turning the ship.
    const trainDeg = 0;
    this.sim.queueCommand({ type: 'fire', shipId: this.myId, side });
    if (!me || !params || me.sunk || reloadLeft(me, side) > 0 || gunsOn(params, side) <= 0) return;
    const p = turnAbout(me, predictLanding(me, params, side, STEP_SECONDS), trainDeg);
    this.markers2.addGhost(p.x, p.y, predictLanding(me, params, side, STEP_SECONDS).seconds + 0.8);
    // 11 Dec (your test: "no aim marks when I fire in multiplayer"): a LAN page writes what it drew, so the next log shows why.
    if (this.lanClient && this.aimLogged < 40) {
      this.aimLogged++;
      const foes = this.sim.world.ships.filter((sh) => sh.team !== me.team && !sh.abandoned && !sh.sunk && Math.hypot(sh.x - me.x, sh.y - me.y) <= viewJson.sideMarkerRangeM).length;
      this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `AIM: ${side} fired from ship ${me.id} (team ${me.team}), cross at (${Math.round(p.x)}, ${Math.round(p.y)}), crosses alive ${this.markers2.ghostCount()}, foes within ${viewJson.sideMarkerRangeM} m ${foes} (side marks ${foes > 0 || this.time.now < this.aimShowUntil ? 'on' : 'off'}), focus ship ${this.sim.world.ships[this.focusIndex]?.id}`);
    }
  }

  /**
   * Sounds, screen shake and hit flashes for this frame's events (M2 step 6).
   * We listen from the middle of the view, so the pan matches what you see.
   */
  private playJuice(events: readonly SimEvent[], halfWidthM: number): void {
    const v = this.panel.values;
    this.sounds.enabled = v.sound;
    this.sounds.volume = v.volume;
    const me = this.sim.world.ships[this.focusIndex];
    const myId = this.arena ? -1 : this.myId; // the arena does not shake the view
    const ear = this.cameraCentre ?? (me ? { x: me.x, y: me.y } : { x: 0, y: 0 });
    const cam = this.cameras.main;
    const shake = (how: { ms: number; intensity: number }): void => {
      if (v.screenShake) cam.shake(how.ms, how.intensity);
    };
    const hurt = myId >= 0 ? woundCry(events, myId) : null; // ST-2: it matters more than a raking hit
    if (hurt) {
      this.rakeCryUntil = this.time.now + 2500;
      this.say(hurt.words, hurt.good, 2400);
    }
    const cry = myId >= 0 && this.time.now >= this.rakeCryUntil ? rakeCry(events, myId) : null; // ST-1
    if (cry) {
      this.rakeCryUntil = this.time.now + 5000;
      this.say(cry.words, cry.good, 2200);
    }
    for (const e of events) {
      switch (e.type) {
        case 'gunFired':
          this.sounds.play('cannon', e.x, e.y, ear, halfWidthM, 0.8, 150);
          if (e.shipId === myId) shake(SHAKE_MY_GUN);
          break;
        case 'shoreFired':
        case 'villageFired':
          this.sounds.play('cannon', e.x, e.y, ear, halfWidthM, 1, 60);
          break;
        case 'splash':
          this.sounds.play('splash', e.x, e.y, ear, halfWidthM, 0.35, 250);
          break;
        case 'landHit':
          this.sounds.play('hit_wood', e.x, e.y, ear, halfWidthM, 0.3, 250);
          break;
        case 'hit': {
          // Hits on your own ship are right under your ear, so they are played softer (your feedback, 15 Nov).
          const own = e.shipId === me?.id ? 0.55 : 1;
          this.sounds.play(e.zone === 'hull' ? 'hit_wood' : 'hit_canvas', e.x, e.y, ear, halfWidthM, (e.zone === 'hull' ? 0.6 : 0.5) * own, 200);
          const index = this.sim.world.ships.findIndex((sh) => sh.id === e.shipId);
          if (index >= 0) this.hitFlash[index] = HIT_FLASH_SECONDS;
          if (e.shipId === myId && e.zone === 'hull') shake(SHAKE_MY_HIT);
          break;
        }
        case 'collision': {
          // Two hulls crash together: a loud crack, both ships flash, the view jumps if you are one of them.
          this.sounds.play('hit_wood', e.x, e.y, ear, halfWidthM, 1, 80);
          for (const id of [e.shipA, e.shipB]) {
            const index = this.sim.world.ships.findIndex((sh) => sh.id === id);
            if (index >= 0) this.hitFlash[index] = HIT_FLASH_SECONDS * 2;
          }
          if (e.shipA === myId || e.shipB === myId) shake(SHAKE_COLLISION);
          break;
        }
        case 'boarding': {
          // M4-4: the grapples bite: two blows of wood (new sounds later).
          const a = this.sim.world.ships.find((sh) => sh.id === e.shipId);
          if (a) this.sounds.play('hit_wood', a.x, a.y, ear, halfWidthM, 0.9, 400);
          break;
        }
        case 'boardWave': {
          // M4e-5: each wave of boarding is a clash of steel and a volley: wood and canvas, lower for a bigger loss.
          const t = this.sim.world.ships.find((sh) => sh.id === e.targetId);
          if (t) {
            this.sounds.play('hit_wood', t.x, t.y, ear, halfWidthM, 0.7, 500);
            this.sounds.play('hit_canvas', t.x, t.y, ear, halfWidthM, 0.6, e.lostAttackers + e.lostDefenders > 20 ? -200 : 100);
          }
          break;
        }
        // LS-5c: the legend sounds (your choice 18 Dec: Bell 2, Roar 2, Whirl 3).
        case 'whirlpoolBorn':
          this.sounds.play('whirlpool', e.x, e.y, ear, halfWidthM, 0.9, 0);
          break;
        case 'sirensBorn': // FUN-2: far away, then in your ear
          if (!this.arena) this.sounds.play('siren-song', e.x, e.y, ear, halfWidthM, 1, 0);
          break;
        case 'lightning':
          if (e.hit !== 'gone') this.sounds.play('thunder', e.x, e.y, ear, halfWidthM, 1, 60);
          if (e.shipId === myId && e.hit !== 'gone') shake(SHAKE_SINK);
          break;
        case 'ghostBorn':
          this.sounds.play('ghost-bell', e.x, e.y, ear, halfWidthM, 0.9, 0);
          break;
        case 'dutchmanBorn':
          this.sounds.play('ghost-bell', e.x, e.y, ear, halfWidthM, 0.9, -250); // LS-7: a lower bell
          if (!this.arena) this.sounds.play('ghost-bell', ear.x, ear.y, ear, halfWidthM, 0.8, -250); // LS-7b: and once in your own ear (you heard none of them)
          break;
        case 'dutchmanMet':
          if (e.shipId === myId) {
            this.sounds.play('ghost-bell', ear.x, ear.y, ear, halfWidthM, 1, -450);
            this.time.delayedCall(700, () => this.sounds.play('whirlpool', ear.x, ear.y, ear, halfWidthM, 0.7, -300));
          }
          break;
        case 'dutchmanHit':
          this.neon.hit(e.x, e.y); // LS-7b: neon sparks and a ghostly chime on every hit
          this.sounds.play('neon-zap', e.x, e.y, ear, halfWidthM, 0.9, 0); // GN-2b: sparks, not a bell
          break;
        case 'dutchmanSunk':
          this.neon.burst(e.x, e.y);
          this.sounds.play('neon-boom', e.x, e.y, ear, halfWidthM, 1, 0);
          this.sounds.play('sink', e.x, e.y, ear, halfWidthM, 0.6, -300);
          this.cameras.main.flash(350, 120, 255, 200); // GN-2b: a flash of the whole screen
          shake(SHAKE_SINK);
          break;
        case 'krakenBorn':
          this.sounds.play('kraken-roar', e.x, e.y, ear, halfWidthM, 1, 0);
          break;
        case 'hydraBorn': // HYD-1
          this.sounds.play('whirlpool', e.x, e.y, ear, halfWidthM, 0.9, 0);
          break;
        case 'hydraRises':
          this.sounds.play('hydra-roar', e.x, e.y, ear, halfWidthM, 1, 0);
          shake(SHAKE_SINK);
          break;
        case 'hydraSpit':
          this.sounds.play('fire-spit', e.x, e.y, ear, halfWidthM, 0.9, 200);
          break;
        case 'hydraFire':
          this.sounds.play(e.shipId === undefined ? 'splash' : 'hit_wood', e.x, e.y, ear, halfWidthM, 0.8, 200);
          if (e.shipId === myId) shake(SHAKE_SINK);
          break;
        case 'hydraHit':
          this.sounds.play(e.cut ? 'hydra-roar' : 'hit_canvas', this.sim.world.legends?.hydra?.heads[e.head]?.x ?? ear.x, this.sim.world.legends?.hydra?.heads[e.head]?.y ?? ear.y, ear, halfWidthM, e.cut ? 0.6 : 0.8, e.cut ? 500 : 100);
          break;
        case 'krakenGrab': {
          const t = this.sim.world.ships.find((sh) => sh.id === e.shipId);
          if (t) this.sounds.play('kraken-roar', t.x, t.y, ear, halfWidthM, 1, -150);
          break;
        }
        case 'ransom':
        case 'yielded': {
          const bellId = e.type === 'ransom' ? e.targetId : e.shipId;
          const t = this.sim.world.ships.find((sh) => sh.id === bellId);
          if (t) this.sounds.play('bell', t.x, t.y, ear, halfWidthM, 0.7, -100);
          break;
        }
        case 'captured': {
          const t = this.sim.world.ships.find((sh) => sh.id === e.shipId);
          if (t) this.sounds.play('hit_canvas', t.x, t.y, ear, halfWidthM, 0.8, -300);
          break;
        }
        case 'rescued': {
          const rescuer = this.sim.world.ships.find((x) => x.id === e.byShipId);
          if (rescuer) this.lifeboats.pickup(rescuer.x, rescuer.y);
          break;
        }
        case 'auction':
          // Three short rings of the bell (the player hears them only near the port).
          for (let i = 0; i < 3; i++) this.time.delayedCall(i * 700, () => this.sounds.play('bell', e.x, e.y, ear, halfWidthM, 0.8, 0));
          break;
        case 'prizeSold': {
          const sold = this.sim.world.ships.find((x) => x.id === e.shipId);
          if (sold) {
            this.auction.burst(sold.x, sold.y);
            this.sales.set(sold.id, { t: 0, x: sold.x, y: sold.y, reappeared: false });
            this.sounds.play('bell', sold.x, sold.y, ear, halfWidthM, 1, 300);
          }
          break;
        }
        case 'sunk':
          this.sounds.play('sink', e.x, e.y, ear, halfWidthM, 1, 50);
          if (!this.arena) shake(SHAKE_SINK);
          break;
      }
    }
  }

  /** One line per bot for the debug text: "bot 2 engage, port side". */
  private botLine(): string[] {
    // M3 step 7c: the bot's name (the arena pilot, or the ship's nation in a battle) and its ship class.
    const pilots = this.sim.world.arena?.pilots ?? [];
    return this.sim.world.bots.map((bot) => {
      const ship = this.ship(bot.shipId);
      const pilot = pilots.find((p) => p.shipId === bot.shipId);
      const name = pilot ? `#${pilot.number} ${pilot.name}` : `${(ship && flagSeen(this.sim.world, this.myId, ship, false)) ?? 'bot'} ${bot.shipId}`; // D82: the flag you believe, not the real one
      const mark = caravanMarkOf(this.sim.world, bot.shipId); // Squadrons 3: [C3] = caravan 3, [C?] = waits in port for an escort
      const head = `${name}${mark ? ` ${markTag(mark)}` : ''}, ${ship?.shipClass ?? '?'}`;
      if (ship?.sunk) return `${head}: sunk`;
      const skills = skillsText(ship, bot); // M3 step 7c
      const m4 = ship ? shipM4Tag(this.sim.world, ship) : ''; // M4-3: struck, boarding, prize, crew, gold, hold
      return `${head}${skills ? ` (${skills})` : ''}: ${bot.mode}${bot.side ? `, ${bot.side}` : ''}${bot.tack !== 0 ? `, tack ${bot.tack > 0 ? '+' : '-'}` : ''}${m4 ? ` | ${m4}` : ''}`;
    });
  }

  /** JOB-1: what is known of a ship: the sight list of yours keeps the best look so far; the flag is sure where a false one would have come down. */
  private targetFacts(me: ShipState, t: ShipState, detail: 0 | 1 | 2, flagKey: string | null | undefined): TargetFacts {
    const cls = SHIP_CLASSES[t.shipClass];
    const distanceM = Math.hypot(t.x - me.x, t.y - me.y);
    const friend = t.team === me.team;
    const best = this.sim.world.sight && !friend ? (contactOf(this.sim.world, me.id, t.id)?.level ?? 1) : 4;
    const seen = flagKey ?? null;
    return {
      shipClass: t.shipClass,
      best,
      detail,
      distanceM,
      headingRad: t.headingRad,
      speedMps: t.speed,
      hullShare: t.hull / Math.max(1, cls?.hullPoints ?? 1),
      sailShare: sailShare(t),
      crewShare: crewShare(t),
      flag: seen === 'struck' ? 'white: she struck' : seen,
      flagSure: friend || seen === 'struck' || seen === 'pirates' || seen === 'renegade' || distanceM <= RENEGADE.hoistM,
      ...(seen && t.name !== undefined ? { name: t.name } : {}),
      ...(!friend && characterOf(this.sim.world, t) ? { character: this.captainsRead.has(t.id) ? characterOf(this.sim.world, t)! : null } : {}),
      wounds: woundList(t),
      sunk: t.sunk,
      repairing: t.repairing,
      friend,
      ...(this.sim.world.career && !friend && seen ? { stance: neutralTo(this.sim.world, me, t) ? ('peace' as const) : ('enemy' as const) } : {}),
    };
  }

  /** ST-1: you lie at the bow or the stern of the ship on your card and a side bears on her: say so, always at the same place. */
  private drawRakeSign(me: ShipState, target: ShipState | null): void {
    const end = target && !this.anyCardOpen() && !this.chart.isOpen() && !this.targetWindow.isOpen() && !this.boardScreen.isOpen() && !this.villageScreen.isOpen() ? rakeNow(me, target) : null;
    this.rakeSign.begin();
    if (end) {
      const words = rakeWords(end);
      const w = words.length * 8 + 14;
      const y = Math.round(this.aimNote.y + (this.touch ? -19 : 14)); // (touch: above the word, so that it does not lie on your ship)
      this.rakeSign.plate({ x: Math.round(this.scale.width / 2 - w / 2), y, w, h: 15 }, 0x10161c, 0xffd24a, 0.85);
      this.rakeSign.text('main', words, Math.round(this.scale.width / 2), y + 4, RAKE_COLOUR);
    }
    this.rakeSign.end();
  }

  /** JOB-1: the window behind the target card follows its ship; it closes when she is no longer on the card. */
  private stepTargetWindow(t: { id: number; facts: TargetFacts } | null): void {
    if (this.targetWindowId === null) return;
    const card = this.hud.targetRect();
    if (!t || !card || t.id !== this.targetWindowId || this.arena || this.chart.isOpen() || this.ended || this.paused || this.endCardsShown() || this.boardScreen.isOpen() || this.villageScreen.isOpen()) return this.closeTargetWindow();
    this.targetWindow.show(this.scale.width, this.scale.height, card, this.touch !== null, { title: classWords(t.facts), rows: targetRows(t.facts), ask: targetAsk(t.facts, this.chase?.id === t.id) });
  }

  private closeTargetWindow(): void {
    this.targetWindowId = null;
    this.targetWindow.hide();
  }

  /** JOB-1: Y / N in the target window: chase her, or stop the chase you are on. */
  private answerTarget(yes: boolean): void {
    const id = this.targetWindowId;
    const chasing = id !== null && this.chase?.id === id;
    this.closeTargetWindow();
    this.uiLockUntil = this.time.now + 300;
    if (!yes || id === null) return;
    if (!chasing) return this.startChase(id);
    this.chase = null;
    this.sim.queueCommand({ type: 'clearRoute', shipId: this.myId });
    this.say('CHASE STOPPED', false, 1500);
  }

  /** Put the target `distance` metres to windward of you, heading for you. */
  private placeTargetUpwind(distance: number): void {
    const me = this.ship(this.myId);
    if (!me) return;
    const from = this.sim.world.wind.fromRad;
    const x = me.x + Math.cos(from) * distance;
    const y = me.y + Math.sin(from) * distance;
    this.sim.queueCommand({ type: 'placeShip', shipId: TARGET_ID, x, y, headingRad: from + Math.PI, shipClass: this.panel.values.targetClass });
    this.targetCircle = null;
  }

  /**
   * Start a duel: a fresh world, the same settings from the panel.
   *   - You start where the last duel ended (easier to find your way on the chart); the very
   *     first time, at the start place of the sea.
   *   - In "bot" mode each bot appears at a random place in open water, spawnMinM-spawnMaxM from you (data/world.json).
   * A new seed each time, so every duel is different. (The time of day is only used here,
   * on the screen side, to pick the seed; inside the simulation everything follows from it.)
   */
  /**
   * M4g-2 (your wish 8 Dec): SAIL AGAIN after a battle (won, lost or ended) goes back to the title screen: you choose your
   * side again and start a clean profile (a new chart, no old offences, nothing kept). The page is loaded anew (the session
   * save is empty while the end banner is up, so the title screen comes first). The arena restarts as before.
   */
  private sailAgain(): void {
    if (this.arena) return this.restart();
    if (this.sim.world.career && !this.ended) return this.newShip();
    clearSession();
    this.storeBattleLog();
    const url = new URL(window.location.href);
    url.searchParams.delete('nosplash');
    window.location.replace(url.toString());
  }

  /** CR-0: the career goes on after a lost ship: a new sloop in the nearest port, half the gold, nobody knows her. */
  private newShip(): void {
    const me = this.ship(this.myId);
    if (!me?.sunk) return;
    const port = newLifePort(me) ?? me;
    const sloop = SHIP_CLASSES['sloop'];
    const blocked = (x: number, y: number): boolean => !!sloop && touchesLand({ ...me, x, y, headingRad: 0 }, sloop, ISLANDS);
    this.sim.queueCommand({ type: 'newLife', shipId: this.myId, headingRad: seaHeading(port.x, port.y, blocked) });
    this.banner.hide();
    this.sim.update(STEP_SECONDS);
    this.sunkBy = 0;
    this.capturedBy = 0;
    this.cameraCentre = null;
    this.elevationDeg = this.ship(this.myId)?.elevationDeg ?? 5;
    this.wake.clear();
    this.rebuildShipImages();
    const at = PORTS.find((p) => Math.hypot(p.x - port.x, p.y - port.y) < 5)?.name ?? 'PORT';
    const m = { title: 'A NEW SHIP', line: `A SLOOP AT ${at.toUpperCase()}, ${Math.floor(this.ship(this.myId)?.gold ?? 0)} GOLD LEFT. NOBODY KNOWS HER`, good: true };
    this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...m });
    this.boardToast = { toast: m, until: this.time.now + toastMs(9000) };
    this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `CAREER: ${m.line}`);
    this.saveNow();
  }

  /** LIFE-1: the goal number `n` of this battle (another kind than the one before), for a captain at this place. */
  private drawGoal(n: number, at: { x: number; y: number }): GoalState | null {
    const world = this.sim.world;
    const was = this.goal?.goal;
    let made: GoalState | null = null;
    for (let k = 0; k < 8; k++) {
      made = chooseGoal(this.battleSeed + n * 7 + k * 5, world.ships, this.myId, this.side, PORTS, world.villages?.length ?? 0, true, at);
      const g = made?.goal;
      if (!g) break;
      if (g.kind === 'reachPort' && safePortIndex(at.x, at.y, PORTS) === g.port) continue; // you lie there already
      if (n > 0 && was && g.kind === was.kind) continue;
      break;
    }
    if (made?.goal.kind === 'survive') made.fromS = worldSeconds(world);
    if (made?.goal.kind === 'findTreasure') this.sim.queueCommand({ type: 'grantMap', shipId: this.myId }); // LS-4: the goal comes with a map
    return made;
  }

  /** The name of a ship as the captain knows it. */
  private goalNameOf(id: number): string {
    const sh = this.ship(id);
    return sh ? huntName(sh) : `SHIP ${id}`; // JOB-1: the goal says whom you seek from the start
  }

  /** LIFE-1 (your test 22 Dec: 64 minutes without a goal): a done or lost goal is followed by the next one. */
  private nextGoal(): void {
    const me = this.ship(this.myId);
    if (!me) return;
    this.goalNumber += 1;
    const next = this.drawGoal(this.goalNumber, me);
    this.goalEndS = -1;
    if (!next) return;
    this.goal = next;
    this.goalLogged = false;
    const now = worldSeconds(this.sim.world);
    this.goalFlashUntil = now + 8;
    this.messageLog.add({ atSeconds: now, title: 'A NEW GOAL', line: goalLine(next, (id) => this.goalNameOf(id)).replace(/^GOAL: /, ''), good: true });
    this.battleLog.add(now, goalLine(next, (id) => who(this.sim.world, id)) + ` (goal ${this.goalNumber + 1})`);
  }

  private restart(): void {
    if (this.lanClient) return; // a LAN game has one battle: the host's
    if (this.arena) {
      this.startArena();
      return;
    }
    const v = this.panel.values;
    const last = this.started ? this.ship(this.myId) : undefined;
    const botMode = v.targetBehaviour === 'bot';
    const seed = (Date.now() & 0x7fffffff) || 1;
    this.pendingToast = null;
    this.messageLog.clear();
    this.rosterMemory = newRosterMemory();
    this.captainsRead.clear();
    this.goalFlashUntil = -1;
    this.bosun = newBosunMemory();
    this.storeBattleLog(); // the battle that just ended stays downloadable (L) until the next one ends
    this.m4 = newM4Tally(); // M4-3: the statistics of surrenders, boardings and prizes start again
    this.sim = new Simulation(createWorld(seed, botMode ? enemiesFor(seed, v.enemyCount) : 1));
    if (v.daylight) startDaylight(this.sim.world, seed); // LS-2: night and day
    if (v.weather) startWeather(this.sim.world, seed, v.christmas && isChristmasNow()); // LS-3: rain, squalls, snow in season
    this.navyNation = navyNationFor(seed);
    const career = this.startCareerNow; // CR-0
    this.startCareerNow = false;
    if (career) this.side = 'free';
    if (botMode) applySide(this.sim.world.ships, [this.myId], this.side, this.navyNation, seed); // M4c-1 (D97): your flag by side (LIFE-1: the bots' flags and sides come with launchFleet below)
    this.sim.world.captainSide = this.side; // VIL-1: who holds villages for whom
    this.goal = null; // LIFE-1: drawn below, when the fleet is at sea
    this.goalLogged = false;
    this.goalNumber = 0;
    this.goalEndS = -1;
    if (v.fog) this.sim.world.fog = makeFog(seed); // M4b step 5a
    this.sim.tuning.speedScale = speedScaleFor(v.speedScale, false, viewJson.soloSpeedScale);
    this.sim.tuning.windDrift = v.windDrift;
    this.sim.queueCommand({ type: 'setWind', fromRad: bearingDegToHeadingRad(v.windFromBearingDeg), strength: v.windStrength });
    if (this.netTest) this.sim.queueCommand({ type: 'setNet', on: true }); // MP-2: Solo with the LAN rules (test)
    this.respawnTick = -1;
    this.sim.queueCommand({ type: 'addCaptain', shipId: this.myId, name: 'YOU', manualBoarding: true }); // M4-4 / MP-1: your captures open your plunder window; M4e-3 / M4e-4: your side of a boarding is planned on the boarding screen
    this.lastPlunder = null;
    this.choiceNote = null;
    this.capturedBy = 0;
    const world = this.sim.world;
    const me = world.ships[0];
    const sloop = SHIP_CLASSES['sloop'];
    if (me && sloop) {
      // Where the last duel ended, if that is open water (a ship that sank on the shore starts at the old place).
      let here: { x: number; y: number } = last ?? me;
      if (!last && botMode) {
        // LS-5c: a new Solo game starts in the south-east (the friendly port nearest to the corner), a run before the trade wind.
        // CR-0: a career begins off one of the three ports nearest to the middle of the map
        const middle = [...PORTS].filter((p) => !p.haven).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)).slice(0, 3);
        const spot = career ? middle[seed % Math.max(1, middle.length)]! : soloStartSpot(this.side, this.navyNation, viewJson.soloStartM, PORTS);
        const blocked = (x: number, y: number): boolean => touchesLand({ ...me, x, y, headingRad: 0 }, sloop, ISLANDS);
        const free = blocked(spot.x, spot.y) ? openWaterSpot(world, ISLANDS, spot, 0, 400, sloop, []) : spot;
        const at = free ?? spot;
        this.sim.queueCommand({ type: 'placeShip', shipId: this.myId, x: at.x, y: at.y, headingRad: seaHeading(at.x, at.y, blocked), shipClass: 'sloop' });
        here = at;
      } else if (last?.sunk && botMode) {
        // M4c-8 (your test 8 Dec): a lost ship means a new life under your side: the new ship appears in the centre of the nearest
        // port of your side (a renegade: in the open sea, out of any port's guns), not at the wreck, where the shore guns were.
        const spot = respawnSpot(this.side, this.navyNation, last, PORTS);
        const blocked = (x: number, y: number): boolean => touchesLand({ ...me, x, y, headingRad: 0 }, sloop, ISLANDS);
        const heading = seaHeading(spot.x, spot.y, blocked);
        const free = blocked(spot.x, spot.y) ? openWaterSpot(world, ISLANDS, spot, 0, 400, sloop, []) : spot;
        const at = free ?? spot;
        this.sim.queueCommand({ type: 'placeShip', shipId: this.myId, x: at.x, y: at.y, headingRad: heading, shipClass: 'sloop' });
        here = at;
      } else if (last && !touchesLand({ ...me, x: last.x, y: last.y, headingRad: last.headingRad }, sloop, ISLANDS)) {
        this.sim.queueCommand({ type: 'placeShip', shipId: this.myId, x: last.x, y: last.y, headingRad: last.headingRad, shipClass: 'sloop' });
      }
      if (botMode) {
        // LIFE-1: the bots: classes, flags, names, places over the whole map, every nation a side of its own
        launchFleet(world, { seed, side: this.side, navy: this.navyNation, at: here, weights: ENEMY_CLASS_WEIGHTS, ...(v.botClasses !== 'mix' ? { oneClass: v.botClasses } : {}) });
        this.goal = career ? null : this.drawGoal(0, here); // CR-0: a career has jobs, not a goal of the battle
      } else {
        const target = world.ships[1];
        if (target) target.shipClass = SHIP_CLASSES[v.targetClass] ? v.targetClass : target.shipClass;
      }
    }
    this.sim.update(0.05); // one step: the wind and the places take effect
    if (career && me) startCareer(this.sim.world, me);
    this.started = true;
    this.rebuildShipImages();
    this.wake.clear();
    this.elevationDeg = this.ship(this.myId)?.elevationDeg ?? 5;
    this.lastRudder = 0;
    this.ballsFired = 0;
    this.hullHits = 0;
    this.enemyBalls = 0;
    this.enemyHullHits = 0;
    this.myDuelHullHits = 0;
    this.sunkBy = 0;
    this.targetCircle = null;
    this.cameraCentre = null;
    this.banner.hide();
    this.ended = false;
    this.setPaused(false);
    this.hitFlash = [];
    this.chartState.sightings = []; // a new duel: the islands you know stay on the chart, the old ship marks go
    if (v.hidePirates && botMode) this.hidePirates(true); // TEST switch stays on for the next battle
    this.battleSeed = seed;
    this.startBattleLog(seed);
    if (botMode) {
      const sl = sideLine(this.side, this.navyNation); // M4c-1: the first message says which side you sail for
      this.messageLog.add({ atSeconds: 0, title: sl.title, line: sl.line, good: true });
      this.battleLog.add(0, `${sl.title}. ${sl.line}`);
      if (career) this.boardToast = { toast: { title: 'YOUR CAREER BEGINS', line: 'OPEN THE PORT (THE ROUND i) AND TAKE A JOB FROM ITS BOARD. NOBODY IS YOUR ENEMY YET', good: true }, until: this.time.now + toastMs(12000) };
    }
  }

  // --- M4f-2: the session save -----------------------------------------------------------------------------------------

  private saveClock = 0; // real seconds since the last save

  /** The page goes to the background (lock screen, another app, a turned phone, a closed tab): keep the battle, and stop it. */
  private hiddenAtMs = 0; // MOB-4: when the page was hidden the last time, and when it came back (Date.now)
  private shownAtMs = 0; // (a line that died in the sleep is noticed a moment after it: the absence is counted from the sleep)
  private leaving = false;
  private pauseOverFight = false; // AU2-1a: the pause window lies over a fight's window
  private unkeptCareer = ''; // AU2-1a: the career that found no room in the browser
  private noRoomToldAt = -Infinity;
  private careerFiledTick = -Infinity;
  private pauseNote: readonly string[] = []; // AU2-1a: words over the statistics of the pause

  /** The page is left by hand (another address, a reload): that is no sleep, so no mark to come straight back. */
  private readonly onLeaving = (): void => {
    this.leaving = true;
    this.onHidden();
    clearAway(lastingStorage());
  };

  /** MOB-4: the page is on the screen again. Solo stands in the pause; a LAN page asks the host for a sign of life. */
  private readonly onShown = (): void => {
    this.leaving = false;
    clearAway(lastingStorage());
    this.shownAtMs = Date.now();
    this.liftFingers();
    this.lanClient?.wake();
    if (this.started && this.hiddenAtMs > 0) this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `SLEEP: the page was hidden for ${((Date.now() - this.hiddenAtMs) / 1000).toFixed(1)} s`);
  };

  /** MOB-4: a phone that locks may swallow the lifting of a finger: no button may stay pressed. */
  private liftFingers(): void {
    this.stick?.release();
    for (const p of this.input.manager.pointers) {
      if (!p.wasTouch) continue;
      p.buttons = 0;
      p.isDown = false;
      p.active = false;
    }
  }

  private readonly onHidden = (): void => {
    this.settings.keep(this.panel.values); // SET-1: a phone may never wake this page again
    this.hiddenAtMs = Date.now();
    this.liftFingers();
    if (this.touch && this.lanClient?.status === 'joined' && this.lanReady) {
      this.lanClient.sleep(); // MOB-4 (not on a computer: there another tab is often opened during the game)
      if (!this.leaving) markAway(lastingStorage(), this.lanHost, Date.now());
    }
    if (!this.started || this.arena || this.lanClient) return; // a LAN game cannot be kept or stopped: the sea goes on
    if (!this.paused && !this.ended && !this.banner.isShown() && !this.boardScreen.isOpen()) this.setPaused(true); // (it saves)
    else this.saveNow();
  };

  /** SET-1: a village just taken gets the guard and the arms you like (HOME screen; AUTO needs no order). */
  private postAsUsual(villageId: number): void {
    const p = this.settings.posting;
    if (p.watch !== 'auto') this.sim.queueCommand({ type: 'villageWatch', shipId: this.myId, villageId, watch: p.watch });
    if (p.arms !== 'auto') this.sim.queueCommand({ type: 'villageArms', shipId: this.myId, villageId, arms: p.arms });
    this.decisionPending = true;
  }

  /** Keep the battle in the session storage; forget it when the battle is over. */
  private saveNow(): boolean {
    this.saveClock = 0;
    if (!this.started || this.arena || this.lanClient) return true;
    const career = this.sim.world.career !== undefined;
    if (!career && (this.ended || this.banner.isShown())) {
      clearSession();
      clearSession(lastBattleStore());
      return true;
    }
    const c = { ballsFired: this.ballsFired, hullHits: this.hullHits, enemyBalls: this.enemyBalls, enemyHullHits: this.enemyHullHits, myDuelHullHits: this.myDuelHullHits, sunkBy: this.sunkBy, capturedBy: this.capturedBy };
    const text = battleText({
      savedAt: Date.now(),
      world: this.sim.world,
      scene: { seed: this.battleSeed, side: this.side, navyNation: this.navyNation, goal: this.goal, battleStartedAt: this.battleStartedAt, charted: [...this.chartState.known], log: this.battleLog.exportLines(), fights: this.battleLog.exportFights(), counts: c },
    }); // AU2-1a: one text for both places
    keepText(text, browserStorage());
    const kept = keepLasting(text, career ? careerStore : lastBattleStore); // CR-0: a career has a place of its own; VB-1f: this one outlives the browser (iPad asleep)
    if (career && !kept) this.careerHasNoRoom(text);
    return kept;
  }

  /** AU2-1a: the browser has no room for the career: say it, now and every few minutes. */
  private careerHasNoRoom(text: string): void {
    this.unkeptCareer = text;
    if (this.time.now < this.noRoomToldAt + NO_ROOM_EVERY_MS) return;
    this.noRoomToldAt = this.time.now;
    this.tellCaptain(CAREER_NOT_SAVED);
  }

  private tellCaptain(m: ShipToast): void {
    this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), ...m });
    this.boardToast = { toast: m, until: this.time.now + toastMs(12000) };
    this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `${m.title}: ${m.line}`);
  }

  /** A text as a file for the player. */
  private giveFile(text: string, name: string, type: string): void {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  /** Go on with a kept battle: the same world, paused, so you can look round before the sea moves again. */
  private restoreSession(snap: SessionSnapshot): void {
    const v = this.panel.values;
    this.sim = new Simulation(snap.world);
    this.sim.queueCommand({ type: 'addCaptain', shipId: this.myId, name: 'YOU', manualBoarding: true }); // MP-1: make sure you are a captain (old saves are migrated on load)
    this.sim.tuning.speedScale = speedScaleFor(v.speedScale, false, viewJson.soloSpeedScale);
    this.sim.tuning.windDrift = v.windDrift;
    this.side = (snap.scene.side as PlayerSide | undefined) ?? 'renegade'; // M4c-1 (saves of M4f have none)
    this.navyNation = (snap.scene.navyNation as SimNation | undefined) ?? 'england';
    this.goal = snap.scene.goal as GoalState | null;
    this.goalLogged = this.goal !== null && this.goal.status !== 'open';
    this.goalEndS = this.goalLogged ? worldSeconds(this.sim.world) : -1;
    this.goalNumber = 0;
    this.battleSeed = snap.scene.seed;
    this.battleStartedAt = snap.scene.battleStartedAt;
    this.battleLog = new ArenaLog();
    this.battleLog.importLines(snap.scene.log, snap.scene.fights);
    const gone = Math.max(0, Math.round((Date.now() - snap.savedAt) / 1000));
    this.battleLog.add(snap.world.tick * STEP_SECONDS, `SESSION RESTORED: the page was loaded again after ${gone} s away; the battle goes on from here (the summary counts start again)`);
    const c = snap.scene.counts;
    this.ballsFired = c.ballsFired;
    this.hullHits = c.hullHits;
    this.enemyBalls = c.enemyBalls;
    this.enemyHullHits = c.enemyHullHits;
    this.myDuelHullHits = c.myDuelHullHits;
    this.sunkBy = c.sunkBy;
    this.capturedBy = c.capturedBy;
    this.m4 = newM4Tally();
    this.messageLog.clear();
    this.rosterMemory = newRosterMemory();
    this.captainsRead.clear();
    this.bosun = newBosunMemory();
    this.goalFlashUntil = -1;
    this.pendingToast = null;
    this.lastPlunder = null;
    this.choiceNote = null;
    this.started = true;
    this.ended = false;
    this.banner.hide();
    this.rebuildShipImages();
    this.wake.clear();
    this.elevationDeg = this.ship(this.myId)?.elevationDeg ?? 5;
    this.lastRudder = 0;
    this.sim.queueCommand({ type: 'setRudder', shipId: this.myId, value: 0, auto: true }); // AUD-1a: no key is held now: the rudder amidships (auto: a route goes on)
    this.targetCircle = null;
    this.cameraCentre = null;
    this.hitFlash = [];
    this.chartState.sightings = [];
    putBack(this.chartState, ISLANDS, snap.scene.charted);
    this.setPaused(true);
  }

  /** M4c-7 (your iPhone test): the end banner, the choice after a victory and the prize window cover the minimap (it hides and does not take taps). */
  private endCardsShown(): boolean {
    return this.banner.isShown() || this.ended || this.choiceNote !== null || prizeWindowOf(this.sim.world, this.myId) !== undefined;
  }

  /** ESC or the touch "II" button (M3 step 7c): close the chart or the results first, else pause / resume. */
  private onPauseKey(): void {
    if (this.touchMenu?.isOpen()) this.touchMenu.close(); // MOB-1
    else if (this.anyCardOpen()) for (const c of [this.legendCard, this.legendStory, this.jobCard, this.mysticCard]) c.dismiss(); // HC-5: ESC melts a card away
    else if (this.boardToast && this.boardToast.until > this.time.now) this.closeToast(); // HC-5: ... and a game message
    else if (this.captainWindow.isOpen()) this.captainWindow.back(); // CR-2
    else if (this.governor.isOpen()) this.governor.back(); // CR-3a
    else if (this.shipyard.isOpen()) this.shipyard.back(); // SH-1
    else if (this.tavern.isOpen()) this.tavern.back(); // TAV-1
    else if (this.portCard.isOpen()) this.portCard.close();
    else if (this.shipConsole.isShown()) this.toggleConsole();
    else if (this.messages.windowOpen()) this.messages.closeWindow();
    else if (this.roster.isExpanded()) this.roster.collapse();
    else if (this.targetWindow.isOpen()) this.closeTargetWindow();
    else if (this.ordersWindow.isOpen()) this.ordersWindow.close();
    else if (this.chart.isOpen()) this.chart.setOpen(false);
    else if (this.arenaResults.isShown()) this.arenaResults.hide();
    else if (this.controls?.isOpen()) this.controls.hide(); // MOB-3
    else if (this.paused) this.setPaused(false);
    else if (!this.banner.isShown() && !this.ended) this.setPaused(true);
  }

  /** MOB-1: every frame on a touch screen: a fight or a quiet sea, and what stands on the screen for it. */
  private stepScreen(me: ShipState): void {
    if (!this.touch) return;
    const world = this.sim.world;
    if (this.arena) return this.touch.setLook({ guns: true, tools: true, corner: false, stick: false, padAlpha: 1 });
    const nowS = worldSeconds(world);
    let foeM = Infinity;
    const foes: { id: number; m: number }[] = [];
    for (const sh of world.ships) {
      if (sh.id === me.id || sh.sunk || sh.abandoned || sh.team === me.team || !(this.knownIds.get(sh.id) ?? false) || neutralTo(world, me, sh)) continue;
      if (sh.nation === 'netherlands' && world.bots.find((x) => x.shipId === sh.id)?.enemyId !== me.id) continue; // the Dutch are at war with nobody
      const m = Math.hypot(sh.x - me.x, sh.y - me.y);
      foes.push({ id: sh.id, m });
      foeM = Math.min(foeM, m);
    }
    const chosen = this.picked?.kind === 'ship' ? this.ship(this.picked.id) : undefined;
    if (chosen && !foes.some((f) => f.id === chosen.id)) {
      const m = Math.hypot(chosen.x - me.x, chosen.y - me.y);
      foes.push({ id: chosen.id, m }); // MOB-3: a neutral ship you chose yourself
      foeM = Math.min(foeM, m);
    }
    const params = SHIP_CLASSES[me.shipClass];
    const beasts = beastParts(world); // HYD-1
    for (const b of beasts) foeM = Math.min(foeM, Math.hypot(b.x - me.x, b.y - me.y));
    if (inSafeWater(me.x, me.y)) foeM = Infinity; // nobody fights in the safe water of a port
    const danger = nowS < this.dangerUntil || me.offender !== undefined || (this.aimTouch !== null && this.time.now < this.aimTouch.until) || (!!params && !me.sunk && gunsLoading(me, params));
    const was = this.screenMode.mode;
    const mode = stepScreenMode(this.screenMode, { foeM, danger }, nowS, viewJson.screenMode);
    if (mode !== was) {
      this.fightZoom = null;
      this.noteTouch(mode === 'fight' ? `the screen of a fight (${foeM < Infinity ? `an enemy at ${Math.round(foeM)} m` : 'danger'})` : 'the screen of a quiet sea');
    }
    const aimed = this.picked?.kind === 'ship' ? this.picked.id : this.aimTouch !== null && this.time.now < this.aimTouch.until ? this.aimTouch.targetId : null;
    this.framed = mode === 'fight' ? framedFoe(foes.filter((f) => f.m <= viewJson.screenMode.leaveM), this.framed, aimed, viewJson.fightCamera.switchShare) : null;
    if (this.screenTaken() || this.paused) this.mapBigUntil = 0;
    this.look = screenLook(mode, isCompact(this.scale.height), this.actionNow !== null);
    this.touch.setLook({ guns: this.look.guns, tools: this.look.tools, corner: true, stick: this.helpOn(), padAlpha: this.look.padAlpha });
    this.strips?.setVisible(this.look.guns && !this.helpOn());
    this.stepTarget(me, foes, beasts);
    const career = world.career;
    const mapBig = this.mapBigUntil > this.time.now;
    this.minimap.setForm(mapBig ? 'big' : this.look.map);
    this.touchMenu?.update(!mapBig && this.started && !this.ended && !this.paused && !this.screenTaken(), {
      career: career !== undefined,
      lan: this.lanOn(),
      unread: this.messages.unreadCount(this.messageLog),
      goalNews: nowS < this.goalFlashUntil,
      points: career ? freePoints(career) : 0,
      lamps: !!world.daylight,
      lampsLit: lanternsLit(me),
      soundOn: this.panel.values.sound,
      text: TEXT_SIZE_LABELS[letters()],
    });
  }

  /** MOB-1: a window or a full screen has the place: no menu button, no round button, no short message. */
  private screenTaken(): boolean {
    return this.chart.isOpen() || this.ordersWindow.isOpen() || this.boardScreen.isOpen() || this.villageScreen.isOpen() || this.portCard.isOpen() || this.houseOpen() || this.messages.windowOpen() || this.roster.isExpanded() || this.shipConsole.isShown() || this.endCardsShown();
  }

  /** MOB-1: the round button and the short message of a touch screen. Returns true when the message shows whole (a computer: always). */
  private stepShortLine(toast: ShipToast | null, hint: BoardHint | null): boolean {
    if (!this.touch || !this.shortLine || !this.actionBtn) return true;
    const me = this.ship(this.myId);
    const taken = !this.started || this.paused || this.ended || this.screenTaken() || !!this.touchMenu?.isOpen() || !me || me.sunk;
    const fight = this.look.guns;
    this.actionNow = taken ? null : (actionWord(hint) ?? (!fight && hint === null && safePortIndex(me.x, me.y) >= 0 ? PORT_ACTION : null));
    const { width, height } = this.scale;
    this.actionBtn.update(this.actionNow, actionButton(width, height, fight));
    if (toast !== null && toast === this.toastFading?.toast) return this.shortLine.isOpened(toast) || shownWhole(toast);
    const wasOpen = toast !== null && this.shortLine.isOpened(toast);
    const ship = this.hud.shipRect();
    this.shortLine.update(toast, messageStrip(width, height, ship.x + ship.w), this.time.now / 1000, taken || (toast !== null && (shownWhole(toast) || (fight && !shownInFight(toast)))));
    if (toast === null) return false;
    if (wasOpen && this.boardToast && !this.toastRead) this.boardToast.until = this.time.now + toastMs(6000); // time to read the whole message
    this.toastRead = wasOpen;
    return wasOpen || shownWhole(toast);
  }

  private toastRead = false;

  // ---- MOB-5: the signs of the captains of one side in a LAN game (net/signs.ts, scenes/SignButton.ts).
  private signButton: SignButton | null = null;
  private signTarget: number | null = null;
  private signsNow: { s: SeenSign; untilMs: number }[] = [];

  private hasMates(): boolean {
    return this.lanClient !== null && !this.arena && matesOf(this.sim.world, this.myId).length > 0;
  }

  private seeSign(s: SeenSign): void {
    const words = SIGN_WORDS[s.sign];
    const mine = s.from === this.myId;
    this.signsNow = this.signsNow.filter((o) => o.s.from !== s.from);
    if (!mine || s.sign === 'hit') this.signsNow.push({ s, untilMs: this.time.now + LINE.signShowSeconds * 1000 });
    this.say(mine ? `SENT: ${words}` : `${s.name}: ${words}!`, s.sign !== 'help' || mine, 4000);
    if (mine) return;
    this.sounds.playUi('bell', 0.6);
    this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), title: s.name, line: `${words}!`, good: s.sign !== 'help' });
  }

  /** A gold pin on the ship a sign points at (an arrow at the edge when she is off the screen), on the chart too, for some seconds. */
  private signPins(): TaskPin[] {
    this.signsNow = this.signsNow.filter((o) => o.untilMs > this.time.now);
    return this.signsNow.flatMap(({ s }) => {
      const ship = this.ship(signShip(s));
      return ship && !ship.sunk ? [{ no: 0, mark: '!', x: ship.x, y: ship.y, note: s.sign === 'hit' ? SIGN_WORDS.hit : `${s.name}: ${SIGN_WORDS[s.sign]}` }] : [];
    });
  }

  /** MOB-1: what the edge arrows and pins keep clear of on a touch screen now. */
  private touchRects(w: number, h: number): Rect[] {
    if (this.arena) return Object.values(touchButtonRects(w, h));
    const b = touchButtonRects(w, h);
    const { move, fire } = crossRects(w, h);
    const tools = cornerTools(w, h);
    return [move, menuButton(w, h), ...(this.hasMates() ? [signRects(w, h, true).button] : []), ...(this.look.guns ? (this.helpOn() ? Object.values(stickRects(w, h)) : [fire, b.gunsUp, b.gunsDown]) : []), ...(this.look.tools ? [tools.clock, tools.spyglass] : []), ...(this.actionNow ? [actionButton(w, h, this.look.guns)] : [])];
  }

  /** MOB-3: does this point lie on the pad or the guns? */
  private onControls(x: number, y: number): boolean {
    const { move, fire } = crossRects(this.scale.width, this.scale.height);
    return [move, ...(this.look.guns ? [fire] : [])].some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  }

  // ---- MOB-3 (your idea 26 Dec): the fire joystick. The rules: view/fireStick.ts; the picture: scenes/FireStick.ts.
  private stick: FireStick | null = null;
  private controls: ControlsWindow | null = null;
  /** What the guns are on: a ship, a place (a gun on the shore, a beast), or free: a point off your ship that only the joystick sets. */
  private stickAim: { kind: 'ship'; id: number } | { kind: 'place'; x: number; y: number } | { kind: 'free' } = { kind: 'free' };
  /** ... and what your finger chose: it stays until it is gone. `until`: a neutral ship is let go when you leave her alone. */
  private picked: ({ kind: 'ship'; id: number; until: number } | { kind: 'place'; x: number; y: number }) | null = null;
  private shift = { x: 0, y: 0 }; // metres off the target; it stays after a volley, until the target changes
  private shiftFrom = { x: 0, y: 0 };
  private stickPlan: AimPlan | null = null;
  private stickFoes: { id: number; m: number }[] = [];
  private bosunShotAt = -Infinity;
  private portAskedAt = -Infinity;
  private stickTold = false;

  /** The game aims (help FULL or AIM): the joystick is there. */
  private helpOn(): boolean {
    return this.touch !== null && !this.arena && touchSetup().help !== 'manual';
  }

  private stickShip(): number | null {
    return this.stickAim.kind === 'ship' ? this.stickAim.id : null;
  }

  /** Solo: the sea runs slower while a finger lies on the joystick (your wish 26 Dec). */
  private stickSlow(): number {
    return this.stick?.held && !this.arena && !this.lanOn() ? viewJson.fireStick.slowTime : 1;
  }

  /** The middle of the target, without the shift; null: nothing. */
  private stickMiddle(me: ShipState): { x: number; y: number } | null {
    const a = this.stickAim;
    if (a.kind === 'free') return { x: me.x, y: me.y };
    if (a.kind === 'place') return { x: a.x, y: a.y };
    const t = this.ship(a.id);
    return t && !t.sunk ? { x: t.x, y: t.y } : null;
  }

  /** Where the guns are laid now; null: no aim. */
  private stickPoint(me: ShipState): { x: number; y: number } | null {
    if (!this.look.guns) return null;
    if (this.stickAim.kind === 'free' && Math.hypot(this.shift.x, this.shift.y) < 15) return null; // no target and no shift
    const c = this.stickMiddle(me);
    return c ? { x: c.x + this.shift.x, y: c.y + this.shift.y } : null;
  }

  /** The longest shift: about a target, or the whole range of the guns with no target. */
  private stickReach(): number {
    return this.stickAim.kind === 'free' ? maxRangeM(GUNS) : viewJson.fireStick.shiftM;
  }

  private setStickAim(a: typeof this.stickAim): void {
    const o = this.stickAim;
    const same = o.kind === a.kind && (a.kind !== 'ship' || (o.kind === 'ship' && o.id === a.id)) && (a.kind !== 'place' || (o.kind === 'place' && Math.hypot(o.x - a.x, o.y - a.y) < 60)); // (a beast moves)
    this.stickAim = a;
    if (!same) this.shift = { x: 0, y: 0 };
  }

  /** Each frame: the target. Your choice while it is there; else the enemy the camera frames; else a beast close by; else none. A finger on the joystick holds it. */
  private stepTarget(me: ShipState, foes: readonly { id: number; m: number }[], beasts: readonly ({ x: number; y: number } | undefined)[]): void {
    if (!this.helpOn()) return;
    const fair = foes.filter((f) => f.m <= viewJson.fireStick.pickM && !this.ship(f.id)?.struck);
    this.stickFoes = fair;
    const p = this.picked;
    if (p?.kind === 'ship') {
      const t = this.ship(p.id);
      const m = t ? Math.hypot(t.x - me.x, t.y - me.y) : Infinity;
      if (!t || t.sunk || t.abandoned || t.team === me.team || !(this.knownIds.get(p.id) ?? false) || m > viewJson.fireStick.pickM || (this.time.now > p.until && !this.stick?.held && neutralTo(this.sim.world, me, t))) this.picked = null;
    } else if (p && Math.hypot(p.x - me.x, p.y - me.y) > viewJson.fireStick.pickM) this.picked = null;
    if (!this.look.guns) return;
    const near = beasts.flatMap((b) => (b ? [{ x: b.x, y: b.y }] : [])).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
    if (this.picked?.kind === 'ship') this.setStickAim({ kind: 'ship', id: this.picked.id });
    else if (this.picked) {
      const at = this.picked;
      const moved = near.find((b) => Math.hypot(b.x - at.x, b.y - at.y) < 40);
      if (moved) this.picked = { kind: 'place', ...moved };
      this.setStickAim({ kind: 'place', x: this.picked.x, y: this.picked.y });
    } else if (this.stick?.held && this.stickAim.kind === 'ship' && fair.some((f) => f.id === this.stickShip())) return; // the finger holds her
    else if (this.framed !== null && fair.some((f) => f.id === this.framed)) this.setStickAim({ kind: 'ship', id: this.framed });
    else if (near[0] && Math.hypot(near[0].x - me.x, near[0].y - me.y) <= 300) this.setStickAim({ kind: 'place', ...near[0] });
    else this.setStickAim({ kind: 'free' });
  }

  /** Each frame, after the aim is known: the picture of the joystick, and the bosun of the help FULL. */
  private stepStick(me: ShipState): void {
    if (!this.stick) return;
    const covered = !this.helpOn() || !this.look.guns || me.sunk || !this.started || this.paused || this.ended || this.screenTaken() || !!this.touchMenu?.isOpen() || this.banner.isShown();
    if (covered) return this.stick.update(null);
    const { width, height } = this.scale;
    const rects = stickRects(width, height);
    const plan = this.stickPlan;
    const state = stickState(plan !== null, plan?.reason ?? 'arc', this.aimK);
    const params = SHIP_CLASSES[me.shipClass];
    const guns = plan?.side && params ? gunsOn(params, plan.side) : 0;
    const loads = plan?.side ? Array.from({ length: guns }, (_, i) => me.gunReload?.[plan.side!]?.[i] ?? 0) : [];
    const left = loads.length > 0 ? Math.min(...loads) : 0;
    const total = plan?.side && params ? batteryReloadSeconds(this.sim.world, me, params) : 1;
    this.stick.update({
      rect: rects.stick,
      next: rects.next,
      nextOn: this.stickFoes.length > 1,
      state,
      word: stickWord(state, left),
      knob: knobAt(this.shift, this.stickReach(), rects.stick.w * 0.18, this.turn),
      ring: state === 'reload' ? 1 - left / Math.max(total, left) : state === 'hasty' || state === 'settled' ? this.aimK : 0,
    });
    if (!this.stickTold && plan) {
      this.stickTold = true;
      this.say('SLIDE: AIM.  TAP: FIRE', true, 4000);
    }
    if (touchSetup().help !== 'full' || !plan || state !== 'settled' || this.time.now - this.bosunShotAt < 700) return;
    if (bosunFires(state, plan.guns.length, guns, this.stick.held, this.bosunClear(me, plan))) {
      this.bosunShotAt = this.time.now;
      this.fireStick(false, true);
    }
  }

  /** FULL: the bosun holds his fire in port water, at a struck ship, through a hill and through a friend (as in the standing orders). */
  private bosunClear(me: ShipState, plan: AimPlan): boolean {
    const at = this.stickPoint(me);
    const id = this.stickShip();
    const foe = id === null ? undefined : this.ship(id);
    const first = plan.guns[0];
    if (!at || !first || this.stickAim.kind === 'free' || me.struck || foe?.struck || protectedByPort(me) || (foe && protectedByPort(foe))) return false;
    if (foe && neutralTo(this.sim.world, me, foe)) return false;
    return (!foe || shotClear(me, at, first.elevDeg, ISLANDS)) && !friendOnLine(this.sim.world, me, id ?? -1, at, FRIEND_FIRE);
  }

  private stickDrag(dx: number, dy: number): void {
    const { stick } = stickRects(this.scale.width, this.scale.height);
    this.shift = dragShift(this.shiftFrom, dx, dy, stick.w / 2, this.stickReach(), this.turn);
    if (this.picked?.kind === 'ship') this.picked.until = this.time.now + 12000;
    else if (this.stickAim.kind === 'ship') this.picked = { ...this.stickAim, until: this.time.now + 12000 }; // a shifted aim stays on her
  }

  private stickNext(): void {
    const id = nextTarget(this.stickFoes, this.stickShip());
    if (id === null) return;
    this.picked = { kind: 'ship', id, until: this.time.now + 12000 };
    this.setStickAim({ kind: 'ship', id });
  }

  /** A tap on the sea in a fight: it picks a target (a tap on the one you have puts the aim back on her middle); a double tap on her fires. The open sea: only with no target. */
  private stickTap(x: number, y: number, second: boolean): void {
    const me = this.ship(this.myId);
    if (!me || me.sunk || !this.started) return;
    const t = this.clickTarget(x, y);
    if (t && t.kind !== 'ally') {
      if (Math.hypot(t.x - me.x, t.y - me.y) > viewJson.fireStick.pickM) return void this.say('TOO FAR', false, 1200);
      if (second) return this.fireStick(true);
      if (t.kind === 'foe') this.picked = { kind: 'ship', id: t.id, until: this.time.now + 12000 };
      else this.picked = { kind: 'place', x: t.x, y: t.y };
      this.dangerUntil = Math.max(this.dangerUntil, worldSeconds(this.sim.world) + 6);
      this.shift = { x: 0, y: 0 };
      return;
    }
    if (t || second || this.stickAim.kind !== 'free') return; // a stray tap does not spoil the aim
    const at = this.toWorld(x, y, this.panel.values.pixelsPerMetre * this.shownZoom);
    this.shift = clampLength({ x: at.x - me.x, y: at.y - me.y }, this.stickReach());
  }

  /** Fire at the aim of the joystick. `volley`: all guns at one moment (a double tap on the target). */
  private fireStick(volley: boolean, bosun = false): void {
    const me = this.ship(this.myId);
    const at = me ? this.stickPoint(me) : null;
    if (!me || me.sunk || !this.started) return;
    const id = this.stickShip();
    const target = id === null ? undefined : this.ship(id);
    if (!at) return void this.say('NO TARGET: SLIDE TO AIM', false, 1500);
    const plan = planAimedFire(me, at.x, at.y, target);
    if (plan.reason !== 'ok') {
      if (plan.reason !== 'reload') this.markers2.addRefusal(at.x, at.y, 0.9);
      if (plan.reason !== 'reload') this.say(plan.reason === 'arc' ? 'TURN THE SHIP' : plan.reason === 'range' ? 'TOO FAR' : 'NO GUNNERS', false, 1200);
      return;
    }
    const portWater = (p: { x: number; y: number }): boolean => PORTS.some((port) => Math.hypot(port.x - p.x, port.y - p.y) <= DAMAGE.port.safeRange);
    if (!bosun && (portWater(me) || portWater(at)) && this.time.now - this.portAskedAt > 4000) {
      this.portAskedAt = this.time.now;
      return void this.say('PORT WATER! TAP AGAIN TO FIRE', false, 2500);
    }
    if (this.picked?.kind === 'ship') this.picked.until = this.time.now + 12000;
    this.sim.queueCommand({ type: 'fireAt', shipId: this.myId, x: at.x, y: at.y, ...(target ? { targetId: target.id } : {}), ...(volley ? { volley: true } : {}), settle: this.aimK });
    this.markers2.addGhost(at.x, at.y, Math.max(...plan.guns.map((g) => g.seconds)) + 0.8);
    this.noteTouch(`${bosun ? 'the bosun fires' : volley ? 'volley' : 'fire'} ${plan.side} at ${target ? `ship ${target.id}` : `(${Math.round(at.x)}, ${Math.round(at.y)})`}, ${Math.round(Math.hypot(at.x - me.x, at.y - me.y))} m, shift ${Math.round(Math.hypot(this.shift.x, this.shift.y))} m, settled ${Math.round(this.aimK * 100)}%`);
  }

  /** The CONTROLS window changed something: the buttons take their new places. */
  private setupChanged(): void {
    this.picked = null;
    this.aimTouch = null;
    this.shift = { x: 0, y: 0 };
    this.touch?.layout(this.scale.width, this.scale.height);
    this.noteTouch(`controls: ${Object.values(touchSetup()).join(', ')}`);
  }

  /** MOB-1: a press on the round button. */
  private pressAction(): void {
    if (this.actionNow !== PORT_ACTION) return this.boardPlayer();
    const me = this.ship(this.myId);
    if (me) this.openPortCard(safePortIndex(me.x, me.y));
  }

  /** MOB-1: a press in the menu of a touch screen. */
  private pickMenu(id: MenuId): void {
    if (id === 'goals') this.toggleGoals();
    else if (id === 'log') this.toggleMessages();
    else if (id === 'captain') this.openCaptain();
    else if (id === 'dice') this.openDice(); // FUN-1
    else if (id === 'ship') this.toggleConsole();
    else if (id === 'orders') {
      this.chart.setOpen(true);
      this.ordersWindow.show(this.scale.width, this.scale.height, true, this.orders);
    } else if (id === 'friends') this.callHelp();
    else if (id === 'lamp') this.toggleLanterns();
    else if (id === 'sound') this.panel.toggleSound();
    else if (id === 'text') this.toggleTextSize();
    else if (id === 'lan') this.lanTools?.show();
    else if (id === 'setup') this.setPaused(true);
    else if (id === 'end') this.endGame();
  }

  /** 13c (your wish 12 Dec): C or the CALL button: the friends you see within 1000 m come to your fight. */
  private callHelp(): void {
    const me = this.ship(this.myId);
    if (!this.started || this.arena || !me || me.sunk || this.paused || this.ended || this.boardScreen.isOpen() || this.villageScreen.isOpen()) return;
    this.sim.queueCommand({ type: 'callHelp', shipId: this.myId });
  }

  /** M4f-2: the ship console (I, a click on the ship panel, a long press on a phone): what is aboard. Solo stops while it is open. */
  private toggleConsole(): void {
    if (this.shipConsole.isShown()) {
      this.shipConsole.hide();
      return;
    }
    const me = this.ship(this.myId);
    if (!this.started || this.arena || !me || me.sunk || this.paused || this.ended || this.boardScreen.isOpen() || this.villageScreen.isOpen()) return;
    this.roster.collapse(); // one window at a time: the card never opens behind GOALS or MESSAGES
    this.messages.closeWindow();
    this.shipConsole.show(shipCard(this.sim.world, me), this.touch !== null);
  }

  /** UI-11: the pause window, the menu of a touch screen and the a:A of the fight screens go round the three sizes of letters (view/letters.ts). */
  private toggleTextSize(): void {
    setLetters(nextTextSize(letters()));
  }

  /** MOB-2: two fingers over the menu or the pause window: apart = larger letters, together = smaller. */
  private setTextBig(by: number): void {
    if (by !== 0) setLetters(stepTextSize(letters(), by));
  }

  /** LS-3: a message when your ship sails into rain, a squall or snow, and when a waterspout comes in sight. */
  private noteWeather(): void {
    const me = this.arena ? undefined : this.ship(this.myId);
    const world = this.sim.world;
    if (!me || me.sunk || !world.weather) return;
    const at = cellAt(world, me.x, me.y);
    const kind = at && at.depth > 0.3 ? at.cell.kind : null;
    if (kind && kind !== this.lastWeather) {
      const m = enterMessage(kind);
      this.messageLog.add({ atSeconds: worldSeconds(world), ...m });
      this.boardToast = { toast: m, until: this.time.now + toastMs(7000) };
    }
    this.lastWeather = kind;
    const spout = spoutNear(world, me, 1200);
    if (spout && !this.spoutsTold.has(spout.id)) {
      this.spoutsTold.add(spout.id);
      const m = { title: 'LOOKOUT', line: `A WATERSPOUT, ${relativeWords(me, spout)}, ${Math.round(Math.hypot(spout.x - me.x, spout.y - me.y) / 10) * 10} M! KEEP CLEAR`, good: false };
      this.messageLog.add({ atSeconds: worldSeconds(world), ...m });
      this.boardToast = { toast: m, until: this.time.now + toastMs(7000) };
    }
  }

  /** LS-3b: a tap on the sky dial: the ship's clock and the part of the day, as a message. */
  private tellTime(): void {
    const world = this.sim.world;
    if (!world.daylight) return;
    const clock = dayClockS(world);
    const phase = phaseAt(clock);
    const names = { morning: 'MORNING', day: 'DAY', evening: 'EVENING', night: 'NIGHT' };
    const m = { title: 'SHIP CLOCK', line: `${clockWords(clock)}: ${names[phase]}`, good: true };
    this.boardToast = { toast: m, until: this.time.now + toastMs(3000) };
  }

  /** LS-2: light or put out your lanterns (key K, the lantern button). */
  private toggleLanterns(): void {
    const me = this.arena ? undefined : this.ship(this.myId);
    if (!me || me.sunk || !this.sim.world.daylight) return;
    this.sim.queueCommand({ type: 'setLanterns', shipId: me.id, on: !lanternsLit(me) });
  }

  /** UI-6: open the card of a port (-1: none). */
  private openPortCard(index: number): void {
    if (index < 0 || !PORTS[index] || this.paused || this.ended) return;
    this.portCard.open(index);
  }

  /** UI-7: the key U: the card of a port that is on the screen (no port in sight: a short note); again: close. Same rule in Solo, LAN and the arena. */
  private toggleNearestPortCard(): void {
    if (this.portCard.isOpen()) return void this.portCard.close();
    const at = this.cameraCentre ?? { x: 0, y: 0 };
    const s = this.panel.values.pixelsPerMetre * this.shownZoom;
    const half = this.turn !== 0 ? Math.min(this.scale.width, this.scale.height) / 2 / s : undefined; // a turned view: the circle that fits
    const index = portInView(PORTS, at, { w: half ?? this.scale.width / 2 / s, h: half ?? this.scale.height / 2 / s });
    if (index < 0) return this.portCard.hint('NO PORT IN SIGHT');
    this.openPortCard(index);
  }

  /** TAV-4: a task given up in the GOALS window. Solo stands still under it, so one step runs to carry the order out. */
  private giveUpTask(action: string): void {
    if (this.arena) return;
    if (action === 'job') this.sim.queueCommand({ type: 'abandonContract', shipId: this.myId });
    else if (action.startsWith('rumour:')) this.sim.queueCommand({ type: 'dropRumour', shipId: this.myId, rumourId: Number(action.slice(7)) });
    this.tavernStep = true;
  }

  /** REP-1: what giving up the job costs now. */
  private dropLine(): string {
    const me = this.ship(this.myId);
    const job = contractOf(this.sim.world, this.myId);
    return me && job ? dropWords(dropCost(this.sim.world, me, job, PORTS)) : '';
  }

  /** LS-6: a button of the BOARD tab: take a job of the port you lie in, or give it up. */
  private boardAct(id: string): void {
    if (this.arena) return;
    if (id === 'abandon') this.sim.queueCommand({ type: 'abandonContract', shipId: this.myId });
    else if (id.startsWith('mend:')) this.sim.queueCommand({ type: 'mendName', shipId: this.myId, side: id.slice(5) }); // REP-1
    else if (id.startsWith('accept:')) this.sim.queueCommand({ type: 'acceptContract', shipId: this.myId, offer: Number(id.slice(7)) });
  }

  /** UI-6: may this screen show the money of a port? The arena's watcher, the debug switch, or a host that left the money in. */
  private portFinanceAllowed(): boolean {
    return this.arena || this.panel.values.portFinance || this.sim.world.economy?.open === true;
  }

  private portCardFor(index: number): CardView | null {
    const port = PORTS[index];
    if (!port) return null;
    const me = this.arena ? undefined : this.ship(this.myId);
    const stats = (this.arena ? this.arenaLog : this.battleLog).portStats;
    const card = portCardView({ world: this.sim.world, ports: PORTS, index, town: TOWN_INFO.get(port.name), count: stats.counts[index], viewer: me && !me.sunk ? me : undefined, finance: this.portFinanceAllowed(), dev: this.arena || this.panel.values.portFinance || devUnlocked(), dark: 1 - (lightNow(this.sim.world) - DAYLIGHT.nightLight) / (1 - DAYLIGHT.nightLight), gazette: this.gazetteFor(index, stats) });
    const career = this.arena ? undefined : this.sim.world.career;
    return { ...card, tavern: !this.arena, shipyard: !this.arena, ...(me && !me.sunk ? { captain: { star: career !== undefined && freePoints(career) > 0 } } : {}), ...(career && hostsOf(port).length > 0 ? { governor: { sign: !!me && peaceHere(me, port) } } : {}), ...(me?.patron !== undefined && me.patron === port.owner ? { patron: true } : {}) };
  }

  /** A window covers the screen and Solo stands still: the tavern, the shipyard, the captain's skills. */
  private houseOpen(): boolean {
    return this.tavern.isOpen() || this.shipyard.isOpen() || this.governor.isOpen() || this.captainWindow.isOpen() || this.dice.isOpen() || this.incident.isOpen();
  }

  /** CR-2: the window of the captain: his skills (a career), REP-1: his name with the five sides (every mode): the star, the pause window, the port card; the key J in a career. */
  private openCaptain(): void {
    if (this.arena || !this.started || this.ended || this.houseOpen() || this.boardScreen.isOpen() || this.villageScreen.isOpen() || this.ship(this.myId)?.sunk) return;
    this.setPaused(false);
    this.portCard.close();
    this.captainFrom = -1;
    this.captainPage = 'skills';
    this.captainWindow.open(0);
  }

  /** FUN-1: DICE in the pause window or in the menu of a touch screen: sit down with the crew. */
  private openDice(): void {
    if (this.arena || !this.started || this.ended || this.houseOpen() || this.boardScreen.isOpen() || this.villageScreen.isOpen()) return;
    this.setPaused(false);
    const me = this.ship(this.myId);
    const problem = me ? diceProblem(this.sim.world, me) : 'busy';
    if (problem === 'busy' || problem === 'foe') return void this.say(NO_DICE[problem], false, 3000);
    this.portCard.close();
    this.dice.open();
  }

  /** FUN-1: every frame: the card of an incident on board, and the dice. */
  private stepCrew(): void {
    const me = this.arena || !this.started ? undefined : this.ship(this.myId);
    const card = me && this.sim.world.aboard?.[me.id]?.card;
    const covered = this.paused || this.dice.isOpen() || !!this.touchMenu?.isOpen() || this.targetWindow.isOpen() || this.anyCardOpen() || (!this.incident.isOpen() && this.screenTaken());
    if (this.paused || this.ended) this.incident.close();
    this.incident.update(me && card && !this.ended ? incidentView(this.sim.world, me) : null, covered, this.lanOn() && card ? Math.max(0, (card.untilTick - this.sim.world.tick) / STEPS_PER_SECOND) : null);
    if (this.paused || this.ended || !me || me.sunk) this.dice.close();
    this.dice.update(this.game.loop.delta / 1000, this.lanOn());
  }

  /** You came out of a house: the card of the port again, while you still lie there. */
  private backToPort(port: number): void {
    const me = this.ship(this.myId);
    if (me && !me.sunk && safePortIndex(me.x, me.y) === port) this.openPortCard(port);
  }

  /** SH-1: go to the shipyard of the port you lie in. */
  private openShipyard(index: number): void {
    const me = this.arena ? undefined : this.ship(this.myId);
    if (!me || me.sunk || !this.started) return;
    if (safePortIndex(me.x, me.y) !== index) return this.portCard.hint('COME INTO THE PORT TO USE THE SHIPYARD');
    this.portCard.close();
    this.shipyard.open(index);
  }

  /** CR-3a: ask to be received in the port you lie in (a career only). */
  private openGovernor(index: number): void {
    const me = this.ship(this.myId);
    if (!me || me.sunk || !this.started || !this.sim.world.career) return;
    if (safePortIndex(me.x, me.y) !== index) return this.portCard.hint('COME INTO THE PORT TO BE RECEIVED');
    this.portCard.close();
    this.governorHost = '';
    this.governor.open(index);
  }

  private governorFor(index: number): LevelsView | null {
    const me = this.ship(this.myId);
    if (!me || me.sunk || safePortIndex(me.x, me.y) !== index) return null;
    return governorView(this.sim.world, me, index, this.governorHost, PORTS);
  }

  private shipyardFor(index: number): LevelsView | null {
    const me = this.ship(this.myId);
    const port = PORTS[index];
    if (!port || !me || me.sunk || safePortIndex(me.x, me.y) !== index) return null;
    return shipyardView(this.sim.world, me, index, PORTS);
  }

  /** TAV-1: go into the tavern of the port you lie in. */
  private openTavern(index: number): void {
    const me = this.arena ? undefined : this.ship(this.myId);
    if (!me || me.sunk || !this.started) return;
    if (safePortIndex(me.x, me.y) !== index) return this.portCard.hint('COME INTO THE PORT TO VISIT THE TAVERN');
    this.portCard.close();
    this.tavern.open(index);
  }

  private tavernFor(index: number, sitting: number): TavernView | null {
    const me = this.ship(this.myId);
    const port = PORTS[index];
    if (!port || !me || me.sunk || safePortIndex(me.x, me.y) !== index) return null;
    const world = this.sim.world;
    return tavernView({ world, ports: PORTS, index, me, phase: phaseAt(dayClockS(world)), day: dayNumber(world), docked: shipsAt(world, port).docked, sitting });
  }

  /** GN-2d: the town gazette of a port, from what this page saw (the log's port visits and news) and the world. */
  private gazetteFor(index: number, stats: PortStats): Gazette | undefined {
    const port = PORTS[index];
    if (!port) return undefined;
    const world = this.sim.world;
    const day = dayNumber(world);
    return gazette({
      portName: port.name,
      portIndex: index,
      day,
      timeWord: phaseAt(dayClockS(world)),
      wind: world.wind,
      cells: (world.weather?.cells ?? []).map((c) => ({ kind: c.kind, dx: c.x - port.x, dy: c.y - port.y })),
      visitors: stats.visitorsOn(index, day),
      news: stats.news,
      wanted: world.ships.filter((sh) => !sh.sunk && (sh.bounty ?? 0) > 0).map((sh) => ({ name: calledShip(world, sh.id).replace(/^./, (c) => c.toUpperCase()), price: sh.bounty ?? 0 })),
    });
  }

  /** UI-6: every frame: the card's numbers, the (i) button in a port's water, a tap on a port's ring. */
  private updatePortCard(): void {
    if (this.paused || this.ended) this.portCard.close();
    this.portCard.update();
    if (this.paused || this.ended) {
      this.tavern.close();
      this.shipyard.close();
      this.governor.close();
      this.captainWindow.close();
    }
    this.stepCrew(); // FUN-1
    this.captainWindow.update(this.game.loop.delta / 1000, this.lanOn());
    this.governor.update(this.game.loop.delta / 1000, false);
    this.shipyard.update(this.game.loop.delta / 1000, this.lanOn());
    this.tavern.update(this.game.loop.delta / 1000, this.lanOn());
    const me = this.arena ? undefined : this.ship(this.myId);
    const inPort = !!me && !me.sunk && this.started && inSafeWater(me.x, me.y);
    this.infoPort = inPort ? safePortIndex(me.x, me.y) : -1;
    let show = this.infoPort >= 0 && !this.paused && !this.houseOpen() && !this.roster.isExpanded() && !this.chart.isOpen() && !this.boardScreen.isOpen() && !this.messages.windowOpen() && !this.ordersWindow.isOpen() && !this.villageScreen.isOpen() && !this.shipConsole.isShown() && !this.banner.isShown();
    if (show) show = this.placeInfoButton(this.infoPort);
    this.portCard.setInfoButton(show);
  }

  /** TAV-4: put the (i) button at the port's pier. False: a card or a window of the sea lies there now (the button is over the canvas, so it hides). */
  private placeInfoButton(index: number): boolean {
    const port = PORTS[index];
    if (!port) return false;
    const pier = this.portTowns.pierOf(port.name) ?? { foot: port, head: port };
    const s = this.panel.values.pixelsPerMetre * this.shownZoom;
    const box = this.game.canvas.getBoundingClientRect();
    const k = box.width / this.scale.width; // logical pixels to page pixels
    const page = (p: { x: number; y: number }): { x: number; y: number } => {
      const q = this.toScreen(p.x, p.y, s);
      return { x: box.left + q.x * k, y: box.top + q.y * k };
    };
    const at = infoButtonSpot(page(pier.foot), page(pier.head), window.innerWidth, window.innerHeight);
    this.portCard.placeInfoButton(at.x, at.y);
    const x = (at.x - box.left) / k;
    const y = (at.y - box.top) / k;
    return !this.windowRects().some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  }

  /** UI-6 / HC-4: a press and a release in one place on a port's buoy or town open its card (no longer the whole ring). */
  private tapPortRing(down: { x: number; y: number }, up: Phaser.Input.Pointer): void {
    const w = this.scale.width;
    const h = this.scale.height;
    if (this.paused || this.ended || this.chart.isOpen() || this.banner.isShown() || this.boardScreen.isOpen() || this.villageScreen.isOpen() || this.shipConsole.isShown() || this.messages.windowOpen()) return;
    if (!onSea(down.x, down.y, w, h) || Math.hypot(up.x - down.x, up.y - down.y) >= DRAG_START_PX) return;
    if (this.input.pointer1.isDown && this.input.pointer2.isDown) return;
    if (this.arena && this.arenaHud.onButton(down.x, down.y)) return;
    const s = this.panel.values.pixelsPerMetre * this.shownZoom;
    const at = this.toWorld(down.x, down.y, s);
    this.openPortCard(this.portAt(at.x, at.y, s));
  }

  /** HC-4: the port whose buoy or town lies under a world point (view/portHit.ts), or -1. */
  private portAt(wx: number, wy: number, s: number): number {
    const spots = this.portTowns.spots();
    const i = portHitIndex(spots, wx, wy, s);
    return i < 0 ? -1 : PORTS.findIndex((p) => p.name === spots[i]?.name);
  }

  /** The window of a boarding or of a village is open: it covers the whole screen. */
  private fightWindow(): boolean {
    return this.boardScreen.isOpen() || this.villageScreen.isOpen();
  }

  private showPauseMenu(): void {
    const fight = this.fightWindow(); // AU2-1a: over a fight only RESUME, SAVE LOG and the end: the other windows would lie under it
    const lines = this.pauseLines();
    this.pauseMenu.show({
      ...lines,
      head: [...this.pauseNote, ...lines.head],
      ...(this.sim.world.career ? { endLabel: 'SAVE + QUIT' } : {}),
      diceLabel: fight || this.arena || this.touch !== null ? '' : 'DICE', // FUN-1
      captainLabel: fight || this.arena || this.touch !== null ? '' : 'CAPTAIN', // (MOB-1: a touch screen has him in the menu)
      settingsLabel: !fight && this.touch !== null && !this.arena ? 'SETTINGS' : '',
      touch: this.touch !== null,
      textLabel: fight ? '' : LETTER_WORDS[letters()],
      fireLabel: fight || this.arena ? '' : this.touch !== null ? 'CONTROLS' : this.fireMode === 'aimed' ? 'FIRE: AIMED' : 'FIRE: SIDE',
      clickLabel: fight || this.arena || this.touch !== null || this.fireMode !== 'aimed' ? '' : this.clickMode === 'course' ? 'CLICK: CTRL' : 'CLICK: FIRE',
    });
  }

  private setPaused(on: boolean): void {
    const begins = on && !this.paused;
    this.paused = on;
    if (on) {
      this.showPauseMenu();
      if (begins) this.saveNow(); // AU2-1a: once; while the sea stands still there is nothing new to keep
    }
    else {
      this.pauseMenu.hide();
      this.pauseNote = [];
      this.controls?.hide();
    }
  }

  /** The statistics in the pause window: the battle's ships, or the arena table. */
  private pauseLines(): PauseText {
    const world = this.sim.world;
    const time = clock(world.tick * STEP_SECONDS);
    if (this.arena && world.arena) {
      const rows = arenaResults(world.arena.pilots, (id) => this.ship(id)?.shipClass ?? 'sloop', world.convoyStats);
      const sunk = new Set(world.ships.filter((sh) => sh.sunk).map((sh) => sh.id));
      return arenaLines(time, rows, sunk, this.scale.width < 640);
    }
    const { me, foes } = this.battleRows();
    if (!me) return { head: [`time ${time}`], rows: [] };
    // LIFE-1: the ships you have met; the others are only counted (you do not learn from the list what you have not seen, D68)
    const others = world.ships.filter((sh) => sh.id !== this.myId);
    const met = foes.filter((_, i) => this.rosterMemory.met.has(others[i]!.id));
    const text = battleLines(time, me, met, `hits: you ${this.myDuelHullHits}  enemy ${this.enemyHullHits}`, foes.length - met.length);
    return this.lanOn() ? { head: ['LAN RULES: THE SEA DOES NOT WAIT', ...text.head], rows: text.rows } : text; // MP-2
  }

  private battleRows(): { me: BattleShipRow | null; foes: BattleShipRow[] } {
    const mine = this.ship(this.myId);
    const row = (sh: ShipState): BattleShipRow => ({
      name: battleName(sh, this.myId),
      shipClass: sh.shipClass,
      hullShare: sh.hull / (SHIP_CLASSES[sh.shipClass]?.hullPoints ?? 1),
      sailShare: sailShare(sh),
      crewShare: crewShare(sh),
      sunk: sh.sunk,
      gone: !this.sim.world.fleet && mine !== undefined && sh.id !== this.myId && !sh.sunk && this.traderGone(sh, mine),
    });
    return { me: mine ? row(mine) : null, foes: this.sim.world.ships.filter((sh) => sh.id !== this.myId).map(row) };
  }

  /** END GAME (M3 step 7c): the arena's results, or the battle's end banner with the winner. */
  private endGame(): void {
    this.setPaused(false);
    if (this.arena) {
      this.showArenaResults();
      return;
    }
    const { me, foes } = this.battleRows();
    if (!me) return;
    const world = this.sim.world;
    if (world.career) {
      // CR-0: a career does not end: it is saved, and the title screen comes
      const filed = world.tick - this.careerFiledTick < FILED_TICKS;
      if (!this.saveNow() && !filed) {
        // AU2-1a: nothing is lost without a word: the career goes into a file, and a second press leaves
        this.giveFile(this.unkeptCareer, careerFileName(), 'application/json');
        this.careerFiledTick = world.tick;
        this.pauseNote = CAREER_IN_FILE;
        this.setPaused(true);
        return;
      }
      clearSession();
      this.storeBattleLog();
      this.started = false; // (the page goes: nothing more is written)
      const url = new URL(window.location.href);
      url.searchParams.delete('nosplash');
      window.location.replace(url.toString());
      return;
    }
    // LIFE-1: the nations fight each other now: only what YOU did counts for the verdict (the credit ledger, MP-12)
    const mine = world.fleet ? (world.credit?.points[this.myId] ?? 0) + Object.values(world.credit?.damage ?? {}).reduce((sum, l) => sum + (l[this.myId] ?? 0), 0) : undefined;
    const verdict = battleVerdict(me, foes, mine);
    const words = endWords(verdict.winner, verdict.dealt, verdict.taken);
    this.ended = true;
    clearSession();
    clearSession(lastBattleStore()); // M4f-2: the battle is over: a reload starts a new one
    this.battleLog.add(this.sim.world.tick * STEP_SECONDS, `END GAME pressed: ${words.title} ${words.line}`);
    this.banner.request(verdict.winner === 'you' ? 'win' : verdict.winner === 'enemy' ? 'lose' : 'draw', words.line, this.duelStats(), words.title, true);
  }

  /** M3 step 7d: a trader that ran farther than TRADER_GONE_M from you is out of the battle. */
  private traderGone(ship: ShipState, me: ShipState): boolean {
    return SHIP_CLASSES[ship.shipClass]?.trader === true && Math.hypot(ship.x - me.x, ship.y - me.y) > TRADER_GONE_M;
  }

  /** TEST switch (M4b 5b-2b3): every bot pirate puts a false flag up (or takes it down), so the flag rule can be seen in play. */
  private hidePirates(on: boolean): void {
    const world = this.sim.world;
    for (const ship of world.ships) {
      if (ship.id === this.myId || ship.nation !== 'pirates' || ship.sunk) continue;
      if (on) ship.falseFlag = falseFlagFor(7, ship.id);
      else delete ship.falseFlag;
    }
    this.battleLog?.add(worldSeconds(world), on ? 'TEST: "pirates hide" is ON: bot pirates show a false flag beyond 300 m' : 'TEST: "pirates hide" is off');
  }

  /** M3 step 7d: a new battle log (you against bots), like the arena's. */
  private startBattleLog(seed: number): void {
    this.battleLog = new ArenaLog();
    this.battleStartedAt = new Date().toLocaleString();
    this.battleModes.clear();
    const world = this.sim.world;
    for (const line of headerLines(world, seed)) this.battleLog.add(0, line);
    this.battleLog.add(0, `battle with ${world.ships.length - 1} bots (seed ${seed}); you sail under the ${world.ships[0]?.nation === 'pirates' || !world.ships[0]?.nation ? 'black' : world.ships[0].nation} flag:`);
    if (this.sim.tuning.huntPlayer) this.battleLog.add(0, 'TEST: "bots hunt me" is ON (warships and pirates are told where you are)');
    if (this.goal) this.battleLog.add(0, goalLine(this.goal, (id) => who(world, id)) + ` (seed mod 6 = ${Math.abs(seed) % 6})`);
    for (const ship of world.ships) {
      this.battleLog.add(0, `   ${who(world, ship.id)}${ship.cargo !== undefined ? ` (hold ${Math.round(ship.cargo * 100)}% full)` : ''}${ship.falseFlag ? ` FALSE FLAG ${ship.falseFlag} beyond ${RENEGADE.hoistM} m` : ''}, at ${placeText(ship.x, ship.y)}`);
    }
  }

  /** Keep the last battle's log in the browser (it can come back empty: private windows, cleared data). */
  private storeBattleLog(): void {
    if (!this.started || this.battleLog.size === 0) return;
    try {
      localStorage.setItem(BATTLE_LOG_KEY, this.battleLog.text(this.sim.world, this.battleStartedAt));
    } catch {
      // no storage here: the download still works while the battle lasts
    }
  }

  /** M3 step 7d: this frame's battle events into the battle log, and a line when a bot changes its mind. */
  private recordBattle(events: readonly SimEvent[]): void {
    const world = this.sim.world;
    this.battleLog.record(world, events);
    for (const bot of world.bots) {
      if (this.battleModes.get(bot.shipId) === bot.mode) continue;
      this.battleModes.set(bot.shipId, bot.mode);
      this.battleLog.modeChanged(world, bot.shipId, bot.mode);
    }
  }

  /** One picture per ship of the world (the number of ships can change between duels). */
  private rebuildShipImages(): void {
    for (const image of this.shipImages) image.destroy();
    for (const image of this.sailImages) image.destroy();
    this.shipImages = this.sim.world.ships.map((ship) => {
      const owner = ship.id === this.myId ? 'player' : 'enemy';
      return this.add.image(0, 0, `box-${ship.shipClass}-${owner}`).setDepth(2);
    });
    // D78: a second picture per ship, just above the hull, with the cloth only. Hidden until it has a sheet.
    this.sailImages = this.sim.world.ships.map((ship) => this.add.image(0, 0, `box-${ship.shipClass}-enemy`).setDepth(2.01).setVisible(false));
  }

  /**
   * What the target does (panel "behaviour"):
   *   bot     the computer fights you with every enemy ship (sim/bot.ts); the scene only switches it on
   *   circle  it sails slowly round a circle (M2 step 3), steered from here by commands
   *   moored  it lies still
   */
  private steerTarget(): void {
    if (this.arena || this.lanClient) return; // the arena's bots steer themselves (sim/arena.ts); in a LAN game the host sails the bots
    const v = this.panel.values;
    const target = this.ship(TARGET_ID);
    const params = target ? SHIP_CLASSES[target.shipClass] : undefined;
    if (!target || !params) return;
    // In "bot" mode the computer sails every enemy ship; in the other modes none.
    if (this.sim.world.fleet && v.targetBehaviour === 'bot') return; // LIFE-1: the fleet looks after its own bots (sim/fleet.ts)
    const myTeam = this.ship(this.myId)?.team ?? 0;
    for (const sh of this.sim.world.ships) {
      if (sh.id === this.myId) continue;
      const bot = this.sim.world.bots.find((b) => b.shipId === sh.id);
      // M4c-1: a friend of your side fights the nearest enemy (not you); it picks a new one when its enemy has gone down.
      if (v.targetBehaviour === 'bot' && sh.team === myTeam && !sh.prizeOf && !sh.sunk) {
        const enemy = bot ? this.ship(bot.enemyId) : undefined;
        if (!bot || !enemy || enemy.sunk) {
          const id = friendEnemyFor(this.sim.world.ships, sh);
          if (id !== null && id !== bot?.enemyId) this.sim.queueCommand({ type: 'setBot', shipId: sh.id, enemyId: id, skilled: !bot });
        }
        continue;
      }
      if ((v.targetBehaviour === 'bot') !== !!bot) {
        this.sim.queueCommand({ type: 'setBot', shipId: sh.id, enemyId: v.targetBehaviour === 'bot' ? this.myId : null, skilled: true });
      }
    }
    if (v.targetBehaviour === 'bot' || target.sunk) return;
    const circling = v.targetBehaviour === 'circle';
    const sails = circling ? v.targetSailsPercent / 100 : 0;
    if (Math.abs(target.sailLevel - sails) > 1e-6) this.sim.queueCommand({ type: 'setSails', shipId: TARGET_ID, value: sails });
    let rudder = 0;
    if (circling) {
      this.targetCircle ??= this.circleFrom(target.x, target.y, target.headingRad);
      rudder = circleRudder(target, params, this.sim.world.wind, this.targetCircle);
    }
    if (Math.abs(target.rudder - rudder) > 0.01) this.sim.queueCommand({ type: 'setRudder', shipId: TARGET_ID, value: rudder });
  }

  /** A circle through (x, y) whose centre lies to the starboard of a ship heading this way. */
  private circleFrom(x: number, y: number, headingRad: number): Circle {
    const r = this.panel.values.targetCircleRadius;
    const side = headingRad + Math.PI / 2;
    return { x: x + Math.cos(side) * r, y: y + Math.sin(side) * r, radiusM: r, tacking: false };
  }

  private targetDistance(): number {
    const me = this.ship(this.myId);
    const target = this.ship(TARGET_ID);
    if (!me || !target) return 0;
    return Math.hypot(target.x - me.x, target.y - me.y);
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
    this.battleLog?.add(worldSeconds(this.sim.world), `LAN: ${arena ? 'the arena' : 'a Solo battle'} ${tab ? 'opened in a new tab' : 'could not open a new tab (the browser blocked it)'}; this page stays in the LAN game`);
  }

  /** Into the arena: a fresh sea with ARENA.bots bots; you watch. */
  private enterArena(): void {
    this.arena = true;
    this.touch?.setShipButtonsVisible(false);
    this.strips?.setVisible(false);
    this.ammoMenu?.hide();
    this.arenaHud.setShown(true);
    this.startArena();
  }

  /** Back to a normal battle with your own ship. */
  private leaveArena(): void {
    if (this.watching()) {
      // E1-5b: a watcher leaves for the start page
      this.saveLog();
      window.location.href = window.location.pathname;
      return;
    }
    this.saveLog();
    this.arena = false;
    this.arenaResults.hide();
    this.focusIndex = 0;
    this.freeView = null;
    this.timeScale = 1;
    this.soloSpeed = 1;
    this.touch?.setSpeed(1);
    this.panel.setArenaSpeed(1);
    this.touch?.setShipButtonsVisible(true);
    this.strips?.setVisible(true);
    this.arenaHud.setShown(false);
    this.started = false; // start at the sea's start place, not where some bot was
    this.restart();
  }

  /** LEAVE (and peace, once): the results with the best three; EXIT leaves, BACK keeps watching (M3 step 4c). */
  private showArenaResults(): void {
    const world = this.sim.world;
    if (!world.arena) {
      this.leaveArena();
      return;
    }
    const rows = arenaResults(world.arena.pilots, (id) => this.ship(id)?.shipClass ?? 'sloop', world.convoyStats);
    const line = `${clock(world.tick * STEP_SECONDS)} game time   ${world.arena.totalWins} wins${world.arena.peace ? '   PEACE' : ''}`;
    this.arenaResults.show(rows, line, this.panel.values.shipArt);
  }

  private startArena(): void {
    const v = this.panel.values;
    const seed = (Date.now() & 0x7fffffff) || 1;
    this.arenaSeed = seed;
    this.m4 = newM4Tally(); // M4-3: the statistics of surrenders, boardings and prizes start again
    this.sim = new Simulation(createArenaWorld(seed, v.arenaBots));
    if (v.daylight) startDaylight(this.sim.world, seed); // LS-2: night and day
    if (v.weather) startWeather(this.sim.world, seed, v.christmas && isChristmasNow()); // LS-3: rain, squalls, snow in season
    if (v.fog) this.sim.world.fog = makeFog(seed); // M4b step 5a
    this.sim.tuning.speedScale = speedScaleFor(v.speedScale, true, viewJson.soloSpeedScale);
    this.sim.tuning.windDrift = v.windDrift;
    this.sim.update(0.05);
    this.rebuildShipImages();
    this.wake.clear();
    this.hitFlash = [];
    this.focusIndex = 0;
    this.autoFocus = true;
    this.freeView = null;
    this.cameraCentre = null;
    this.banner.hide();
    this.chartState.sightings = [];
    this.arenaModes.clear();
    this.peaceShown = false;
    this.ended = false;
    if (this.paused) this.setPaused(false);
    this.arenaResults.hide();
    this.arenaLog = new ArenaLog();
    this.arenaStartedAt = new Date().toLocaleString();
    const pilots = this.sim.world.arena?.pilots ?? [];
    for (const line of headerLines(this.sim.world, seed)) this.arenaLog.add(0, line);
    this.arenaLog.add(0, `arena started with ${pilots.length} bots (seed ${seed}):`);
    for (const p of pilots) {
      const ship = this.ship(p.shipId);
      const skills = skillsText(ship, this.sim.world.bots.find((b) => b.shipId === p.shipId));
      this.arenaLog.add(0, `   #${p.number} ${p.name}, ${ship?.shipClass ?? '?'}${ship?.cargo !== undefined ? ` (hold ${Math.round(ship.cargo * 100)}% full)` : ''}, at ${placeText(ship?.x ?? 0, ship?.y ?? 0)}${skills ? `; ${skills}` : ''}`);
    }
  }

  /** The arena's keys: Space = follow the next ship, W A S D / arrows = move the view, T = time speed, L = log, B = bot's eyes (M4b step 4). */
  private readArenaInput(seconds: number): void {
    const k = this.keys;
    if (Phaser.Input.Keyboard.JustDown(k.SPACE)) this.nextFocus();
    if (Phaser.Input.Keyboard.JustDown(k.T)) this.nextSpeed();
    if (Phaser.Input.Keyboard.JustDown(k.L)) this.downloadLog();
    if (Phaser.Input.Keyboard.JustDown(k.B)) this.toggleBotEyes();
    if (Phaser.Input.Keyboard.JustDown(k.Y)) this.panel.values.shipSpeeds = !this.panel.values.shipSpeeds;
    if (Phaser.Input.Keyboard.JustDown(k.U)) this.toggleNearestPortCard();
    if (Phaser.Input.Keyboard.JustDown(k.O)) this.panel.toggleSound();
    if (Phaser.Input.Keyboard.JustDown(k.M)) this.chart.setOpen(!this.chart.isOpen());
    if (Phaser.Input.Keyboard.JustDown(k.H)) this.panel.toggleDebugText();
    this.readZoomKeys(); // + / - (with or without Shift): the arena has no guns to raise
    if (Phaser.Input.Keyboard.JustDown(k.V)) this.toggleSpyglass();
    const dx = (k.D.isDown || this.cursors.right.isDown ? 1 : 0) - (k.A.isDown || this.cursors.left.isDown ? 1 : 0);
    const dy = (k.S.isDown || this.cursors.down.isDown ? 1 : 0) - (k.W.isDown || this.cursors.up.isDown ? 1 : 0);
    if (dx !== 0 || dy !== 0) {
      const s = this.panel.values.pixelsPerMetre * this.shownZoom;
      const from = this.freeView ?? this.cameraCentre ?? { x: 0, y: 0 };
      const step = (FREE_VIEW_PX_PER_SECOND * seconds) / s;
      this.freeView = { x: from.x + dx * step, y: from.y + dy * step };
    }
  }

  /** M4b step 4: B / the EYES button: the arena screen shows everything, or only what the watched bot sees. */
  private toggleBotEyes(): void {
    this.panel.values.botEyes = !this.panel.values.botEyes;
  }

  /** NEXT / Space: follow the next ship afloat (by number); this stops the automatic choice. */
  private nextFocus(): void {
    const ships = this.sim.world.ships;
    if (ships.length === 0) return;
    this.autoFocus = false;
    this.freeView = null;
    for (let k = 1; k <= ships.length; k++) {
      const i = (this.focusIndex + k) % ships.length;
      if (!ships[i]?.sunk) {
        this.focusIndex = i;
        break;
      }
    }
    this.cameraCentre = null;
  }

  /** The clock icon: the arena's x1 / x2 / x4 / x8, or Solo's x1 / x2 / x4. */
  private cycleClock(): void {
    if (this.arena) this.nextSpeed();
    else this.cycleSoloSpeed();
  }

  /** Solo: x1 -> x2 -> x4 -> x1 (T, or the speed button on a touch screen). */
  private cycleSoloSpeed(): void {
    if (this.arena) return;
    if (this.lanOn()) {
      this.messageLog.add({ atSeconds: worldSeconds(this.sim.world), title: 'LAN RULES', line: 'Time runs at x1 for everybody', good: true });
      return;
    }
    this.soloSpeed = nextSoloSpeed(this.soloSpeed);
    this.touch?.setSpeed(this.soloSpeed);
  }

  /** x1 -> x2 -> x4 -> x8 -> x1 (T, or the speed button). */
  private nextSpeed(): void {
    if (this.watching()) {
      // E2-1b: a watcher alone in the host's arena asks the host (the admin page sets it for everybody); the host answers
      // with the new speed (shown when it comes) or with a refusal when more people watch.
      const c = this.lanClient!;
      const i = ARENA_SPEEDS.indexOf(c.sim.rate);
      c.askRate(ARENA_SPEEDS[(i + 1) % ARENA_SPEEDS.length] ?? 1);
      return;
    }
    const i = ARENA_SPEEDS.indexOf(this.timeScale);
    this.timeScale = ARENA_SPEEDS[(i + 1) % ARENA_SPEEDS.length] ?? 1;
    this.panel.setArenaSpeed(this.timeScale);
  }

  /**
   * Whom to follow: by default the bot with the most wins (it changes as the scores change);
   * after NEXT the ship you picked. A sunk ship is left for the next one afloat.
   */
  private pickFocus(): void {
    const world = this.sim.world;
    const arena = world.arena;
    if (!arena) return;
    if (this.autoFocus) {
      const best = [...arena.pilots].filter((p) => !this.ship(p.shipId)?.sunk).sort((a, b) => b.wins - a.wins || a.losses - b.losses)[0];
      const i = best ? world.ships.findIndex((s) => s.id === best.shipId) : -1;
      if (i >= 0 && i !== this.focusIndex) {
        this.focusIndex = i;
        this.cameraCentre = null;
      }
    } else if (world.ships[this.focusIndex]?.sunk) {
      // The ship you picked sank (M3 step 4c): back to following the best bot, as agreed,
      // instead of the next number; NEXT picks a ship by hand again.
      this.autoFocus = true;
      this.freeView = null;
      this.pickFocus();
    }
  }

  /** Write this frame's arena events to the log, and a line when a bot flees or sails to port. */
  private recordArena(events: readonly SimEvent[], seconds: number): void {
    const world = this.sim.world;
    this.arenaLog.record(world, events);
    for (const bot of world.bots) {
      if (this.arenaModes.get(bot.shipId) === bot.mode) continue;
      this.arenaModes.set(bot.shipId, bot.mode);
      this.arenaLog.modeChanged(world, bot.shipId, bot.mode);
    }
    this.logSaveSeconds += seconds;
    if (this.logSaveSeconds > 20) this.saveLog();
  }

  /** Keep the log in the browser (it can come back empty: private windows, cleared data). */
  private saveLog(): void {
    this.logSaveSeconds = 0;
    if (!this.sim.world.arena) return;
    try {
      localStorage.setItem(ARENA_LOG_KEY, this.arenaLog.text(this.sim.world, this.arenaStartedAt));
    } catch {
      // no storage here: the download still works
    }
  }

  /** The log as a text file: naval-arena-log-2026-11-16-1830.txt */
  private downloadLog(): void {
    const world = this.sim.world;
    // M3 step 7d: in a battle against bots, the battle's own log.
    const battle = !world.arena;
    const text = !battle ? this.arenaLog.text(world, this.arenaStartedAt) : this.battleLog.size > 0 ? this.battleLog.text(world, this.battleStartedAt) : (safeRead(BATTLE_LOG_KEY) ?? 'No battle log yet.\n');
    const d = new Date();
    const two = (n: number): string => String(n).padStart(2, '0');
    const name = `naval-${battle ? 'battle' : 'arena'}-log-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.txt`;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** For headless tests (dev build): the arena log as text. */
  arenaLogText(): string {
    return this.arenaLog.text(this.sim.world, this.arenaStartedAt);
  }

  private ship(id: number): ShipState | undefined {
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

/**
 * M4b step 4: on a touch screen the arena buttons go under my ship panel, and under the target card when it is
 * shown (with five buttons the row reached under the card). A rect whose bottom is the lower of the two.
 */
function belowPanels(ship: { x: number; y: number; w: number; h: number }, target: { x: number; y: number; w: number; h: number } | null): { x: number; y: number; w: number; h: number } {
  if (!target) return ship;
  const bottom = Math.max(ship.y + ship.h, target.y + target.h);
  return { ...ship, h: bottom - ship.y };
}

/** localStorage can throw (private windows, blocked storage). */
function safeRead(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** How far the guns reach now, lying still (metres from the ship's centre to the landing point). */
function gunRange(ship: ShipState, params: ShipParams): number {
  const p = predictLanding({ ...ship, speed: 0 }, params, 'starboard', STEP_SECONDS);
  return Math.hypot(p.x - ship.x, p.y - ship.y);
}
