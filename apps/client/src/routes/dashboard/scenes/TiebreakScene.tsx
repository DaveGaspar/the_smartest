import type { PublicState } from '@smartest/shared';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { TimerRing } from '@/components/game/Timer';
import { cn } from '@/lib/utils';
import { OptionsGrid, QuestionCard } from './QuestionBoard';
import { IntroScene } from './IntroScene';

function Contenders({ state }: { state: PublicState }) {
  const { t } = useTranslation();
  const tb = state.tiebreak!;
  const ids = [...tb.winners, ...tb.contenders];
  return (
    <div className="flex flex-wrap justify-center gap-4">
      {ids.map((id) => {
        const p = state.players.find((x) => x.id === id);
        if (!p) return null;
        const won = tb.winners.includes(id);
        const answered = tb.answered.includes(id);
        const correct = tb.reveal?.correct.includes(id);
        return (
          <motion.div
            key={id}
            layout
            className={cn(
              'flex h-[86px] items-center gap-4 rounded-[24px] border-2 px-6 text-[34px] font-extrabold',
              won ? 'border-[#3bff8a] bg-[#3bff8a]/15' : correct ? 'border-[#3be8ff] bg-[#3be8ff]/15' : answered ? 'border-white/60 bg-white/10' : 'border-white/15 bg-white/5',
            )}
          >
            <span className="text-[46px]">{p.avatar}</span>
            {p.name}
            {won && <span className="text-[24px] text-[#3bff8a]">{t('dashboard.goesThrough')}</span>}
          </motion.div>
        );
      })}
    </div>
  );
}

export function TiebreakScene({ state }: { state: PublicState }) {
  const { t } = useTranslation();
  const tb = state.tiebreak;
  if (!tb) return null;
  if (state.phase === 'TIEBREAK_INTRO') {
    return (
      <IntroScene
        state={state}
        extra={
          <div className="mt-12 space-y-6">
            <div className="text-[40px] font-bold text-[#ffc93c]">{t('dashboard.tieBreakFor', { count: tb.slots })}</div>
            <Contenders state={state} />
          </div>
        }
      />
    );
  }
  return (
    <div className="absolute inset-0 flex flex-col gap-7 px-[90px] pt-[50px] pb-[44px]">
      <div className="flex items-center justify-between">
        <div>
          <div className="eyebrow text-[28px]">{t('rounds.tiebreak.title')}</div>
          <div className="text-[40px] font-bold text-[#ffc93c]">
            {tb.fastestMode ? t('dashboard.fastestWins') : t('dashboard.tieBreakFor', { count: tb.slots })}
          </div>
        </div>
        {state.phase === 'TIEBREAK_QUESTION' && <TimerRing timer={state.timer} size={180} />}
      </div>
      {tb.question && <QuestionCard question={tb.question} compact />}
      {tb.question && <OptionsGrid question={tb.question} reveal={tb.reveal} height={130} />}
      <div className="mt-auto">
        {tb.reveal && tb.reveal.correct.length === 0 && <div className="mb-4 text-center text-[36px] font-bold text-white/70">{t('dashboard.nobodyCorrect')}</div>}
        <Contenders state={state} />
      </div>
    </div>
  );
}
