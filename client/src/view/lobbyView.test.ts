import { describe, expect, it } from 'vitest';
import { lobbyView } from './lobbyView';
import type { LobbyViewInput } from './lobbyView';

const base: LobbyViewInput = { status: 'lobby', name: 'ANNA', players: ['ANNA', 'BOB'], leader: 'ANNA', max: 4, reason: '', host: '192.168.0.208:4200' };

describe('lobbyView (MP-4)', () => {
  it('asks for a name first and again after a refusal', () => {
    const idle = lobbyView({ ...base, status: 'idle', name: '', players: [] });
    expect(idle.askName).toBe(true);
    expect(idle.action).toBe('join');
    const no = lobbyView({ ...base, status: 'rejected', reason: 'the name ANNA is in use' });
    expect(no.askName).toBe(true);
    expect(no.lines[0]).toBe('THE NAME ANNA IS IN USE');
    expect(lobbyView({ ...base, status: 'closed' }).action).toBe('retry');
    expect(lobbyView({ ...base, status: 'connecting' }).action).toBeNull();
  });

  it('gives START only to the leader and marks the leader and you', () => {
    const lead = lobbyView(base);
    expect(lead.action).toBe('start');
    expect(lead.roster).toEqual(['* ANNA (YOU)', '  BOB']);
    const other = lobbyView({ ...base, name: 'BOB' });
    expect(other.action).toBeNull();
    expect(other.lines.join(' ')).toContain('WAITING FOR ANNA');
    expect(other.roster[1]).toBe('  BOB (YOU)');
  });

  it('LAN-3: everybody has the five sides, his own is lit; the roster and two lines tell who is with him and who against him', () => {
    const people = [{ name: 'ANNA', choice: 'spain' }, { name: 'BOB', choice: 'france' }, { name: 'CLEO', choice: 'spain' }] as const;
    const v = lobbyView({ ...base, players: ['ANNA', 'BOB', 'CLEO'], choice: 'spain', people });
    expect(v.sides.map((s) => s.label)).toEqual(['SPAIN', 'FRANCE', 'ENGLAND', 'JOLLY ROGER', 'BLOODY FLAG']);
    expect(v.chosen).toBe('SPAIN');
    expect(lobbyView({ ...base, choice: 'pirate', people }).chosen).toBe('PIRATES');
    expect(v.sides.filter((s) => s.on).map((s) => s.choice)).toEqual(['spain']);
    expect(v.roster).toEqual(['* ANNA (YOU): SPAIN', '  BOB: FRANCE', '  CLEO: SPAIN']);
    expect(v.relation).toEqual({ friends: 'CLEO', foes: 'BOB' });
    expect(lobbyView({ ...base, name: 'BOB', choice: 'france', people }).sides.length).toBe(5);
    expect(lobbyView({ ...base }).sides).toEqual([]);
  });

  it('LAN-3: into a running game: choose a side, then SET SAIL, without the leader', () => {
    const v = lobbyView({ ...base, name: 'BOB', players: ['BOB'], leader: 'BOB', choice: 'england', running: true, people: [{ name: 'ANNA', choice: 'england', aboard: true }, { name: 'BOB', choice: 'england' }] });
    expect(v.lines[0]).toBe('THE GAME IS ON: CHOOSE YOUR FLAG');
    expect([v.action, v.actionLabel]).toEqual(['start', 'SET SAIL']);
    expect(v.roster[0]).toBe('  ANNA: ENGLAND');
    expect(v.relation!.friends).toBe('ANNA');
  });

  it('shows a refusal of the start in the lobby', () => {
    expect(lobbyView({ ...base, name: 'BOB', reason: 'only ANNA may start' }).lines.join(' ')).toContain('ONLY ANNA MAY START');
  });
});
