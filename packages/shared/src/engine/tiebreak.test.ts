import { describe, expect, it } from 'vitest';
import { isFastestMode, resolveTie, tieStep } from './tiebreak';

describe('resolveTie', () => {
  it('resolves immediately when the tied players fit the slots', () => {
    expect(resolveTie(['a', 'b'], 2)).toMatchObject({ done: true, winners: ['a', 'b'], slots: 0 });
    expect(resolveTie(['a', 'b'], 0)).toMatchObject({ done: true, winners: [] });
  });

  it('starts unresolved when there are more players than slots', () => {
    expect(resolveTie(['a', 'b', 'c'], 1)).toMatchObject({ done: false, contenders: ['a', 'b', 'c'], slots: 1, asked: 0 });
  });
});

describe('tieStep', () => {
  it('|C| == slots: those players advance and the tie is resolved', () => {
    const { next, advanced } = tieStep(resolveTie(['a', 'b', 'c'], 2), ['c', 'a']);
    expect(advanced).toEqual(['c', 'a']);
    expect(next).toMatchObject({ done: true, winners: ['c', 'a'], slots: 0, asked: 1 });
  });

  it('|C| > slots: continue with only the correct players', () => {
    const { next, advanced } = tieStep(resolveTie(['a', 'b', 'c', 'd'], 1), ['b', 'c']);
    expect(advanced).toEqual([]);
    expect(next).toMatchObject({ done: false, contenders: ['b', 'c'], slots: 1, winners: [] });
  });

  it('0 < |C| < slots: correct players advance, the rest continue for the remaining slots', () => {
    const { next, advanced } = tieStep(resolveTie(['a', 'b', 'c', 'd'], 2), ['d']);
    expect(advanced).toEqual(['d']);
    expect(next).toMatchObject({ done: false, contenders: ['a', 'b', 'c'], slots: 1, winners: ['d'] });
  });

  it('a multi-question tie resolves step by step', () => {
    // 4 tied for 2 slots: one right → advances; then two right of three → |C| > 1, narrow; then one right.
    let { next } = tieStep(resolveTie(['a', 'b', 'c', 'd'], 2), ['b']);
    expect(next).toMatchObject({ winners: ['b'], slots: 1, contenders: ['a', 'c', 'd'] });
    ({ next } = tieStep(next, ['c', 'd']));
    expect(next).toMatchObject({ winners: ['b'], slots: 1, contenders: ['c', 'd'], done: false });
    ({ next } = tieStep(next, ['d']));
    expect(next).toMatchObject({ winners: ['b', 'd'], slots: 0, done: true, asked: 3 });
  });

  it('|C| == 0: nobody changes, ask another question', () => {
    const start = resolveTie(['a', 'b', 'c'], 1);
    const { next, advanced } = tieStep(start, []);
    expect(advanced).toEqual([]);
    expect(next).toMatchObject({ done: false, contenders: ['a', 'b', 'c'], slots: 1, asked: 1 });
  });

  it('ignores correct answers from non-contenders and duplicates', () => {
    const { next } = tieStep(resolveTie(['a', 'b', 'c'], 1), ['x', 'a', 'a']);
    expect(next).toMatchObject({ done: true, winners: ['a'] });
  });

  it('after 5 unresolved questions the fastest correct answer decides', () => {
    let t = resolveTie(['a', 'b', 'c'], 1);
    for (let i = 0; i < 5; i++) {
      expect(isFastestMode(t)).toBe(false);
      t = tieStep(t, ['a', 'b', 'c']).next; // everyone right: |C| > slots, nothing resolves
    }
    expect(t.asked).toBe(5);
    expect(isFastestMode(t)).toBe(true);
    const { next, advanced } = tieStep(t, ['c', 'a']);
    expect(advanced).toEqual(['c']);
    expect(next).toMatchObject({ done: true, winners: ['c'] });
  });

  it('fastest mode with several slots takes the fastest correct ones', () => {
    let t = resolveTie(['a', 'b', 'c', 'd', 'e'], 3);
    for (let i = 0; i < 5; i++) t = tieStep(t, []).next;
    const step = tieStep(t, ['e', 'b']);
    expect(step.advanced).toEqual(['e', 'b']);
    expect(step.next).toMatchObject({ done: false, slots: 1, contenders: ['a', 'c', 'd'] });
    const final = tieStep(step.next, ['d', 'a']);
    expect(final.advanced).toEqual(['d']);
    expect(final.next).toMatchObject({ done: true, winners: ['e', 'b', 'd'] });
  });

  it('fastest mode with nobody correct keeps asking', () => {
    let t = resolveTie(['a', 'b'], 1);
    for (let i = 0; i < 6; i++) t = tieStep(t, []).next;
    expect(t).toMatchObject({ done: false, asked: 6 });
  });

  it('does nothing once done', () => {
    const done = resolveTie(['a'], 1);
    expect(tieStep(done, ['a'])).toEqual({ next: done, advanced: [] });
  });
});
