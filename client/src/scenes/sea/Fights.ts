import type Phaser from 'phaser';
import { choiceNote as makeChoiceNote, agroundHint, boardHint } from '../../view/boardingUi';
import type { BoardHint } from '../../view/boardingUi';
import { Announce } from '../Announce';
import { isHuman } from '../../sim/captains';
import { woundRow } from '../../view/woundView';
import { VillageScreen } from '../VillageScreen';
import { assaultView } from '../../view/assaultView';
import { defenceView } from '../../view/defenceView';
import { homeView } from '../../view/homeView';
import { DefenceCard } from '../DefenceCard';
import { SquadPlate } from '../SquadPlate';
import { matePlates } from '../../view/squadView';
import { wallsView } from '../../view/wallsView';
import { villageHint, hintVillageId } from '../../view/villageUi';
import type { World, ShipState } from '../../sim/types';
import { hudLayout } from '../../view/hudLayout';
import { BoardingUi } from '../BoardingUi';
import type { PrizeChoice } from '../../sim/types';
import { digBoardHint } from '../../view/treasureUi';
import { BoardScreen } from '../BoardScreen';
import { shownNation } from '../../sim/nation';
import { boardingOf } from '../../sim/boarding';
import { type OwnFrame } from './frame';
import { prizeWindowOf } from '../../sim/captains';
import type { SeaScene } from '../SeaScene';

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'sys' | 'boardingUi' | 'choiceNote' | 'boardScreen' | 'sim' | 'myId' | 'decisionPending' | 'panel' | 'sounds' | 'settings' | 'announce' |
  'villageScreen' | 'arena' | 'ended' | 'lan' | 'started' | 'paused' | 'windows' | 'woundBar' | 'scale' | 'touch' | 'hud' | 'time' | 'stepHelmPad' |
  'screenFit' | 'pauseMenu' | 'showPauseMenu' | 'ship' | 'mapBigUntil'
> & Phaser.Scene;

/** AU2-9: boardings and villages: the two full-screen fights, the button BOARD / LAND, the plunder window. Every choice becomes a command; Solo then runs one step to carry it out (`decisionPending`). */
export class Fights {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  private defenceCard!: DefenceCard; // VB-1d
  private squadPlate!: SquadPlate; // CR-4a
  private wallsAsked = ''; // LAN-4

  /** Boarding and villages: the hints, the two full-screen fights, the card of a village under attack. */
  createFights(): void {
    const isTouch = this.sea.sys.game.device.input.touch;
    this.sea.boardingUi = new BoardingUi(
      this.sea,
      () => this.boardPlayer(),
      (choice) => this.decide(choice),
      () => {
        this.sea.choiceNote = null;
      },
    );
    // M4e-3 (D102): your grapple opens the boarding screen; each wave is one step of the sea with your plan.
    this.sea.boardScreen = new BoardScreen(this.sea, {
      onPlan: (plan) => {
        this.sea.sim.queueCommand({ type: 'boardPlan', shipId: this.sea.myId, plan });
        this.sea.decisionPending = true;
      },
      onParley: (share) => {
        this.sea.sim.queueCommand({ type: 'boardParley', shipId: this.sea.myId, share });
        this.sea.decisionPending = true;
      },
      onLeave: () => {
        this.sea.sim.queueCommand({ type: 'boardLeave', shipId: this.sea.myId });
        this.sea.decisionPending = true;
      },
      onAnswer: (answer) => {
        this.sea.sim.queueCommand({ type: 'boardAnswer', shipId: this.sea.myId, answer });
        this.sea.decisionPending = true;
      },
      onYield: () => {
        this.sea.sim.queueCommand({ type: 'boardYield', shipId: this.sea.myId });
        this.sea.decisionPending = true;
      },
      onClosed: () => undefined,
      onSound: () => this.sea.panel.toggleSound(),
      sfx: (key, loudness, pan) => this.sea.sounds.playUi(key, loudness, pan, key.startsWith('bs-cry') ? 0 : 120), // BS-1c: the words of a captain keep their pitch
      soundOn: () => this.sea.panel.values.sound,
      posting: this.sea.settings.posting,
    }, isTouch);
    // VIL-2: the village screen (Solo stands still while it is open; LAN: the time runs, see sim/villages.ts).
    this.sea.announce = new Announce(this.sea);
    this.sea.villageScreen = new VillageScreen(this.sea, isTouch, {
      posting: this.sea.settings.posting,
      sfx: (key, loudness, pan) => this.sea.sounds.playUi(key, loudness, pan, key.startsWith('bs-cry') ? 0 : 120),
      onAttack: (men, means, mind, how) => {
        this.sea.sim.queueCommand({ type: 'villageAttack', shipId: this.sea.myId, men, means, mind, ...how });
        this.sea.decisionPending = true;
      },
      onSiege: (on) => {
        this.sea.sim.queueCommand({ type: 'villageSiege', shipId: this.sea.myId, on });
        this.sea.decisionPending = true;
      },
      onBlock: (on) => {
        this.sea.sim.queueCommand({ type: 'villageBlock', shipId: this.sea.myId, on });
        this.sea.decisionPending = true;
      },
      onSortie: (villageId) => this.sea.sim.queueCommand({ type: 'villageSortie', shipId: this.sea.myId, villageId }),
      onSpies: (villageId) => this.sea.sim.queueCommand({ type: 'villageCounter', shipId: this.sea.myId, villageId }),
      onRound: (style, help, citadel, mind, block) => {
        this.sea.sim.queueCommand({ type: 'villageRound', shipId: this.sea.myId, style, help, citadel, mind, ...(block ? { block } : {}) });
        this.sea.decisionPending = true;
      },
      onDeed: (deed, road) => {
        this.sea.sim.queueCommand({ type: 'villageDeed', shipId: this.sea.myId, deed, road });
        this.sea.decisionPending = true;
      },
      onWithdraw: (mind) => {
        this.sea.sim.queueCommand({ type: 'villageWithdraw', shipId: this.sea.myId, mind });
        this.sea.decisionPending = true;
      },
      onCrew: (ashore) => {
        this.sea.sim.queueCommand({ type: 'villageCrew', shipId: this.sea.myId, ashore });
        this.sea.decisionPending = true;
      },
      onDone: () => {
        this.sea.sim.queueCommand({ type: 'villageLeave', shipId: this.sea.myId });
        this.sea.decisionPending = true;
      },
      onWatch: (villageId, watch) => {
        this.sea.settings.posting.watch = watch;
        this.sea.sim.queueCommand({ type: 'villageWatch', shipId: this.sea.myId, villageId, watch });
        this.sea.decisionPending = true;
      },
      onArms: (villageId, arms) => {
        this.sea.settings.posting.arms = arms;
        this.sea.sim.queueCommand({ type: 'villageArms', shipId: this.sea.myId, villageId, arms });
        this.sea.decisionPending = true;
      },
      // LAN-4: the captain on the walls
      onCommand: (villageId, on) => this.sea.sim.queueCommand({ type: 'villageCommand', shipId: this.sea.myId, villageId, on }),
      onPosts: (villageId, men) => this.sea.sim.queueCommand({ type: 'villagePosts', shipId: this.sea.myId, villageId, men }),
      onTrick: (villageId, trick) => this.sea.sim.queueCommand({ type: 'villageTrick', shipId: this.sea.myId, villageId, trick }),
      onHelp: (villageId, men) => this.sea.sim.queueCommand({ type: 'villageHelp', shipId: this.sea.myId, villageId, men }),
      onDefend: (villageId, style) => this.sea.sim.queueCommand({ type: 'villageDefend', shipId: this.sea.myId, villageId, style }),
      onAnswer: (villageId, accept) => this.sea.sim.queueCommand({ type: 'villageAnswer', shipId: this.sea.myId, villageId, accept }),
    });
    // VB-1d: somebody attacks your village while you sail.
    this.squadPlate = new SquadPlate(this.sea);
    this.defenceCard = new DefenceCard(this.sea, {
      onWatch: (villageId, watch) => this.sea.sim.queueCommand({ type: 'villageWatch', shipId: this.sea.myId, villageId, watch }),
      onArms: (villageId, arms) => this.sea.sim.queueCommand({ type: 'villageArms', shipId: this.sea.myId, villageId, arms }),
      onAnswer: (villageId, accept) => this.sea.sim.queueCommand({ type: 'villageAnswer', shipId: this.sea.myId, villageId, accept }),
      onCommand: (villageId) => this.sea.sim.queueCommand({ type: 'villageCommand', shipId: this.sea.myId, villageId, on: true }),
    });
  }

  /** The full-screen fights (a boarding, a village) and the plates that make way for them. */
  stepFights(f: OwnFrame): void {
    const { seconds, myShip } = f;
    this.sea.boardScreen.update(this.sea.sim.world, seconds);
    this.sea.announce.update(seconds);
    if (!this.sea.arena) {
      const away = this.sea.boardScreen.isOpen();
      const gone = away || this.sea.ended; // AU2-1a: END GAME in the pause over a siege: the verdict must not lie under the village
      this.sea.villageScreen.update(gone ? null : homeView(this.sea.sim.world, this.sea.myId), gone ? null : assaultView(this.sea.sim.world, this.sea.myId), gone ? null : wallsView(this.sea.sim.world, this.sea.myId), seconds, this.sea.lan.lanOn());
      const danger = this.sea.lan.lanOn() && !away ? defenceView(this.sea.sim.world, this.sea.myId) : null;
      if (danger?.canCommand && homeView(this.sea.sim.world, this.sea.myId)?.villageId === danger.villageId && this.wallsAsked !== `${danger.villageId}-${danger.attackerId}`) {
        // LAN-4: you stand in your village when their boats come: the garrison window turns into the defence (once for each attacker)
        this.wallsAsked = `${danger.villageId}-${danger.attackerId}`;
        this.sea.sim.queueCommand({ type: 'villageCommand', shipId: this.sea.myId, villageId: danger.villageId, on: true });
      }
      const covered = away || this.sea.arena || !this.sea.started || this.sea.paused || this.sea.ended || this.sea.villageScreen.isOpen() || this.sea.windows.any('chart', 'port', 'house', 'list', 'ship', 'banner');
      this.sea.woundBar.update(covered || this.sea.arena ? null : woundRow(myShip, hudLayout(this.sea.scale.width, this.sea.scale.height, this.sea.touch !== null, this.sea.hud.isShipOpen()), this.sea.touch !== null), this.sea.time.now / 1000);
      this.squadPlate.update(covered || myShip.sunk || this.sea.mapBigUntil > this.sea.time.now ? [] : matePlates(this.sea.sim.world, myShip, hudLayout(this.sea.scale.width, this.sea.scale.height, this.sea.touch !== null, this.sea.hud.isShipOpen()), this.sea.touch !== null)); // CR-4a
      this.sea.stepHelmPad(myShip, covered);
      this.defenceCard.update(covered ? null : defenceView(this.sea.sim.world, this.sea.myId), this.sea.scale.width, this.sea.scale.height);
    }
    const fight = this.fightWindow();
    this.sea.screenFit.setFight(fight); // UI-11
    if (fight !== this.pauseOverFight) {
      this.pauseOverFight = fight;
      this.sea.pauseMenu.raise(fight); // AU2-1a
      if (this.sea.paused) this.sea.showPauseMenu();
    }
    this.sea.panel.setShown(!this.sea.windows.any('fight'));
    this.sea.lan.lanTools?.setShown(!this.sea.windows.any('fight'), this.sea.touch === null || !!this.sea.arena);
  }

  /** M4e-3: open the boarding screen when your own grapple holds (a struck ship is taken at once and opens nothing). */
  openBoardingScreen(): void {
    if (this.sea.boardScreen.isOpen()) return;
    const world = this.sea.sim.world;
    const b = boardingOf(world, this.sea.myId);
    if (!b) return;
    const attacking = b.attackerId === this.sea.myId;
    const me = this.sea.ship(this.sea.myId);
    const foe = this.sea.ship(attacking ? b.defenderId : b.attackerId);
    if (!me || !foe) return;
    this.sea.boardScreen.open(world, me, foe, { a: me.nation ?? 'pirates', d: this.sea.sim.world.bots.some((b) => b.renegade && b.shipId === foe.id) && (foe.nation === 'pirates') ? 'renegade' : shownNation(foe, 0, 0) ?? 'pirates' }, attacking ? 'attack' : 'defence');
  }

  /** M4-4: the player's choice in the plunder window. The sea waits meanwhile, so one step is let through to carry the command out. */
  decide(choice: PrizeChoice): void {
    const me = this.sea.ship(this.sea.myId);
    const prize = this.sea.ship(prizeWindowOf(this.sea.sim.world, this.sea.myId)?.prizeId ?? -1);
    if (me && prize) this.sea.choiceNote = makeChoiceNote(me, prize, choice, isHuman(this.sea.sim.world, prize.id));
    this.sea.sim.queueCommand({ type: 'prizeDecision', shipId: this.sea.myId, prizeId: prizeWindowOf(this.sea.sim.world, this.sea.myId)?.prizeId ?? -1, choice });
    this.sea.decisionPending = true;
  }

  /** M4-4: G or the BOARD button: grapple the nearest enemy when the rules allow (the hint says what is missing). */
  /** The button under the ship: a grapple that would hold comes first, then the boats of a ship aground, then what to do to board. */
  actionHint(world: World, me: ShipState | undefined): BoardHint | null {
    const board = this.boardOrLand(world, me);
    return board?.reason === 'ok' ? board : (agroundHint(world, me, this.sea.touch !== null) ?? board);
  }

  /** LAN-4: an enemy near the pier but out of the grapple's reach does not keep your boats from the village (its captain may lie there himself). */
  private boardOrLand(world: World, me: ShipState | undefined): BoardHint | null {
    const board = boardHint(world, me, this.sea.touch !== null);
    return board && board.reason !== 'ok' && villageHint(world, me, this.sea.touch !== null)?.reason === 'ok' ? null : board;
  }

  boardPlayer(): void {
    const me = this.sea.ship(this.sea.myId);
    const hint = this.boardOrLand(this.sea.sim.world, me);
    if (hint?.reason === 'ok') this.sea.sim.queueCommand({ type: 'board', shipId: this.sea.myId, targetId: hint.targetId });
    else if (agroundHint(this.sea.sim.world, me, this.sea.touch !== null)?.reason === 'ok') this.sea.sim.queueCommand({ type: 'callBoats', shipId: this.sea.myId }); // AG-1
    else if (!hint) {
      // LS-4: a map's landing (or the wreck) at hand: dig
      const dh = digBoardHint(this.sea.sim.world, me, this.sea.touch !== null);
      if (dh?.reason === 'ok') {
        this.sea.sim.queueCommand({ type: 'dig', shipId: this.sea.myId });
        return;
      }
      // VIL-2: no ship to board: land the boats at the village whose pier is near
      const village = hintVillageId(villageHint(this.sea.sim.world, me, this.sea.touch !== null));
      if (village !== undefined && villageHint(this.sea.sim.world, me, this.sea.touch !== null)?.reason === 'ok') {
        this.sea.sim.queueCommand({ type: 'villageLand', shipId: this.sea.myId, villageId: village });
        this.sea.decisionPending = true;
      }
    }
  }
  private pauseOverFight = false; // AU2-1a: the pause window lies over a fight's window

  /** SET-1: a village just taken gets the guard and the arms you like (HOME screen; AUTO needs no order). */
  postAsUsual(villageId: number): void {
    const p = this.sea.settings.posting;
    if (p.watch !== 'auto') this.sea.sim.queueCommand({ type: 'villageWatch', shipId: this.sea.myId, villageId, watch: p.watch });
    if (p.arms !== 'auto') this.sea.sim.queueCommand({ type: 'villageArms', shipId: this.sea.myId, villageId, arms: p.arms });
    this.sea.decisionPending = true;
  }

  /** The window of a boarding or of a village is open: it covers the whole screen. */
  fightWindow(): boolean {
    return this.sea.windows.any('fight');
  }
}
