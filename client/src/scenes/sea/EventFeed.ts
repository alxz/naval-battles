import { GOAL_FLASH_S, noteGoalEvent } from '../../view/goalEvents';
import type { SimEvent } from '../../sim/types';
import { PORTS } from '../../sim/port';
import { rumoursOf } from '../../sim/tavern';
import { worldSeconds } from '../../sim/time';
import { countEvent } from '../../view/battleCounters';
import { directionFrame } from '../../view/shipFrame';
import { newsOf, type News, type Show } from '../../view/eventNews';
import { forgetShip } from '../../view/roster';
import { rumourText } from '../../view/tavern';
import viewJson from '../../data/view.json';
import type { SeaScene } from '../SeaScene';

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'sim' | 'myId' | 'counters' | 'rosterMemory' | 'dangerUntil' | 'boardScreen' | 'villageScreen' | 'mythView' | 'hydraView' | 'goals' | 'ship' |
  'houses' | 'fights' | 'side' | 'messageLog' | 'session' | 'boardToast' | 'time' | 'say' | 'pendingToast' | 'openCard' | 'mysticCard' | 'roster' |
  'jobCard' | 'textures' | 'legendCard' | 'openLegendStory' | 'sounds'
>;

/**
 * AU2-5: the events of the last steps reach your captain: counters, goal, messages, parchments, cards, bells.
 * WHAT is said stands in `view/eventNews.ts` (with tests); this part only shows it. The arena has no captain and does not come here.
 */
export class EventFeed {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  take(events: readonly SimEvent[]): void {
    for (const e of events) this.one(e);
  }

  private one(e: SimEvent): void {
    const sea = this.sea;
    const { world } = sea.sim;
    const { myId } = sea;
    const now = worldSeconds(world);
    countEvent(sea.counters, e, myId);
    if (e.type === 'respawn') forgetShip(sea.rosterMemory, e.shipId); // LIFE-1: a new ship, a stranger
    if ((e.type === 'hit' && e.shipId === myId && e.byShipId !== myId) || (e.type === 'villageFired' && e.targetId === myId)) sea.dangerUntil = now + viewJson.screenMode.quietSeconds; // MOB-1: the guns come up
    sea.boardScreen.onEvent(e, myId);
    sea.villageScreen.onEvent(e, myId);
    sea.mythView.note(e);
    sea.hydraView.note(e);
    if (e.type === 'goalDone' || e.type === 'goalFailed') sea.goals.onGoalEvent(e);
    for (const news of newsOf(e, { world, myId, me: sea.ship(myId), villageOpen: sea.villageScreen.isOpen() })) this.tell(news, now);
    if (e.type === 'helm' && e.shipId === myId && (e.what === 'alarm' || e.what === 'evade' || e.what === 'attack' || e.what === 'alongside')) this.bell(e.what === 'alarm' ? 3 : 1); // SO-1: three strokes for the alarm, one for bearing away
    if (e.type === 'rumourBought' && e.shipId === myId) {
      const r = rumoursOf(world, myId).find((q) => q.id === e.rumourId); // TAV-1: the scroll in the tavern
      if (r) sea.houses.tavern.tell(rumourText(world, r, PORTS));
    }
    if (e.type === 'villageStormed' && e.won && e.shipId === myId) sea.fights.postAsUsual(e.villageId);
    if (sea.goals.goal && noteGoalEvent(sea.goals.goal, e, world, myId, sea.side === 'renegade')) sea.goals.goalFlashUntil = now + GOAL_FLASH_S;
  }

  private tell(news: News, atSeconds: number): void {
    const { title, line, good } = news;
    if (!news.unlisted) this.sea.messageLog.add({ atSeconds, title, line, good });
    if (news.log !== undefined) this.sea.session.battleLog.add(atSeconds, news.log);
    if (news.show) this.show(news.show, { title, line, good });
  }

  private show(how: Show, words: { title: string; line: string; good: boolean }): void {
    const sea = this.sea;
    switch (how.as) {
      case 'toast':
        sea.boardToast = { toast: words, until: sea.time.now + how.ms };
        break;
      case 'words':
        sea.say(words.title, words.good, how.ms);
        break;
      case 'later':
        sea.pendingToast = words;
        break;
      case 'dutchman':
        this.dutchman(how.story, words);
        break;
      case 'mystic':
        sea.openCard(sea.mysticCard, { title: words.title, body: words.line, seconds: how.seconds, tall: true });
        break;
      case 'job':
        if (sea.roster.isExpanded()) return; // TAV-4: a job given up in GOALS needs no card over that window
        sea.openCard(sea.jobCard, { title: how.title, body: how.body, seconds: how.seconds });
        if (how.bell) this.bell(1, 300);
        break;
    }
  }

  /** LS-7: the lookout's call and the bosun's cry come on a card with her picture (the frame points her as she sails); without the picture a neon card. */
  private dutchman(story: boolean, words: { title: string; line: string }): void {
    const sea = this.sea;
    if (!sea.textures.exists('dutchman_32_1x')) return sea.openCard(sea.mysticCard, { title: words.title, body: words.line, seconds: 9, tall: true });
    const d = sea.sim.world.legends?.dutchman;
    const card = { tall: true, title: words.title, body: words.line, frame: d ? directionFrame(d.headingRad, 32) : 4 };
    sea.openCard(sea.legendCard, story ? { ...card, onTitle: () => sea.openLegendStory() } : card);
  }

  /** The ship's bell. */
  private bell(strokes: number, delayMs = 0): void {
    const mine = this.sea.ship(this.sea.myId);
    if (!mine) return;
    if (strokes === 1) return void this.sea.sounds.play('bell', mine.x, mine.y, mine, 400, 0.8, delayMs);
    for (let i = 0; i < strokes; i++) this.sea.time.delayedCall(i * 500, () => this.sea.sounds.play('bell', mine.x, mine.y, mine, 400, 0.8, 0));
  }
}
