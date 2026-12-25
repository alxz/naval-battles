// MP-4 (D107): what the lobby panel says, from the state of the connection. Pure: no DOM, no Phaser (scenes/LobbyPanel.ts draws it).

import { choiceLabel } from '../net/sideChoice';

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
  /** MP-6: the side the leader has chosen (spain, france, england, pirate), or '' before the host has said. */
  choice?: string;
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
  action: LobbyAction;
  actionLabel: string;
  /** MP-6: the side button: its text, and whether the leader may press it (null: no button). */
  sideButton: { label: string; canChange: boolean } | null;
}

export function lobbyView(i: LobbyViewInput): LobbyView {
  const none: LobbyView = { heading: 'LAN GAME', lines: [], roster: [], askName: false, action: null, actionLabel: '', sideButton: null };
  if (i.status === 'idle') return { ...none, lines: [`HOST ${i.host}`, 'YOUR CAPTAIN NAME:'], askName: true, action: 'join', actionLabel: 'JOIN' };
  if (i.status === 'connecting') return { ...none, lines: [`CONNECTING TO ${i.host}...`] };
  if (i.status === 'rejected') return { ...none, heading: 'THE HOST SAYS NO', lines: [i.reason.toUpperCase(), 'TRY ANOTHER NAME:'], askName: true, action: 'retry', actionLabel: 'TRY AGAIN' };
  if (i.status === 'closed') return { ...none, heading: 'NO CONNECTION', lines: [`THE HOST ${i.host} DOES NOT ANSWER`], askName: true, action: 'retry', actionLabel: 'TRY AGAIN' };
  if (i.status === 'joined') return { ...none, lines: ['SAILING...'] };
  // The lobby itself.
  const roster = i.players.map((p) => `${p === i.leader ? '* ' : '  '}${p}${p === i.name ? '  (YOU)' : ''}`);
  const iLead = i.name !== '' && i.name === i.leader;
  const lines = [`CAPTAINS ${i.players.length} OF ${i.max}`];
  if (!iLead) lines.push(`WAITING FOR ${i.leader} TO START`);
  else if (i.players.length < 2) lines.push('YOU CAN START NOW, OR WAIT FOR MORE');
  else lines.push('PRESS START WHEN ALL ARE HERE');
  if (i.choice === 'renegade') lines.push('RIVALS: EACH CAPTAIN FOR HIMSELF'); // LAN-2
  if (i.reason !== '') lines.push(i.reason.toUpperCase());
  const sideButton = i.choice ? { label: `SIDE: ${choiceLabel(i.choice)}${iLead ? ' (TAP TO CHANGE)' : ''}`, canChange: iLead } : null;
  return { heading: 'LAN LOBBY', lines, roster, askName: false, action: iLead ? 'start' : null, actionLabel: 'START', sideButton };
}
