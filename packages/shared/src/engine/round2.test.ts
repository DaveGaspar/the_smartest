import { describe, expect, it } from 'vitest';
import { computeScores } from './scores';
import { Driver, prepareTestGame } from './testkit';

/** Drive a game to R2_TOPIC_PICK with players a, b, c (all advance, no decipher solves). */
function toRound2() {
  const d = new Driver(prepareTestGame({ r1Count: 1, settings: { r1Advance: 3, r2Advance: 2, r2Circles: 1, r2TopicsPerCircle: 3 } }));
  d.join('a', 'b', 'c');
  d.next(); // R1_INTRO
  d.next(); // question
  const qid = d.state.r1.questionIds[0]!;
  d.player('c', { type: 'r1Answer', questionId: qid, choice: 0 });
  d.next(); // reveal
  d.next(); // results (skipped: 3 players, 3 slots)
  d.next(); // reveal advancement
  d.next(); // DECIPHER_INTRO
  d.next(); // DECIPHER
  d.tick(3000);
  expect(d.player('b', { type: 'decipherGuess', guess: 'մայր' }).reply).toEqual({ correct: true });
  d.next(); // DECIPHER_RESULTS
  expect(d.state.decipher.order).toEqual(['b', 'c', 'a']); // solver, then R1 ranking
  d.next(); // R2_INTRO
  d.next(); // R2_TOPIC_PICK
  return d;
}

describe('round 2', () => {
  it('goes in decipher order and only the active player can pick', () => {
    const d = toRound2();
    expect(d.state.phase).toBe('R2_TOPIC_PICK');
    expect(() => d.player('a', { type: 'pickTopic', topicId: 't0' })).toThrow('errors.notYourTurn');
    d.player('b', { type: 'pickTopic', topicId: 't1' });
    expect(d.state.phase).toBe('R2_TURN');
    expect(d.state.r2.turn).toMatchObject({ playerId: 'b', topicId: 't1', stage: 'ready' });
  });

  it('marks load the next question; undo restores it', () => {
    const d = toRound2();
    d.player('b', { type: 'pickTopic', topicId: 't0' });
    d.next(); // start turn
    expect(d.state.timer).toMatchObject({ kind: 'r2', running: true });
    const q1 = d.state.r2.turn!.questionId!;
    d.admin({ type: 'r2Mark', result: 'correct' });
    const q2 = d.state.r2.turn!.questionId!;
    expect(q2).not.toBe(q1);
    d.admin({ type: 'r2Mark', result: 'wrong' });
    const q3 = d.state.r2.turn!.questionId!;
    d.admin({ type: 'r2Mark', result: 'pass' });
    expect(computeScores(d.state).b!.r2).toBe(1);
    expect(d.state.r2.marks.map((m) => m.result)).toEqual(['correct', 'wrong', 'pass']);

    d.admin({ type: 'undo' });
    expect(d.state.r2.turn!.questionId).toBe(q3);
    expect(d.state.r2.marks).toHaveLength(2);
    d.admin({ type: 'undo' });
    d.admin({ type: 'undo' });
    expect(d.state.r2.turn!.questionId).toBe(q1);
    expect(computeScores(d.state).b!.r2).toBe(0);
    expect(() => d.admin({ type: 'undo' })).toThrow('errors.nothingToUndo');
    // The undone questions come back in order.
    d.admin({ type: 'r2Mark', result: 'correct' });
    expect(d.state.r2.turn!.questionId).toBe(q2);
  });

  it("time's up opens a short judging window for the answer in flight", () => {
    const d = toRound2();
    d.player('b', { type: 'pickTopic', topicId: 't0' });
    d.next();
    d.admin({ type: 'r2Mark', result: 'correct' });
    d.expire();
    expect(d.state.r2.turn!.stage).toBe('judging');
    expect(d.state.timer).toMatchObject({ kind: 'r2judge', durationMs: 5000 });
    expect(() => d.admin({ type: 'r2Mark', result: 'correct' })).toThrow();
    d.admin({ type: 'r2Judge', correct: true });
    expect(d.state.phase).toBe('R2_TURN_END');
    expect(computeScores(d.state).b!.r2).toBe(2);
  });

  it('an unjudged answer does not count when the judging window runs out', () => {
    const d = toRound2();
    d.player('b', { type: 'pickTopic', topicId: 't0' });
    d.next();
    d.expire(); // turn timer
    d.expire(); // judge timer
    expect(d.state.phase).toBe('R2_TURN_END');
    expect(d.state.r2.marks).toHaveLength(0);
  });

  it('undo at the end of a turn re-opens judging of the last answer', () => {
    const d = toRound2();
    d.player('b', { type: 'pickTopic', topicId: 't0' });
    d.next();
    const q1 = d.state.r2.turn!.questionId;
    d.admin({ type: 'r2Mark', result: 'correct' });
    d.next(); // end turn early
    expect(d.state.phase).toBe('R2_TURN_END');
    d.admin({ type: 'undo' });
    expect(d.state.phase).toBe('R2_TURN');
    expect(d.state.r2.turn).toMatchObject({ stage: 'judging', questionId: q1 });
    d.admin({ type: 'r2Judge', correct: false });
    expect(d.state.phase).toBe('R2_TURN_END');
    expect(computeScores(d.state).b!.r2).toBe(0);
  });

  it('removes picked topics and finishes with results', () => {
    const d = toRound2();
    for (const [p, t] of [['b', 't0'], ['c', 't1'], ['a', 't2']] as const) {
      expect(d.state.phase).toBe('R2_TOPIC_PICK');
      if (p !== 'b') expect(() => d.admin({ type: 'pickTopic', topicId: 't0' }), 'taken topic').toThrow('errors.topicTaken');
      d.player(p, { type: 'pickTopic', topicId: t });
      d.next(); // start
      if (p === 'c') {
        d.admin({ type: 'r2Mark', result: 'correct' });
        d.admin({ type: 'r2Mark', result: 'correct' });
      }
      if (p === 'a') d.admin({ type: 'r2Mark', result: 'correct' });
      d.next(); // end turn
      d.next(); // next player / results
    }
    expect(d.state.phase).toBe('R2_RESULTS');
    expect(d.state.results).toMatchObject({ round: 'r2', sure: ['c', 'a'], tied: [] });
  });
});
