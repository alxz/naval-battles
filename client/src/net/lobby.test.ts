import { describe, expect, it } from 'vitest';
import { NET } from '../sim/data';
import { Lobby } from './lobby';
import { parseClientMessage, parseHostMessage } from './protocol';

describe('Lobby (MP-4)', () => {
  it('lets people in, keeps the order and names the first one the leader', () => {
    const lobby = new Lobby();
    expect(lobby.add(1, 'ANNA')).toEqual({ ok: true });
    expect(lobby.add(2, 'BOB')).toEqual({ ok: true });
    expect(lobby.names()).toEqual(['ANNA', 'BOB']);
    expect(lobby.leader()?.name).toBe('ANNA');
    expect(lobby.canStart(1)).toBe(true);
    expect(lobby.canStart(2)).toBe(false);
    expect(lobby.canStart(99)).toBe(false);
  });

  it('hands the lead on when the leader goes', () => {
    const lobby = new Lobby();
    lobby.add(1, 'ANNA');
    lobby.add(2, 'BOB');
    expect(lobby.remove(1)).toBe(true);
    expect(lobby.remove(1)).toBe(false);
    expect(lobby.leader()?.name).toBe('BOB');
    expect(lobby.canStart(2)).toBe(true);
  });

  it('lets a person come again on a new connection and keep his place (a reloaded page)', () => {
    const lobby = new Lobby();
    lobby.add(1, 'ANNA');
    lobby.add(2, 'BOB');
    expect(lobby.idOf('ANNA')).toBe(1);
    expect(lobby.takeOver('ANNA', 9)).toBe(1);
    expect(lobby.leader()?.id).toBe(9); // still the first
    expect(lobby.canStart(9)).toBe(true);
    expect(lobby.canStart(1)).toBe(false);
    expect(lobby.remove(1)).toBe(false); // the old connection closes late: nothing happens
    expect(lobby.names()).toEqual(['ANNA', 'BOB']);
    expect(lobby.takeOver('NOBODY', 5)).toBeUndefined();
  });

  it('refuses a used name, a second entry of one connection and a full lobby', () => {
    const lobby = new Lobby();
    lobby.add(1, 'ANNA');
    expect(lobby.add(2, 'ANNA')).toEqual({ ok: false, reason: 'the name ANNA is in use' });
    expect(lobby.add(1, 'OTHER')).toEqual({ ok: false, reason: 'already in the lobby' });
    for (let i = 2; i <= NET.maxHumans; i++) expect(lobby.add(i, `C${i}`).ok).toBe(true);
    const full = lobby.add(99, 'LATE');
    expect(full.ok).toBe(false);
    expect(lobby.size).toBe(NET.maxHumans);
  });

  it('empties at the start and can take people back for a new sea', () => {
    const lobby = new Lobby();
    lobby.add(1, 'ANNA');
    lobby.add(2, 'BOB');
    const all = lobby.takeAll();
    expect(all.map((m) => m.name)).toEqual(['ANNA', 'BOB']);
    expect(lobby.size).toBe(0);
    lobby.putBack(all);
    expect(lobby.names()).toEqual(['ANNA', 'BOB']);
  });

  it('reads the start message and the lobby message', () => {
    expect(parseClientMessage('{"t":"start"}')).toEqual({ ok: true, message: { t: 'start' } });
    const text = JSON.stringify({ t: 'lobby', players: ['ANNA'], leader: 'ANNA', you: 'ANNA', max: 4, seed: 1, side: 'pirate' });
    expect(parseHostMessage(text)?.t).toBe('lobby');
  });

  it('reads the side message and refuses a word that is not a side', () => {
    expect(parseClientMessage(JSON.stringify({ t: 'side', choice: 'france' }))).toEqual({ ok: true, message: { t: 'side', choice: 'france' } });
    expect(parseClientMessage(JSON.stringify({ t: 'side', choice: 'netherlands' })).ok).toBe(false);
    expect(parseClientMessage(JSON.stringify({ t: 'side' })).ok).toBe(false);
  });
});
