import { describe, expect, it } from 'vitest';
import { computeCutoff, advancingIds } from './results';
import { computeScores } from './scores';
import { Driver, prepareTestGame } from './testkit';

describe('computeCutoff', () => {
  const s = (pairs: [string, number][]) => pairs.map(([id, score]) => ({ id, score }));

  it('advances the top N without a tie', () => {
    const r = computeCutoff(s([['a', 5], ['b', 4], ['c', 3], ['d', 1]]), 2, 'r1');
    expect(r).toMatchObject({ ranking: ['a', 'b', 'c', 'd'], sure: ['a', 'b'], tied: [], tieSlots: 0, skipped: false });
  });

  it('finds a tie at the boundary', () => {
    const r = computeCutoff(s([['a', 5], ['b', 3], ['c', 3], ['d', 3], ['e', 1]]), 2, 'r1');
    expect(r).toMatchObject({ sure: ['a'], tied: ['b', 'c', 'd'], tieSlots: 1 });
    expect(advancingIds(r)).toEqual(['a']);
    expect(advancingIds({ ...r, tieWinners: ['d'] })).toEqual(['a', 'd']);
  });

  it('a tie that exactly fills the slots is no tie', () => {
    const r = computeCutoff(s([['a', 5], ['b', 3], ['c', 3], ['d', 1]]), 3, 'r1');
    expect(r).toMatchObject({ sure: ['a', 'b', 'c'], tied: [] });
  });

  it('ties above the boundary do not matter', () => {
    const r = computeCutoff(s([['a', 5], ['b', 5], ['c', 3], ['d', 1]]), 3, 'r1');
    expect(r).toMatchObject({ sure: ['a', 'b', 'c'], tied: [] });
  });

  it('skips elimination with too few players', () => {
    const r = computeCutoff(s([['a', 1], ['b', 2]]), 6, 'r1');
    expect(r).toMatchObject({ skipped: true, ranking: ['b', 'a'] });
    expect(advancingIds(r)).toEqual(['b', 'a']);
  });

  it('an override replaces the automatic advancement', () => {
    const r = computeCutoff(s([['a', 5], ['b', 4], ['c', 3]]), 2, 'r1');
    expect(advancingIds({ ...r, override: ['c', 'a'] })).toEqual(['a', 'c']);
  });
});

function r1Game(players: string[], settings = {}) {
  const d = new Driver(prepareTestGame({ r1Count: 3, settings: { r1Advance: 2, ...settings } }));
  d.join(...players);
  d.next(); // R1_INTRO
  d.next(); // R1_QUESTION #0
  return d;
}

describe('round 1', () => {
  it('scores +1 per correct answer, only after the reveal', () => {
    const d = r1Game(['a', 'b', 'c']);
    expect(d.state.phase).toBe('R1_QUESTION');
    const qid = d.state.r1.questionIds[0]!;
    d.player('a', { type: 'r1Answer', questionId: qid, choice: 0 });
    d.player('b', { type: 'r1Answer', questionId: qid, choice: 2 });
    expect(computeScores(d.state).a!.r1).toBe(0);
    d.next(); // reveal
    expect(d.state.phase).toBe('R1_REVEAL');
    expect(computeScores(d.state)).toMatchObject({ a: { r1: 1 }, b: { r1: 0 }, c: { r1: 0 } });
  });

  it('locks the answer after one tap and rejects late or foreign answers', () => {
    const d = r1Game(['a', 'b']);
    const qid = d.state.r1.questionIds[0]!;
    d.player('a', { type: 'r1Answer', questionId: qid, choice: 1 });
    expect(() => d.player('a', { type: 'r1Answer', questionId: qid, choice: 0 })).toThrow('errors.alreadyAnswered');
    expect(() => d.player('b', { type: 'r1Answer', questionId: 'other', choice: 0 })).toThrow('errors.answerClosed');
    d.expire();
    expect(d.state.r1.closed).toBe(true);
    expect(() => d.player('b', { type: 'r1Answer', questionId: qid, choice: 0 })).toThrow('errors.answerClosed');
    // The timer only closes the window; the admin still reveals.
    expect(d.state.phase).toBe('R1_QUESTION');
  });

  it('auto-closes when everyone has answered', () => {
    const d = r1Game(['a', 'b']);
    const qid = d.state.r1.questionIds[0]!;
    d.player('a', { type: 'r1Answer', questionId: qid, choice: 0 });
    expect(d.state.r1.closed).toBe(false);
    d.player('b', { type: 'r1Answer', questionId: qid, choice: 0 });
    expect(d.state.r1.closed).toBe(true);
    expect(d.state.timer).toBeNull();
  });

  it('does not auto-close when the setting is off', () => {
    const d = r1Game(['a', 'b'], { r1AutoCloseWhenAllAnswered: false });
    const qid = d.state.r1.questionIds[0]!;
    d.player('a', { type: 'r1Answer', questionId: qid, choice: 0 });
    d.player('b', { type: 'r1Answer', questionId: qid, choice: 0 });
    expect(d.state.r1.closed).toBe(false);
  });

  it('adding time after expiry re-opens the window', () => {
    const d = r1Game(['a', 'b']);
    d.expire();
    expect(d.state.r1.closed).toBe(true);
    d.admin({ type: 'timer', op: 'add', ms: 10_000 });
    expect(d.state.r1.closed).toBe(false);
    expect(d.state.timer).toMatchObject({ running: true, expired: false, deadline: d.now + 10_000 });
  });

  it('re-grades a question and recomputes the scores', () => {
    const d = r1Game(['a', 'b']);
    const qid = d.state.r1.questionIds[0]!;
    d.player('a', { type: 'r1Answer', questionId: qid, choice: 0 });
    d.player('b', { type: 'r1Answer', questionId: qid, choice: 3 });
    d.next();
    expect(computeScores(d.state)).toMatchObject({ a: { r1: 1 }, b: { r1: 0 } });
    const fx = d.admin({ type: 'regrade', questionId: qid, correctIndex: 3 });
    expect(computeScores(d.state)).toMatchObject({ a: { r1: 0 }, b: { r1: 1 } });
    expect(fx.regrades).toEqual([{ questionId: qid, correctIndex: 3 }]);
    expect(fx.log[0]!.type).toBe('regrade');
  });

  it('skipped questions are not scored', () => {
    const d = r1Game(['a', 'b']);
    const qid = d.state.r1.questionIds[0]!;
    d.player('a', { type: 'r1Answer', questionId: qid, choice: 0 });
    d.admin({ type: 'skipQuestion' });
    expect(d.state.r1.index).toBe(1);
    expect(computeScores(d.state).a!.r1).toBe(0);
  });

  it('runs to results, finds the tie at the cutoff and resolves it by tie-break', () => {
    const d = r1Game(['a', 'b', 'c', 'd']);
    // Q0: a, b, c right. Q1: a right. Q2: nobody.
    const answer = (who: string[], right: boolean) => {
      const qid = d.state.r1.questionIds[d.state.r1.index]!;
      for (const p of who) d.player(p, { type: 'r1Answer', questionId: qid, choice: right ? 0 : 1 });
    };
    answer(['a', 'b', 'c'], true);
    d.next();
    d.next();
    answer(['a'], true);
    d.next();
    d.next();
    d.next(); // reveal Q2
    d.next(); // results
    expect(d.state.phase).toBe('R1_RESULTS');
    expect(d.state.results).toMatchObject({ sure: ['a'], tied: ['b', 'c'], tieSlots: 1 });

    // Primary button starts the tie-break.
    d.next();
    expect(d.state.phase).toBe('TIEBREAK_INTRO');
    d.next();
    expect(d.state.phase).toBe('TIEBREAK_QUESTION');
    const tq = d.state.tiebreak!.questionId!;
    expect(() => d.player('a', { type: 'tbAnswer', questionId: tq, choice: 1 })).toThrow('errors.notInTiebreak');
    d.player('c', { type: 'tbAnswer', questionId: tq, choice: 1 }); // tie-break questions: correct = B (1)
    d.player('b', { type: 'tbAnswer', questionId: tq, choice: 0 });
    d.next(); // reveal
    expect(d.state.phase).toBe('TIEBREAK_REVEAL');
    expect(d.state.tiebreak).toMatchObject({ done: true, winners: ['c'], lastCorrect: ['c'], lastAdvanced: ['c'] });
    d.next(); // back to results
    expect(d.state.phase).toBe('R1_RESULTS');
    expect(d.state.results!.tieWinners).toEqual(['c']);
    d.next(); // reveal advancement
    expect(d.state.results!.revealed).toBe(true);
    const status = Object.fromEntries(d.state.players.map((p) => [p.id, p.status]));
    expect(status).toEqual({ a: 'active', c: 'active', b: 'eliminated', d: 'eliminated' });
    expect(d.state.rankings.r1!.slice(0, 2)).toEqual(['a', 'c']);
    d.next();
    expect(d.state.phase).toBe('DECIPHER_INTRO');
  });

  it('lets the admin override advancement before the reveal', () => {
    const d = r1Game(['a', 'b', 'c']);
    d.admin({ type: 'endRoundEarly' });
    expect(d.state.phase).toBe('R1_RESULTS');
    // Everyone has 0: three tied for two slots.
    expect(d.state.results!.tied).toEqual(['a', 'b', 'c']);
    d.admin({ type: 'setAdvance', playerId: 'b', advance: true });
    d.admin({ type: 'setAdvance', playerId: 'c', advance: true });
    expect(d.state.results!.override).toEqual(['b', 'c']);
    d.next(); // override skips the tie-break
    expect(d.state.players.find((p) => p.id === 'a')!.status).toBe('eliminated');
  });

  it('skips elimination when too few players joined', () => {
    const d = r1Game(['a', 'b'], { r1Advance: 6 });
    d.admin({ type: 'endRoundEarly' });
    expect(d.state.results).toMatchObject({ skipped: true });
    d.next();
    expect(d.state.players.every((p) => p.status === 'active')).toBe(true);
  });

  it('a score correction moves the cutoff', () => {
    const d = r1Game(['a', 'b', 'c']);
    d.admin({ type: 'endRoundEarly' });
    d.admin({ type: 'scoreAdjust', playerId: 'c', round: 'r1', delta: 2 });
    d.admin({ type: 'scoreSet', playerId: 'a', round: 'r1', value: 1 });
    expect(computeScores(d.state)).toMatchObject({ a: { r1: 1 }, b: { r1: 0 }, c: { r1: 2 } });
    expect(d.state.results).toMatchObject({ sure: ['c', 'a'], tied: [] });
  });

  it('rejects a stale primary press (double tap)', () => {
    const d = r1Game(['a', 'b']);
    expect(() => d.admin({ type: 'next', phase: 'R1_INTRO' })).toThrow('errors.staleAction');
  });
});
