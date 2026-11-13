import type { PublicPlayer, PublicState, ScoreRound } from '@smartest/shared';

/** The round a phase belongs to (for showing the matching score). */
export function roundOfPhase(state: Pick<PublicState, 'phase' | 'tiebreak' | 'results'>): ScoreRound {
  const p = state.phase;
  if (p.startsWith('TIEBREAK')) return state.tiebreak?.round ?? 'r1';
  if (p.startsWith('R3') || p === 'WINNER') return 'r3';
  if (p.startsWith('R2')) return 'r2';
  if (p.startsWith('R1') || p.startsWith('DECIPHER')) return 'r1';
  return state.results?.round ?? 'r1';
}

export function playerById(state: Pick<PublicState, 'players'>, id: string | null | undefined): PublicPlayer | undefined {
  return id ? state.players.find((p) => p.id === id) : undefined;
}

/** Score used for ranking in a round (cumulative when scores carry over). */
export function roundScore(p: PublicPlayer, round: ScoreRound): number {
  return p.scores[round];
}

export const PLAYER_HEX = {
  red: '#FF3B3B',
  yellow: '#FFC93C',
  blue: '#3BA7FF',
  green: '#3BFF8A',
} as const;
