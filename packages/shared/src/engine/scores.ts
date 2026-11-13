import type { GameState, ScoreRound, Scores } from '../types';

/**
 * Scores are derived, never stored: R1 from revealed answers, R2 from marks, R3 from
 * captured cells and the line bonus, plus admin adjustments. Re-grading or undoing a
 * mark therefore recomputes everything automatically.
 */
export function computeScores(state: GameState): Record<string, Scores> {
  const scores: Record<string, Scores> = {};
  for (const p of state.players) scores[p.id] = { r1: 0, r2: 0, r3: 0 };

  for (const qid of state.r1.revealed) {
    const q = state.content.questions[qid];
    if (!q) continue;
    for (const [pid, answer] of Object.entries(state.r1.answers[qid] ?? {})) {
      const s = scores[pid];
      if (s && answer.choice === q.correctIndex) s.r1 += 1;
    }
  }

  for (const mark of state.r2.marks) {
    const s = scores[mark.playerId];
    if (s && mark.result === 'correct') s.r2 += 1;
  }

  for (const cell of state.r3.cells) {
    const s = cell.owner ? scores[cell.owner] : undefined;
    if (s) s.r3 += cell.points;
  }
  if (state.r3.bonus) {
    const s = scores[state.r3.bonus.playerId];
    if (s) s.r3 += state.settings.r3LineBonus;
  }

  for (const round of ['r1', 'r2', 'r3'] as const) {
    for (const [pid, delta] of Object.entries(state.adjustments[round])) {
      const s = scores[pid];
      if (s) s[round] += delta;
    }
  }
  return scores;
}

/** Score used to rank a round: the round's own score, or cumulative if carrying scores. */
export function rankingScore(scores: Scores, round: ScoreRound, carry: boolean): number {
  if (!carry) return scores[round];
  if (round === 'r1') return scores.r1;
  if (round === 'r2') return scores.r1 + scores.r2;
  return scores.r1 + scores.r2 + scores.r3;
}
