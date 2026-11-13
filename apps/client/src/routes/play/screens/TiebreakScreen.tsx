import type { PlayerState } from '@smartest/shared';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AnswerButtons, Centered, LockedChoice, QuestionText, useAnswer } from './common';

export function TiebreakScreen({ state }: { state: PlayerState }) {
  const { t } = useTranslation();
  const tb = state.tiebreak!;
  const me = state.me!;
  const q = tb.question;
  const { pendingChoice, pick } = useAnswer('tbAnswer', q?.id);
  const contender = tb.contenders.includes(me.id);

  if (me.tiebreak.advanced) return <Centered icon="🎉" title={t('player.advanced')} />;
  if (!contender || !me.tiebreak.eligible) return <Centered icon="⚔️" title={t('player.tiebreakWatch')} hint={t('player.watching')} />;
  if (state.phase === 'TIEBREAK_INTRO' || !q) return <Centered icon="⚡" title={t('player.tiebreakYou')} hint={t('player.getReady')} />;

  const choice = me.tiebreak.choice ?? pendingChoice;
  if (state.phase === 'TIEBREAK_REVEAL') {
    const ok = me.tiebreak.correct;
    return (
      <div className="flex flex-1 flex-col gap-5">
        <div className={`flex flex-col items-center gap-2 rounded-3xl py-6 ${ok ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}>
          {ok ? <CheckCircle2 className="size-16" /> : <XCircle className="size-16" />}
          <div className="text-2xl font-black">{ok ? t('player.correct') : t('player.wrong')}</div>
        </div>
        <LockedChoice question={q} choice={choice} {...(tb.reveal ? { correctIndex: tb.reveal.correctIndex } : {})} />
      </div>
    );
  }
  if (choice !== null) {
    return (
      <div className="flex flex-1 flex-col gap-5">
        <QuestionText question={q} />
        <div className="rounded-2xl bg-white/10 p-4 text-center text-2xl font-black text-sky-300">{t('player.lockedIn')}</div>
        <LockedChoice question={q} choice={choice} />
      </div>
    );
  }
  if (tb.closed) return <Centered icon="⏱️" title={t('player.timesUp')} />;
  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="text-center text-lg font-black text-amber-300">{t('player.tiebreakYou')}</div>
      <QuestionText question={q} />
      <AnswerButtons question={q} onPick={(c) => void pick(c)} />
    </div>
  );
}
