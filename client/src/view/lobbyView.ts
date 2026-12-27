// MP-4 (D107): what the lobby panel says, from the state of the connection. Pure: no DOM, no Phaser (scenes/LobbyPanel.ts draws it).

import { CHOICE_WORDS, choicesFight, isSideChoice, SIDE_CHOICES } from '../net/sideChoice';
import type { SideChoice } from '../net/sideChoice';
import { FLAG_WORDS } from './bigFlags';

export type LobbyStatus = 'idle' | 'connecting' | 'lobby' | 'joined' | 'rejected' | 'closed';

export interface LobbyViewInput {
  status: LobbyStatus;
  /** My name as the host knows it (empty before the host has answered). */
  name: string;
  players: readonly string[];
  leader: string;
  max: number;
  /** Why the host said no, or the last refusal. */
  reason: string;
  /** "192.168.0.208:4200" */
  host: string;
  /** LAN-3: my own side, or '' before the host has said. */
  choice?: string;
  /** LAN-3: everybody with his side (`aboard`: he sails already). */
  people?: readonly { name: string; choice: SideChoice; aboard?: true }[];
  /** LAN-3: the game has begun: I choose a side and go aboard by myself. */
  running?: boolean;
  /** MOB-5: the host asks a guest from the internet for the invite code; a guest may not begin a new sea. */
  needInvite?: boolean;
  guest?: boolean;
}

export type LobbyAction = 'join' | 'start' | 'retry' | null;

export interface LobbyView {
  heading: string;
  /** Lines under the heading. */
  lines: string[];
  /** The player list, the leader first, marked. */
  roster: string[];
  /** The name box is shown (before joining and after a refusal). */
  askName: boolean;
  /** MOB-5: the box of the invite code is shown. */
  askInvite: boolean;
  /** MOB-5: the button NEW SEA (at home only). */
  newSea: boolean;
  action: LobbyAction;
  actionLabel: string;
  /** LAN-3: the buttons of the sides (empty: none), mine is `on`; and who is with me and who against me. */
  sides: { choice: SideChoice; label: string; on: boolean }[];
  /** The name of the side I have chosen, over the flags ('' : none yet). */
  chosen: string;
  relation: { friends: string; foes: string } | null;
}

export function lobbyView(i: LobbyViewInput): LobbyView {
  const none: LobbyView = { heading: 'LAN GAME', lines: [], roster: [], askName: false, askInvite: false, newSea: i.guest !== true && i.needInvite !== true, action: null, actionLabel: '', sides: [], chosen: '', relation: null };
  if (i.status === 'idle') return { ...none, lines: [`HOST ${i.host}`, 'YOUR CAPTAIN NAME:'], askName: true, action: 'join', actionLabel: 'JOIN' };
  if (i.status === 'connecting') return { ...none, lines: [`CONNECTING TO ${i.host}...`] };
  if (i.status === 'rejected' && i.needInvite) return { ...none, heading: 'INVITE CODE', lines: [i.reason.toUpperCase()], askName: true, askInvite: true, action: 'retry', actionLabel: 'JOIN' };
  if (i.status === 'rejected') return { ...none, heading: 'THE HOST SAYS NO', lines: [i.reason.toUpperCase(), 'TRY ANOTHER NAME:'], askName: true, action: 'retry', actionLabel: 'TRY AGAIN' };
  if (i.status === 'closed') return { ...none, heading: 'NO CONNECTION', lines: [`THE HOST ${i.host} DOES NOT ANSWER`], askName: true, action: 'retry', actionLabel: 'TRY AGAIN' };
  if (i.status === 'joined') return { ...none, lines: ['SAILING...'] };
  // The lobby itself.
  const mine = isSideChoice(i.choice) ? i.choice : null;
  const people = i.people && i.people.length > 0 ? i.people : i.players.map((name) => ({ name, choice: null }));
  const roster = people.map((p) => `${!i.running && p.name === i.leader ? '* ' : '  '}${p.name}${p.name === i.name ? ' (YOU)' : ''}${p.choice ? `: ${CHOICE_WORDS[p.choice]}` : ''}`);
  const iLead = i.name !== '' && i.name === i.leader;
  const lines = [i.running ? 'THE GAME IS ON: CHOOSE YOUR FLAG' : `CAPTAINS ${i.players.length} OF ${i.max}`];
  if (!i.running) {
    if (!iLead) lines.push(`WAITING FOR ${i.leader} TO START`);
    else if (i.players.length < 2) lines.push('YOU CAN START NOW, OR WAIT FOR MORE');
    else lines.push('PRESS START WHEN ALL ARE HERE');
  }
  if (i.reason !== '') lines.push(i.reason.toUpperCase());
  const others = people.filter((p) => p.name !== i.name);
  const names = (foe: boolean): string => others.filter((p) => mine && p.choice && choicesFight(mine, p.choice) === foe).map((p) => p.name).join(', ');
  return {
    heading: 'LAN LOBBY',
    lines,
    roster,
    askName: false,
    askInvite: false,
    newSea: i.guest !== true,
    action: i.running || iLead ? 'start' : null,
    actionLabel: i.running ? 'SET SAIL' : 'START',
    sides: mine ? SIDE_CHOICES.map((choice) => ({ choice, label: FLAG_WORDS[choice].under, on: choice === mine })) : [],
    chosen: mine ? FLAG_WORDS[mine].chosen : '',
    relation: mine ? { friends: names(false), foes: names(true) } : null,
  };
}
