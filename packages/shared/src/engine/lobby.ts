import { AVATARS } from '../constants';
import type { GameState } from '../types';
import { type Effects, fail, getPlayer } from './core';

const sameName = (a: string, b: string) =>
  a.normalize('NFC').toLocaleLowerCase() === b.normalize('NFC').toLocaleLowerCase();

export function assertNameFree(state: GameState, name: string, exceptId?: string): void {
  const taken = state.players.some((p) => p.id !== exceptId && p.status !== 'kicked' && sameName(p.name, name));
  if (taken) fail('errors.nameTaken');
}

export function joinPlayer(
  state: GameState,
  fx: Effects,
  playerId: string,
  name: string,
  avatar: string,
  now: number,
): void {
  if (state.phase !== 'LOBBY') fail('errors.joinClosed');
  const seated = state.players.filter((p) => p.status !== 'kicked');
  if (seated.length >= state.settings.maxPlayers) fail('errors.gameFull');
  assertNameFree(state, name);
  const validAvatar = (AVATARS as readonly string[]).includes(avatar) ? avatar : AVATARS[0];
  state.players.push({ id: playerId, name, avatar: validAvatar, joinedAt: now, status: 'active', eliminatedAfter: null });
  fx.cues.push({ name: 'join', playerId });
}

export function kickPlayer(state: GameState, fx: Effects, playerId: string): void {
  const player = getPlayer(state, playerId);
  if (state.phase === 'LOBBY') {
    state.players = state.players.filter((p) => p.id !== playerId);
  } else {
    player.status = 'kicked';
  }
  fx.log.push({ type: 'kick', payload: { playerId, name: player.name } });
}

export function renamePlayer(state: GameState, fx: Effects, playerId: string, name: string): void {
  const player = getPlayer(state, playerId);
  assertNameFree(state, name, playerId);
  fx.log.push({ type: 'rename', payload: { playerId, from: player.name, to: name } });
  player.name = name;
}
