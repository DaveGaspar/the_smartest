import type { PublicState } from '@smartest/shared';
import { Mic } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { CountUp } from '@/components/game/CountUp';
import { TimerRing } from '@/components/game/Timer';
import { playerById } from '@/lib/game';
import { loc, useLang } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { QuestionCard } from './QuestionBoard';

function OrderStrip({ state }: { state: PublicState }) {
  const r2 = state.r2!;
  return (
    <div className="flex flex-wrap justify-center gap-3">
      {r2.order.map((id) => {
        const p = playerById(state, id);
        if (!p) return null;
        const active = r2.activePlayer === id;
        const score = r2.turnScores[id]?.reduce((a, b) => a + b, 0) ?? 0;
        return (
          <div
            key={id}
            className={cn(
              'flex h-[70px] items-center gap-3 rounded-full border-2 px-5 text-[28px] font-bold',
              active ? 'border-[#ffc93c] bg-[#ffc93c]/20 text-white' : 'border-white/15 bg-white/5 text-white/60',
            )}
          >
            <span className="text-[36px]">{p.avatar}</span>
            {p.name}
            <span className="tabular ml-2 text-[30px] font-black text-white">{score}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Topic board: the current circle's topics; picked ones show who took them. */
function TopicBoard({ state }: { state: PublicState }) {
  const { t } = useTranslation();
  const lang = useLang();
  const r2 = state.r2!;
  const topics = r2.circles[r2.circle] ?? [];
  const active = playerById(state, r2.activePlayer);
  return (
    <div className="absolute inset-0 flex flex-col gap-10 px-[100px] pt-[60px] pb-[50px]">
      <div className="flex items-end justify-between">
        <div>
          <div className="eyebrow text-[28px]">{t('rounds.r2.title')}</div>
          <div className="text-[36px] font-bold text-white/70">{t('dashboard.r2.circle', { n: r2.circle + 1, total: r2.circles.length })}</div>
        </div>
        {active && (
          <motion.div key={active.id} initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-5">
            <span className="text-[90px]">{active.avatar}</span>
            <span className="display-title text-[64px] text-[#ffc93c]">{t('dashboard.r2.choosing', { name: active.name })}</span>
          </motion.div>
        )}
      </div>
      <div className="grid flex-1 grid-cols-3 gap-8">
        {topics.map(({ topicId, pickedBy }, i) => {
          const topic = state.topics[topicId];
          const by = playerById(state, pickedBy);
          return (
            <motion.div
              key={topicId}
              initial={{ opacity: 0, rotateY: 90 }}
              animate={{ opacity: by ? 0.4 : 1, rotateY: 0 }}
              transition={{ delay: i * 0.08, duration: 0.5 }}
              className={cn('glass relative flex flex-col items-center justify-center gap-4 rounded-[36px] p-8 text-center', by && 'grayscale')}
            >
              <span className="text-[110px] leading-none">{topic?.emoji ?? '❓'}</span>
              <span className="text-[50px] leading-tight font-extrabold" style={{ fontStretch: '85%' }}>
                {loc(topic, 'name', lang)}
              </span>
              {by && (
                <span className="absolute top-6 right-6 flex items-center gap-2 rounded-full bg-white/15 px-4 py-1 text-[28px] font-bold">
                  {by.avatar} {by.name}
                </span>
              )}
            </motion.div>
          );
        })}
      </div>
      <OrderStrip state={state} />
    </div>
  );
}

/** A turn: the active player, their topic, timer, score and (optionally) the question. */
function TurnView({ state }: { state: PublicState }) {
  const { t } = useTranslation();
  const lang = useLang();
  const r2 = state.r2!;
  const turn = r2.turn;
  if (!turn) return null;
  const p = playerById(state, turn.playerId);
  const topic = state.topics[turn.topicId];
  const ended = state.phase === 'R2_TURN_END';
  return (
    <div className="absolute inset-0 flex flex-col gap-8 px-[100px] pt-[60px] pb-[50px]">
      <div className="flex items-center gap-10">
        <motion.div
          className="flex h-[220px] w-[220px] flex-none items-center justify-center rounded-full text-[140px]"
          style={{ background: 'radial-gradient(circle, rgba(255,201,60,0.35), rgba(255,201,60,0.05))', boxShadow: '0 0 0 6px #ffc93c, 0 0 80px rgba(255,201,60,0.5)' }}
          animate={turn.stage === 'running' ? { scale: [1, 1.04, 1] } : { scale: 1 }}
          transition={{ repeat: Infinity, duration: 2 }}
        >
          {p?.avatar}
        </motion.div>
        <div className="min-w-0 flex-1">
          <div className="display-title gradient-title truncate text-[110px]">{p?.name}</div>
          <div className="mt-2 text-[46px] font-bold text-white/85">
            {topic?.emoji} {loc(topic, 'name', lang)}
          </div>
        </div>
        <div className="flex flex-col items-center gap-2">
          <CountUp value={turn.score} className="tabular text-[150px] leading-none font-black text-[#3bff8a]" duration={400} />
          <div className="text-[28px] font-bold text-white/60">{t('common.score')}</div>
        </div>
        {!ended && <TimerRing timer={state.timer} size={230} />}
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-center">
        <AnimatePresence mode="wait">
          {ended ? (
            <motion.div key="end" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
              <div className="display-title text-[90px] text-white">{t('dashboard.r2.turnOver')}</div>
              <div className="mt-4 text-[56px] font-bold text-[#3bff8a]">{t('dashboard.r2.correctCount', { count: turn.score })}</div>
            </motion.div>
          ) : turn.stage === 'ready' ? (
            <motion.div key="ready" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="display-title text-center text-[110px] text-[#ffc93c]">
              {t('dashboard.r2.getReady')}
            </motion.div>
          ) : turn.question ? (
            <motion.div key={turn.question.id} initial={{ opacity: 0, x: 120 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -120 }} transition={{ duration: 0.25 }}>
              <QuestionCard question={turn.question} />
            </motion.div>
          ) : (
            <motion.div key="answering" className="flex justify-center" animate={{ scale: [1, 1.1, 1] }} transition={{ repeat: Infinity, duration: 1.4 }}>
              <Mic className="size-40 text-[#3bff8a]" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <OrderStrip state={state} />
    </div>
  );
}

export function R2Scene({ state }: { state: PublicState }) {
  if (!state.r2) return null;
  if (state.phase === 'R2_TOPIC_PICK') return <TopicBoard state={state} />;
  return <TurnView state={state} />;
}
