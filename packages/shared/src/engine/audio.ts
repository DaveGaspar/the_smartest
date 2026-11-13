import type { GameQuestion, GameState } from '../types';

/** Load a question's audio (if any) on the dashboard and start playing it. */
export function playQuestionAudio(state: GameState, q: GameQuestion | undefined): void {
  if (q?.audioPath) {
    state.audio.questionId = q.id;
    state.audio.playing = true;
    state.audio.seq += 1;
    state.audio.restartSeq += 1;
  } else {
    stopAudio(state);
  }
}

export function stopAudio(state: GameState): void {
  if (state.audio.questionId || state.audio.playing) {
    state.audio.playing = false;
    state.audio.questionId = null;
    state.audio.seq += 1;
  }
}

export function audioCommand(state: GameState, op: 'play' | 'pause' | 'restart'): void {
  if (!state.audio.questionId) return;
  state.audio.seq += 1;
  if (op === 'pause') state.audio.playing = false;
  else {
    state.audio.playing = true;
    if (op === 'restart') state.audio.restartSeq += 1;
  }
}
