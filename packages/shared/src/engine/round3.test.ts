import { describe, expect, it } from 'vitest';
import { findLine, isWinnerDecided, r3ActivePlayer } from './round3';
import { computeScores } from './scores';
import { Driver, prepareTestGame } from './testkit';

const N = 6;
function board(cells: [number, number][], owner = 'x'): (string | null)[] {
  const b: (string | null)[] = Array(N * N).fill(null);
  for (const [r, c] of cells) b[r * N + c] = owner;
  return b;
}

describe('findLine', () => {
  it('detects horizontal, vertical and both diagonals', () => {
    expect(findLine(board([[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]]), N, 2 * N + 2, 5)).toEqual([12, 13, 14, 15, 16]);
    expect(findLine(board([[0, 5], [1, 5], [2, 5], [3, 5], [4, 5]]), N, 4 * N + 5, 5)).toEqual([5, 11, 17, 23, 29]);
    expect(findLine(board([[1, 1], [2, 2], [3, 3], [4, 4], [5, 5]]), N, 3 * N + 3, 5)).toEqual([7, 14, 21, 28, 35]);
    expect(findLine(board([[0, 4], [1, 3], [2, 2], [3, 1], [4, 0]]), N, 0 * N + 4, 5)).toEqual([4, 9, 14, 19, 24]);
  });

  it('works at the edges and does not wrap rows', () => {
    // Row 0 cols 2–5 plus row 1 col 0 must not count as a line.
    const wrap = board([[0, 2], [0, 3], [0, 4], [0, 5], [1, 0]]);
    expect(findLine(wrap, N, 5, 5)).toBeNull();
    expect(findLine(board([[5, 1], [5, 2], [5, 3], [5, 4], [5, 5]]), N, 35, 5)).toEqual([31, 32, 33, 34, 35]);
  });

  it('needs the same owner and enough length', () => {
    const b = board([[0, 0], [0, 1], [0, 2], [0, 3]]);
    b[4] = 'y';
    expect(findLine(b, N, 3, 5)).toBeNull();
    expect(findLine(board([[0, 0], [0, 1], [0, 2], [0, 3]]), N, 0, 5)).toBeNull();
    expect(findLine(board([[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5]]), N, 0, 5)).toHaveLength(6);
  });
});

describe('isWinnerDecided', () => {
  it('is decided when nobody can reach the leader', () => {
    // b: 4 + 1×3 = 7 < 10
    expect(isWinnerDecided([{ score: 10, remainingTurns: 1 }, { score: 4, remainingTurns: 1 }], 0)).toBe(true);
  });
  it('is not decided when someone could tie or pass', () => {
    expect(isWinnerDecided([{ score: 10, remainingTurns: 1 }, { score: 7, remainingTurns: 1 }], 0)).toBe(false);
    expect(isWinnerDecided([{ score: 10, remainingTurns: 0 }, { score: 4, remainingTurns: 1 }], 5)).toBe(false);
    expect(isWinnerDecided([{ score: 5, remainingTurns: 0 }, { score: 5, remainingTurns: 0 }], 0)).toBe(false);
  });
});

/** Drive straight to the final with three finalists in order a, b, c. */
function toFinal(settings = {}) {
  const d = new Driver(prepareTestGame({ r1Count: 1, settings: { r1Advance: 3, r2Advance: 3, r2Circles: 1, r2TopicsPerCircle: 3, ...settings } }));
  d.join('a', 'b', 'c', 'd');
  d.next();
  d.next();
  const qid = d.state.r1.questionIds[0]!;
  for (const p of ['a', 'b', 'c']) d.player(p, { type: 'r1Answer', questionId: qid, choice: 0 });
  d.next();
  d.next(); // results
  d.next(); // reveal advancement: d out
  d.next(); // decipher intro
  d.admin({ type: 'skipDecipher' });
  d.next(); // R2_INTRO
  d.next(); // topic pick
  for (const t of ['t0', 't1', 't2']) {
    d.admin({ type: 'pickTopic', topicId: t });
    d.next();
    d.next();
    d.next();
  }
  expect(d.state.phase).toBe('R2_RESULTS');
  d.next(); // reveal (skipped: 3 for 3)
  d.next(); // R3_INTRO
  d.next(); // R3_PICK
  return d;
}

describe('round 3', () => {
  it('rotates turns red → yellow → blue and colours captured cells', () => {
    const d = toFinal();
    expect(d.state.r3.finalists).toEqual(['a', 'b', 'c']);
    expect(r3ActivePlayer(d.state)).toBe('a');
    expect(() => d.player('b', { type: 'pickCell', cell: 0 })).toThrow('errors.notYourTurn');
    d.player('a', { type: 'pickCell', cell: 2 });
    expect(d.state.phase).toBe('R3_QUESTION');
    d.admin({ type: 'r3Mark', correct: true });
    expect(d.state.r3.cells[2]!.owner).toBe('a');
    expect(computeScores(d.state).a!.r3).toBe(d.state.r3.cells[2]!.points);
    d.next();
    expect(r3ActivePlayer(d.state)).toBe('b');
    expect(() => d.player('b', { type: 'pickCell', cell: 2 })).toThrow('errors.cellTaken');
  });

  it('replaces the question after a wrong answer so it is never asked twice', () => {
    const d = toFinal();
    const before = d.state.r3.cells[0]!.questionId;
    d.player('a', { type: 'pickCell', cell: 0 });
    d.admin({ type: 'r3Mark', correct: false });
    const after = d.state.r3.cells[0]!.questionId;
    expect(after).not.toBe(before);
    expect(after).toMatch(/^sp-t0-1-/);
    expect(d.state.r3.cells[0]!.owner).toBeNull();
    // Undo puts the original back and the spare back in the pool.
    d.admin({ type: 'undo' });
    expect(d.state.r3.cells[0]!.questionId).toBe(before);
    expect(d.state.r3.spares['t0:1']![0]).toBe(after);
    expect(d.state.phase).toBe('R3_QUESTION');
  });

  it('awards the line bonus once per game', () => {
    const d = toFinal({ r3TurnsPerPlayer: 9 });
    // a captures row 0 (cells 0..4); b and c take cells elsewhere.
    let bCell = 12;
    let cCell = 24;
    for (let i = 0; i < 5; i++) {
      d.player('a', { type: 'pickCell', cell: i });
      d.admin({ type: 'r3Mark', correct: true });
      d.next();
      d.player('b', { type: 'pickCell', cell: bCell++ });
      d.admin({ type: 'r3Mark', correct: true });
      d.next();
      d.player('c', { type: 'pickCell', cell: cCell++ });
      d.admin({ type: 'r3Mark', correct: i === 4 ? true : false });
      d.next();
      if (d.state.phase === 'R3_SCOREBOARD') d.next();
    }
    expect(d.state.r3.bonus).toEqual({ playerId: 'a', cells: [0, 1, 2, 3, 4] });
    const pts = [0, 1, 2, 3, 4].reduce((s, i) => s + d.state.r3.cells[i]!.points, 0);
    expect(computeScores(d.state).a!.r3).toBe(pts + 5);
    // b completes a line too (cells 12..16) — no second bonus.
    expect(d.state.r3.cells.slice(12, 17).every((c) => c.owner === 'b')).toBe(true);
    expect(d.state.r3.bonus!.playerId).toBe('a');
  });

  it('shows a scoreboard after every 3 turns per player and ends after the last turn', () => {
    const d = toFinal({ r3TurnsPerPlayer: 3 });
    let cell = 0;
    const phases: string[] = [];
    while (d.state.phase === 'R3_PICK') {
      d.admin({ type: 'pickCell', cell: cell++ });
      d.admin({ type: 'r3Mark', correct: cell % 2 === 0 });
      d.next();
      phases.push(d.state.phase);
      if ((d.state.phase as string) === 'R3_SCOREBOARD') d.next();
    }
    expect(phases.filter((p) => p === 'R3_SCOREBOARD')).toHaveLength(1);
    expect(d.state.r3.turn).toBe(9);
    expect(d.state.phase).toBe('R3_RESULTS');
  });

  it('offers an early finish once the leader cannot be caught', () => {
    const d = toFinal({ r3TurnsPerPlayer: 2, r3LineBonus: 0 });
    // a takes a 3-pointer, b and c miss; then a another 3-pointer: 6 vs max 0 + 1×3.
    const three = d.state.r3.cells.findIndex((c) => c.points === 3);
    d.admin({ type: 'pickCell', cell: three });
    d.admin({ type: 'r3Mark', correct: true });
    d.next();
    expect(d.state.r3.decided).toBe(false);
    d.admin({ type: 'pickCell', cell: 0 });
    d.admin({ type: 'r3Mark', correct: false });
    d.next();
    d.admin({ type: 'pickCell', cell: 1 });
    d.admin({ type: 'r3Mark', correct: false });
    d.next();
    if (d.state.phase === 'R3_SCOREBOARD') d.next();
    const three2 = d.state.r3.cells.findIndex((c, i) => c.points === 3 && i !== three && !c.owner);
    d.admin({ type: 'pickCell', cell: three2 });
    d.admin({ type: 'r3Mark', correct: true });
    expect(d.state.r3.decided).toBe(true);
    d.admin({ type: 'endGameDecided' });
    expect(d.state.phase).toBe('R3_RESULTS');
    d.next();
    expect(d.state.phase).toBe('WINNER');
    expect(d.state.standings![0]).toBe('a');
  });

  it('a final tie goes to the tie-break', () => {
    const d = toFinal({ r3TurnsPerPlayer: 1 });
    for (let i = 0; i < 3; i++) {
      d.admin({ type: 'pickCell', cell: i });
      d.admin({ type: 'r3Mark', correct: false });
      d.next();
      if (d.state.phase === 'R3_SCOREBOARD') d.next();
    }
    expect(d.state.phase).toBe('R3_RESULTS');
    expect(d.state.results).toMatchObject({ slots: 1, tied: ['a', 'b', 'c'], tieSlots: 1 });
    d.next();
    expect(d.state.phase).toBe('TIEBREAK_INTRO');
    d.admin({ type: 'tieDecide', winners: ['b'] });
    expect(d.state.phase).toBe('R3_RESULTS');
    d.next();
    expect(d.state.phase).toBe('WINNER');
    expect(d.state.standings!.slice(0, 1)).toEqual(['b']);
    expect(d.state.standings).toHaveLength(4);
  });
});
