import { describe, expect, it } from 'vitest';
import type { CardView } from './portCard';
import { PAGE_WORDS, portHead, portTiles } from './portTiles';

const tab = (id: CardView['tabs'][number]['id'], rows: CardView['tabs'][number]['rows'] = []): CardView['tabs'][number] => ({ id, label: id, rows });
const card = (more: Partial<CardView> = {}): CardView => ({ title: 'San Juan', nation: 'spain', ownerName: 'Spain', caption: '', tabs: [tab('overview'), tab('services'), tab('trade'), tab('board'), tab('news')], tavern: true, shipyard: true, ...more });
const of = (v: CardView, id: string) => portTiles(v).find((t) => t.id === id)!;

describe('MOB-3b: the squares of a port', () => {
  it('eight squares, one short word each, every page of the card has a way in', () => {
    const t = portTiles(card());
    expect(t).toHaveLength(8);
    for (const x of t) expect(x.word.length).toBeLessThanOrEqual(7);
    expect(t.flatMap((x) => (x.page ? [x.page] : [])).sort()).toEqual(['board', 'news', 'services', 'trade']);
    for (const x of t) if (x.page) expect(PAGE_WORDS[x.page]).toBeTruthy();
  });
  it('JOBS tells how many, and is pale when there are none', () => {
    expect(of(card(), 'jobs').on).toBe(false);
    const rows = [{ label: 'a', value: '', pay: 100 }, { label: 'b', value: '', pay: 50 }, { label: 'head', value: '', head: true }];
    const v = card({ tabs: [tab('board', rows)] });
    expect(of(v, 'jobs')).toMatchObject({ on: true, badge: '2' });
    expect(of(card({ boardActions: [{ id: 'abandon', label: 'ABANDON', enabled: true }] }), 'jobs')).toMatchObject({ on: true, badge: '!' });
  });
  it('CAPTAIN is for a career; a free point gives him a sign', () => {
    expect(of(card(), 'captain').on).toBe(false);
    expect(of(card({ captain: { star: true } }), 'captain')).toMatchObject({ on: true, badge: '!' });
  });
  it('the line over them: what the port is to you', () => {
    expect(portHead({ relation: 'enemy' })).toEqual({ words: 'ENEMY PORT', tone: 'bad' });
    expect(portHead({ relation: 'own', wanted: true }).words).toBe('YOU ARE WANTED');
    expect(portHead({}).words).toBe('THE PORT');
  });
});
