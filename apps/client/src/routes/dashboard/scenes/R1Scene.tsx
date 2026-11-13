import type { PublicState } from '@smartest/shared';
import { Check } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { TimerRing } from '@/components/game/Timer';
import { cn } from '@/lib/utils';
import { OptionsGrid, QuestionCard } from './QuestionBoard';

export function AnsweredStrip({ players, answered }: { players: PublicState['players']; answered: string[] }) {
  return (
    <div className="flex flex-wrap justify-center gap-3">
      {players.map((p) => {
        const done = answered.includes(p.id);
        return (
          <motion.div
            key={p.id}
            className={cn(
              'flex h-[64px] items-center gap-3 rounded-full border-2 px-4 text-[26px] font-bold transition-colors',
              done ? 'border-[#3be8ff] bg-[#3be8ff]/20 text-white' : 'border-white/15 bg-white/5 text-white/45',
            )}
            animate={done ? { scale: [1, 1.12, 1] } : { scale: 1 }}
            transition={{ duration: 0.35 }}
            style={done ? { boxShadow: '0 0 24px rgba(59,232,255,0.45)' } : undefined}
          >
            <span className="text-[34px]">{p.avatar}</span>
            <span className="max-w-[200px] truncate">{p.name}</span>
            {done && <Check className="size-7 text-[#3be8ff]" strokeWidth={3} />}
          </motion.div>
        );
      })}
    </div>
  );
}

export function R1Scene({ state }: { state: PublicState }) {
  const { t } = useTranslation();
  const r1 = state.r1;
  if (!r1?.question) return null;
  const active = state.players.filter((p) => p.status === 'active');
  return (
    <div className="absolute inset-0 flex flex-col gap-8 px-[90px] pt-[56px] pb-[50px]">
      <div className="flex items-center justify-between">
        <div>
          <div className="eyebrow text-[28px]">{t('rounds.r1.title')}</div>
          <div className="tabular display-title text-[96px] text-white">
            {r1.index + 1}
            <span className="text-white/40"> / {r1.total}</span>
          </div>
        </div>
        <div className="flex items-center gap-10">
          <div className="text-right text-[34px] font-bold text-white/80">{t('dashboard.answered', { count: r1.answered.length, total: r1.eligible })}</div>
          {state.phase === 'R1_QUESTION' && <TimerRing timer={state.timer} size={200} />}
        </div>
      </div>
      <QuestionCard question={r1.question} />
      <OptionsGrid question={r1.question} reveal={r1.reveal} />
      <div className="mt-auto">
        <AnsweredStrip players={active} answered={r1.answered} />
      </div>
    </div>
  );
}
