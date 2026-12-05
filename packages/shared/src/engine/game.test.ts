import { describe, expect, it } from 'vitest';
import type { GameState } from '../types';
import type { RuntimeInfo } from '../views';
import { primaryAction } from './primary';
import { toAdminState, toPlayerState, toPublicState } from './project';
import { r2AvailableTopics } from './round2';
import { r3ActivePlayer, r3CellOpen } from './round3';
import { Driver, prepareTestGame } from './testkit';

const rt: RuntimeInfo = { online: new Set(['a', 'b']), dashboards: 1, joinHost: '192.168.1.5', lanHosts: ['192.168.1.5'], publicUrl: null, uploadsBase: '/uploads/' };

/** Public payloads must never contain answers before the matching reveal. */
function assertNoLeak(state: GameState): void {
  const payloads = [toPublicState(state, rt), ...state.players.map((p) => toPlayerState(state, p.id, rt)), toPlayerState(state, null, rt)];
  for (const payload of payloads) {
    const json = JSON.stringify(payload);
    const where = `phase ${state.phase}`;
    expect(json, where).not.toMatch(/hostNote/);
    if (!['R1_REVEAL', 'TIEBREAK_REVEAL'].includes(state.phase)) expect(json, where).not.toMatch(/"correctIndex"/);
    if (state.phase !== 'R3_RESULT') expect(json, where).not.toMatch(/ANSWER-|ՊԱՏԱՍԽԱՆ-|"answer_(hy|en)"/);
    if (state.phase !== 'DECIPHER_RESULTS') expect(json, where).not.toMatch(/ՄԱՅՐ|MOTHER/);
  }
}

/** Play a whole game with simple bots, checking invariants after every step. */
function playFullGame(seed: number) {
  const d = new Driver(
    prepareTestGame({
      r1Count: 4,
      settings: { r1Advance: 4, r2Advance: 3, r2Circles: 1, r2TopicsPerCircle: 4, r3TurnsPerPlayer: 2, maxPlayers: 8 },
    }),
  );
  let rnd = seed;
  const rand = (n: number) => {
    rnd = (rnd * 1103515245 + 12345) % 2147483648;
    return rnd % n;
  };
  d.join('a', 'b', 'c', 'd', 'e', 'f');
  const phases = new Set<string>();
  for (let step = 0; step < 3000 && d.state.phase !== 'WINNER'; step++) {
    const s = d.state;
    phases.add(s.phase);
    assertNoLeak(s);
    const active = s.players.filter((p) => p.status === 'active').map((p) => p.id);
    d.tick(500);
    switch (s.phase) {
      case 'R1_QUESTION': {
        const qid = s.r1.questionIds[s.r1.index]!;
        if (!s.r1.closed) for (const p of active) if (!s.r1.answers[qid]?.[p]) d.player(p, { type: 'r1Answer', questionId: qid, choice: rand(2) });
        assertNoLeak(d.state);
        d.next();
        break;
      }
      case 'TIEBREAK_QUESTION': {
        const tb = s.tiebreak!;
        for (const p of tb.contenders) if (!tb.answers[p] && !tb.closed) d.player(p, { type: 'tbAnswer', questionId: tb.questionId!, choice: rand(3) });
        assertNoLeak(d.state);
        d.next();
        break;
      }
      case 'DECIPHER':
        for (const p of active) if (rand(2) === 0) d.player(p, { type: 'decipherGuess', guess: rand(3) === 0 ? 'wrong' : 'մայր' });
        assertNoLeak(d.state);
        d.next();
        break;
      case 'R2_TOPIC_PICK':
        d.player(s.r2.order[s.r2.slot]!, { type: 'pickTopic', topicId: r2AvailableTopics(s)[0]! });
        break;
      case 'R2_TURN':
        if (s.r2.turn!.stage === 'ready') d.next();
        else if (s.r2.turn!.stage === 'running') {
          for (let i = 0; i < 3; i++) d.admin({ type: 'r2Mark', result: (['correct', 'wrong', 'pass'] as const)[rand(3)]! });
          d.expire();
        } else d.admin({ type: 'r2Judge', correct: rand(2) === 0 });
        break;
      case 'R3_PICK': {
        const cell = s.r3.cells.findIndex((_, i) => r3CellOpen(s, i));
        d.player(r3ActivePlayer(s)!, { type: 'pickCell', cell });
        break;
      }
      case 'R3_QUESTION':
        d.admin({ type: 'r3Mark', correct: rand(2) === 0 });
        break;
      default: {
        const primary = primaryAction(s);
        expect(primary?.enabled, `primary in ${s.phase}`).toBe(true);
        d.next();
      }
    }
  }
  return { d, phases };
}

describe('full game', () => {
  it.each([1, 2, 3, 7, 11])('runs from lobby to winner without leaking answers (seed %i)', (seed) => {
    const { d, phases } = playFullGame(seed);
    expect(d.state.phase).toBe('WINNER');
    assertNoLeak(d.state);
    for (const p of ['LOBBY', 'R1_QUESTION', 'R1_REVEAL', 'R1_RESULTS', 'DECIPHER', 'DECIPHER_RESULTS', 'R2_TOPIC_PICK', 'R2_TURN', 'R2_TURN_END', 'R2_RESULTS', 'R3_PICK', 'R3_QUESTION', 'R3_RESULT', 'R3_RESULTS']) {
      expect(phases, p).toContain(p);
    }
    const standings = d.state.standings!;
    expect(standings).toHaveLength(6);
    expect(new Set(standings).size).toBe(6);
    expect(d.state.endedAt).not.toBeNull();
    // The winner is one of the finalists.
    expect(d.state.r3.finalists).toContain(standings[0]);
  });

  it('builds per-player views', () => {
    const d = new Driver(prepareTestGame({ r1Count: 2 }));
    d.join('a', 'b');
    d.next();
    d.next();
    const qid = d.state.r1.questionIds[0]!;
    d.player('a', { type: 'r1Answer', questionId: qid, choice: 0 });
    expect(toPlayerState(d.state, 'a', rt).me!.r1).toEqual({ choice: 0, correct: null });
    expect(toPublicState(d.state, rt).r1!.answered).toEqual(['a']);
    d.next();
    expect(toPlayerState(d.state, 'a', rt).me!.r1).toEqual({ choice: 0, correct: true });
    expect(toPlayerState(d.state, 'b', rt).me!.r1).toEqual({ choice: null, correct: false });
    expect(toPublicState(d.state, rt).r1!.reveal).toEqual({ correctIndex: 0, counts: [1, 0, 0, 0] });
    expect(toPlayerState(d.state, 'zzz', rt).me).toBeNull();
  });

  it('gives the admin everything, including answers and the primary action', () => {
    const d = new Driver(prepareTestGame({ r1Count: 2 }));
    d.join('a', 'b');
    const admin = toAdminState(d.state, rt);
    expect(admin.primary).toEqual({ key: 'admin.primary.startGame', enabled: true });
    expect(JSON.stringify(admin)).toMatch(/"correctIndex"/);
    expect(admin.online).toEqual(['a', 'b']);
  });

  it('needs two players and round 1 questions to start', () => {
    const d = new Driver(prepareTestGame());
    d.join('a');
    expect(primaryAction(d.state)!.enabled).toBe(false);
    expect(() => d.next()).toThrow('errors.notEnoughPlayers');
  });

  it('only lets players join in the lobby, with unique names', () => {
    const d = new Driver(prepareTestGame());
    d.join('Ani');
    expect(() => d.do({ type: 'join', playerId: 'x', name: 'ani', avatar: '🦊' })).toThrow('errors.nameTaken');
    d.join('Bob');
    d.next();
    expect(() => d.join('Late')).toThrow('errors.joinClosed');
  });
});

describe('question audio', () => {
  it('holds the timer until the dashboard reports the clip ended', () => {
    const prep = prepareTestGame({ r1Count: 2 });
    const first = prep.r1QuestionIds[0]!;
    prep.content.questions[first] = { ...prep.content.questions[first]!, audioPath: 'clip.mp3', timerStartsAfterAudio: true };
    const d = new Driver(prep);
    d.join('a', 'b');
    d.next();
    d.next();
    expect(d.state.audio).toMatchObject({ questionId: first, playing: true });
    expect(d.state.timer).toMatchObject({ running: false, waitingForAudio: true });
    // A stale "ended" from an earlier play is ignored.
    d.do({ type: 'audioEnded', seq: d.state.audio.restartSeq - 1 });
    expect(d.state.timer!.running).toBe(false);
    d.do({ type: 'audioEnded', seq: d.state.audio.restartSeq });
    expect(d.state.timer).toMatchObject({ running: true, waitingForAudio: false });
    expect(d.state.audio.playing).toBe(false);
    // Revealing stops the audio.
    d.next();
    expect(d.state.audio.questionId).toBeNull();
  });
});

describe('snapshot and restore', () => {
  it('survives a JSON round trip and pauses running timers on restore', () => {
    const d = new Driver(prepareTestGame());
    d.join('a', 'b');
    d.next();
    d.next(); // R1_QUESTION with a running timer
    d.tick(4000);
    expect(d.state.timer).toMatchObject({ running: true });
    const snapshot = JSON.parse(JSON.stringify(d.state)) as GameState;
    expect(snapshot).toEqual(d.state);

    // "Server restart" 2 s later.
    const restored = new Driver();
    restored.state = snapshot;
    restored.now = d.now + 2000;
    restored.do({ type: 'restore' });
    expect(restored.state.phase).toBe('R1_QUESTION');
    expect(restored.state.timer).toMatchObject({ running: false, deadline: null, remainingMs: 15_000 - 6000 });
    // A stale expiry from before the restart is ignored while paused… but the id still matches,
    // so the orchestrator must not schedule one; resuming continues where it left off.
    restored.admin({ type: 'timer', op: 'resume' });
    expect(restored.state.timer).toMatchObject({ running: true, deadline: restored.now + 9000 });
  });

  it('ignores stale timer expirations', () => {
    const d = new Driver(prepareTestGame());
    d.join('a', 'b');
    d.next();
    d.next();
    const oldId = d.state.timer!.id;
    const qid = d.state.r1.questionIds[0]!;
    d.player('a', { type: 'r1Answer', questionId: qid, choice: 0 });
    d.next(); // reveal
    d.next(); // question 2, new timer
    d.do({ type: 'timerExpired', timerId: oldId });
    expect(d.state.r1.closed).toBe(false);
  });
});
