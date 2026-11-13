import type { GameState, TimerKind, TimerState } from '../types';

/** Start a new countdown. With `waitForAudio` it stays paused until the question audio ends. */
export function startTimer(state: GameState, kind: TimerKind, sec: number, now: number, waitForAudio = false): TimerState {
  state.timerSeq += 1;
  const ms = Math.max(0, Math.round(sec * 1000));
  state.timer = {
    id: state.timerSeq,
    kind,
    durationMs: ms,
    running: !waitForAudio,
    deadline: waitForAudio ? null : now + ms,
    remainingMs: ms,
    waitingForAudio: waitForAudio,
    expired: false,
  };
  return state.timer;
}

export function clearTimer(state: GameState): void {
  state.timer = null;
}

export function timerRemaining(timer: TimerState | null, now: number): number {
  if (!timer) return 0;
  if (timer.running && timer.deadline !== null) return Math.max(0, timer.deadline - now);
  return timer.remainingMs;
}

export function pauseTimer(state: GameState, now: number): void {
  const t = state.timer;
  if (!t || !t.running) return;
  t.remainingMs = timerRemaining(t, now);
  t.running = false;
  t.deadline = null;
}

export function resumeTimer(state: GameState, now: number): void {
  const t = state.timer;
  if (!t || t.running || t.expired) return;
  t.running = true;
  t.waitingForAudio = false;
  t.deadline = now + t.remainingMs;
}

/** Add time. An expired timer restarts with just the added time. */
export function addTime(state: GameState, ms: number, now: number): void {
  const t = state.timer;
  if (!t) return;
  t.durationMs += ms;
  if (t.expired) {
    state.timerSeq += 1;
    t.id = state.timerSeq;
    t.expired = false;
    t.running = true;
    t.remainingMs = ms;
    t.deadline = now + ms;
  } else if (t.running && t.deadline !== null) {
    t.deadline += ms;
  } else {
    t.remainingMs += ms;
  }
}

/** Mark the timer as run out. Returns false for a stale or already-expired timer. */
export function expireTimer(state: GameState, timerId: number): boolean {
  const t = state.timer;
  if (!t || t.id !== timerId || t.expired) return false;
  t.expired = true;
  t.running = false;
  t.deadline = null;
  t.remainingMs = 0;
  return true;
}
