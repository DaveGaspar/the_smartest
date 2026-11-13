// The admin's contextual primary button: what "Next ▶" does in each phase.

import type { GameState } from '../types';
import type { PrimaryAction } from '../views';
import { activePlayers } from './core';
import { r1CurrentId } from './round1';
import { r2IsLastTurn } from './round2';
import { r3Finished } from './round3';
import { R3_SCOREBOARD_EVERY } from '../constants';
import { tieUnresolved } from './results';

const p = (key: string, enabled = true): PrimaryAction => ({ key: `admin.primary.${key}`, enabled });

export function primaryAction(state: GameState): PrimaryAction | null {
  switch (state.phase) {
    case 'LOBBY':
      return p('startGame', activePlayers(state).length >= 2 && state.r1.questionIds.length > 0);
    case 'R1_INTRO':
      return p('firstQuestion');
    case 'R1_QUESTION':
      return p('revealAnswer', !!r1CurrentId(state));
    case 'R1_REVEAL':
      return state.r1.index + 1 < state.r1.questionIds.length ? p('nextQuestion') : p('showLeaderboard');
    case 'R1_RESULTS':
    case 'R2_RESULTS':
    case 'R3_RESULTS': {
      const res = state.results;
      if (!res) return null;
      if (tieUnresolved(res)) return p('startTiebreak');
      if (!res.revealed) return p(res.round === 'r3' ? 'revealWinner' : 'revealAdvancement');
      return p(res.round === 'r1' ? 'toDecipher' : res.round === 'r2' ? 'toFinal' : 'showWinner');
    }
    case 'TIEBREAK_INTRO':
      return p('tiebreakQuestion', state.tiebreakPool.length > 0);
    case 'TIEBREAK_QUESTION':
      return p('revealAnswer');
    case 'TIEBREAK_REVEAL':
      return state.tiebreak?.done ? p('backToResults') : p('tiebreakQuestion', state.tiebreakPool.length > 0);
    case 'DECIPHER_INTRO':
      return p('startDecipher');
    case 'DECIPHER':
      return p('decipherResults');
    case 'DECIPHER_RESULTS':
      return p('toRound2');
    case 'R2_INTRO':
      return p('startRound2');
    case 'R2_TOPIC_PICK':
      return p('waitingForTopic', false);
    case 'R2_TURN': {
      const stage = state.r2.turn?.stage;
      if (stage === 'ready') return p('startTurn');
      if (stage === 'running') return p('endTurn');
      return p('skipJudging');
    }
    case 'R2_TURN_END':
      return r2IsLastTurn(state) ? p('showLeaderboard') : p('nextPlayer');
    case 'R3_INTRO':
      return p('startFinal');
    case 'R3_PICK':
      return p('waitingForCell', false);
    case 'R3_QUESTION':
      return p('waitingForMark', false);
    case 'R3_RESULT': {
      const n = state.r3.finalists.length;
      if (n > 0 && state.r3.turn % (n * R3_SCOREBOARD_EVERY) === 0) return p('showScoreboard');
      return r3Finished(state) ? p('showLeaderboard') : p('nextTurn');
    }
    case 'R3_SCOREBOARD':
      return r3Finished(state) ? p('showLeaderboard') : p('nextTurn');
    case 'WINNER':
    case 'ABORTED':
      return null;
  }
}
