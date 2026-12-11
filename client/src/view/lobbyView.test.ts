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
    expect(lead.roster).toEqual(['* ANNA  (YOU)', '  BOB']);
    const other = lobbyView({ ...base, name: 'BOB' });
    expect(other.action).toBeNull();
    expect(other.lines.join(' ')).toContain('WAITING FOR ANNA');
    expect(other.roster[1]).toBe('  BOB  (YOU)');
  });

  it('shows the side: the leader may change it, the others only see it', () => {
    const lead = lobbyView({ ...base, choice: 'spain' });
    expect(lead.sideButton).toEqual({ label: 'SIDE: SPANISH NAVY (TAP TO CHANGE)', canChange: true });
    const other = lobbyView({ ...base, name: 'BOB', choice: 'pirate' });
    expect(other.sideButton).toEqual({ label: 'SIDE: PIRATES', canChange: false });
    expect(lobbyView({ ...base }).sideButton).toBeNull();
  });

  it('shows a refusal of the start in the lobby', () => {
    expect(lobbyView({ ...base, name: 'BOB', reason: 'only ANNA may start' }).lines.join(' ')).toContain('ONLY ANNA MAY START');
  });
});
