// Round results: ranking, the advancement cutoff, ties at the boundary and manual overrides.

import type { GameState, RoundResults, ScoreRound } from '../types';
import { type Effects, fail, getPlayer } from './core';
import { computeScores, rankingScore } from './scores';

/**
 * Rank `eligible` (already in tie-break-neutral order, e.g. join or decipher order) by score
 * and find who advances. With fewer players than `slots + 1`, the elimination step is skipped.
 */
export function computeCutoff(
  eligible: { id: string; score: number }[],
  slots: number,
  round: ScoreRound,
): RoundResults {
  const ranking = [...eligible].sort((a, b) => b.score - a.score); // stable: keeps input order on ties
  const ids = ranking.map((r) => r.id);
  const base: RoundResults = {
    round,
    slots,
    ranking: ids,
    sure: [],
    tied: [],
    tieSlots: 0,
    tieWinners: null,
    override: null,
    skipped: false,
    revealed: false,
  };
  if (ranking.length <= slots) return { ...base, sure: ids, skipped: true };

  const boundary = ranking[slots - 1]!.score;
  const sure = ranking.filter((r) => r.score > boundary).map((r) => r.id);
  const tied = ranking.filter((r) => r.score === boundary).map((r) => r.id);
  const tieSlots = slots - sure.length;
  if (tied.length === tieSlots) return { ...base, sure: [...sure, ...tied] };
  return { ...base, sure, tied, tieSlots };
}

export function tieUnresolved(res: RoundResults): boolean {
  return !res.override && res.tied.length > 0 && !res.tieWinners;
}

/** Players who advance, in ranking order. */
export function advancingIds(res: RoundResults): string[] {
  if (res.override) return res.ranking.filter((id) => res.override!.includes(id));
  if (res.skipped) return [...res.ranking];
  const winners = res.tieWinners ?? [];
  // Tie-break winners first among the tied, in the order they won.
  return [...res.sure, ...winners.filter((id) => !res.sure.includes(id))];
}

/** Eligible players for a round's ranking, in a stable tie order. */
export function eligibleFor(state: GameState, round: ScoreRound): string[] {
  const active = state.players.filter((p) => p.status === 'active').map((p) => p.id);
  if (round === 'r1') return active;
  if (round === 'r2') {
    const order = state.decipher.order ?? state.rankings.r1 ?? [];
    return [...order.filter((id) => active.includes(id)), ...active.filter((id) => !order.includes(id))];
  }
  return state.r3.finalists.filter((id) => active.includes(id));
}

export function buildResults(state: GameState, round: ScoreRound): RoundResults {
  const scores = computeScores(state);
  const carry = state.settings.carryScoresBetweenRounds;
  const eligible = eligibleFor(state, round).map((id) => ({
    id,
    score: rankingScore(scores[id] ?? { r1: 0, r2: 0, r3: 0 }, round, carry),
  }));
  const slots = round === 'r1' ? state.settings.r1Advance : round === 'r2' ? state.settings.r2Advance : 1;
  const res = computeCutoff(eligible, slots, round);
  state.rankings[round] = res.ranking;
  return res;
}

/** Recompute results (e.g. after a score correction) while keeping a manual override. */
export function refreshResults(state: GameState): void {
  const old = state.results;
  if (!old || old.revealed) return;
  const fresh = buildResults(state, old.round);
  const sameTie = fresh.tied.join() === old.tied.join() && fresh.tieSlots === old.tieSlots;
  fresh.override = old.override;
  fresh.tieWinners = sameTie ? old.tieWinners : null;
  state.results = fresh;
}

/** Apply advancement: everyone eligible who doesn't advance is eliminated. */
export function revealAdvancement(state: GameState, fx: Effects): void {
  const res = state.results;
  if (!res) fail('errors.notAvailable');
  if (tieUnresolved(res)) fail('errors.tieUnresolved');
  const advancing = advancingIds(res);
  if (res.round !== 'r3') {
    for (const id of res.ranking) {
      const p = state.players.find((x) => x.id === id);
      if (p && p.status === 'active' && !advancing.includes(id)) {
        p.status = 'eliminated';
        p.eliminatedAfter = res.round;
      }
    }
  }
  // Keep the ranking consistent with the final advancement.
  state.rankings[res.round] = [...advancing, ...res.ranking.filter((id) => !advancing.includes(id))];
  res.revealed = true;
  fx.cues.push({ name: 'reveal' });
}

/** Manual advancement override (before the reveal), or a direct status change otherwise. */
export function setAdvance(state: GameState, fx: Effects, playerId: string, advance: boolean): void {
  const player = getPlayer(state, playerId);
  if (player.status === 'kicked') fail('errors.playerNotFound');
  const res = state.results;
  const inResults = res && !res.revealed && state.phase === `${res.round.toUpperCase()}_RESULTS`;
  if (res && inResults) {
    const current = new Set(res.override ?? advancingIds(res));
    if (advance) current.add(playerId);
    else current.delete(playerId);
    res.override = res.ranking.filter((id) => current.has(id));
  } else {
    player.status = advance ? 'active' : 'eliminated';
    player.eliminatedAfter = advance ? null : currentRound(state);
  }
  fx.log.push({ type: 'setAdvance', payload: { playerId, advance } });
}

export function currentRound(state: GameState): ScoreRound {
  const p = state.phase;
  if (p.startsWith('R3') || p === 'WINNER') return 'r3';
  if (p.startsWith('R2')) return 'r2';
  if (p.startsWith('TIEBREAK')) return state.tiebreak?.round ?? 'r1';
  return 'r1';
}

/** Final standings: the winner, then finalists, then R2 and R1 players by their rounds. */
export function computeStandings(state: GameState): string[] {
  const out: string[] = [];
  const add = (ids: readonly string[] | undefined) => {
    for (const id of ids ?? []) if (!out.includes(id)) out.push(id);
  };
  if (state.results?.round === 'r3') add(advancingIds(state.results));
  add(state.rankings.r3);
  add(state.rankings.r2);
  add(state.rankings.r1);
  add(state.players.map((p) => p.id));
  const kicked = new Set(state.players.filter((p) => p.status === 'kicked').map((p) => p.id));
  return out.filter((id) => !kicked.has(id));
}
