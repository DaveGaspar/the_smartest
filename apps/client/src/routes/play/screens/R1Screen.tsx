import type { PlayerState } from '@smartest/shared';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { vibrate } from '@/lib/device';
import { AnswerButtons, LockedChoice, QuestionText, useAnswer } from './common';

export function R1Screen({ state }: { state: PlayerState }) {
  const { t } = useTranslation();
  const r1 = state.r1!;
  const me = state.me!;
  const q = r1.question!;
  const { pendingChoice, pick, error } = useAnswer('r1Answer', q.id);
  const choice = me.r1.choice ?? pendingChoice;
  const revealed = state.phase === 'R1_REVEAL';

  useEffect(() => {
    if (revealed) vibrate(me.r1.correct ? [60, 40, 60] : 200);
  }, [revealed, me.r1.correct]);

  if (revealed) {
    const correct = me.r1.correct;
    return (
      <div className="flex flex-1 flex-col gap-5">
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={`flex flex-col items-center gap-2 rounded-3xl py-6 ${correct ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}
        >
          {correct ? <CheckCircle2 className="size-20" /> : <XCircle className="size-20" />}
          <div className="text-3xl font-black">{correct ? t('player.correct') : me.r1.choice === null ? t('player.noAnswer') : t('player.wrong')}</div>
          <div className="text-base text-white/80">{t('player.roundScore', { count: me.scores.r1 })}</div>
        </motion.div>
        <LockedChoice question={q} choice={me.r1.choice} {...(r1.reveal ? { correctIndex: r1.reveal.correctIndex } : {})} />
      </div>
    );
  }

  if (choice !== null) {
    return (
      <div className="flex flex-1 flex-col gap-5">
        <QuestionText question={q} />
        <div className="rounded-2xl bg-white/10 p-4 text-center">
          <div className="text-2xl font-black text-sky-300">{t('player.lockedIn')}</div>
          <div className="text-white/70">{t('player.waitReveal')}</div>
        </div>
        <LockedChoice question={q} choice={choice} />
      </div>
    );
  }

  if (r1.closed) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <Clock className="size-20 text-amber-300" />
        <div className="text-3xl font-black">{t('player.timesUp')}</div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <QuestionText question={q} />
      <AnswerButtons question={q} onPick={(c) => void pick(c)} />
      {error && <p className="text-center text-sm text-red-400">{error}</p>}
    </div>
  );
}
