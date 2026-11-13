import type { PublicState } from '@smartest/shared';
import { Check, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { CountUp } from '@/components/game/CountUp';
import { TimerRing } from '@/components/game/Timer';
import { PLAYER_HEX, playerById } from '@/lib/game';
import { loc, useLang } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { QuestionCard } from './QuestionBoard';
import { Leaderboard } from './ResultsScene';

const CELL = 124;
const GAP = 10;

function colorOfOwner(state: PublicState, owner: string | null): string | null {
  const f = state.r3?.finalists.find((x) => x.id === owner);
  return f ? PLAYER_HEX[f.color] : null;
}

function Board({ state }: { state: PublicState }) {
  const lang = useLang();
  const r3 = state.r3!;
  const bonusCells = new Set(r3.bonus?.cells ?? []);
  const lastCell = r3.lastResult?.cell;
  return (
    <div className="flex flex-col" style={{ gap: GAP }}>
      {r3.rows.map((topicId, r) => {
        const topic = state.topics[topicId];
        return (
          <div key={r} className="flex items-center" style={{ gap: GAP }}>
            <div className="glass flex w-[300px] flex-none items-center gap-3 rounded-[20px] px-4" style={{ height: CELL - 14 }}>
              <span className="text-[44px]">{topic?.emoji}</span>
              <span className="min-w-0 text-[28px] leading-tight font-extrabold" style={{ fontStretch: '80%' }}>
                {loc(topic, 'name', lang)}
              </span>
            </div>
            {Array.from({ length: r3.size }, (_, c) => {
              const i = r * r3.size + c;
              const cell = r3.cells[i]!;
              const color = colorOfOwner(state, cell.owner);
              const active = r3.active === i;
              const dead = !cell.owner && !cell.open;
              return (
                <motion.div
                  key={`${i}-${cell.owner ?? 'open'}`}
                  className={cn('relative flex items-center justify-center rounded-[22px] text-[64px] font-black', dead && 'opacity-25')}
                  style={{
                    width: CELL,
                    height: CELL - 14,
                    background: color ? `linear-gradient(145deg, ${color}, ${color}bb)` : 'linear-gradient(145deg, rgba(90,110,255,0.32), rgba(40,50,140,0.35))',
                    border: `2px solid ${color ? '#ffffffaa' : 'rgba(150,170,255,0.35)'}`,
                    boxShadow: active
                      ? '0 0 0 6px #fff, 0 0 60px rgba(255,255,255,0.7)'
                      : bonusCells.has(i)
                        ? `0 0 0 4px #ffc93c, 0 0 40px #ffc93c`
                        : color
                          ? `0 0 30px ${color}88`
                          : 'none',
                    color: color ? '#0a0b2a' : '#cfd8ff',
                  }}
                  initial={cell.owner && lastCell === i ? { rotateY: 180, scale: 1.2 } : false}
                  animate={{ rotateY: 0, scale: active ? 1.08 : 1 }}
                  transition={{ duration: 0.8, type: 'spring', stiffness: 120, damping: 14 }}
                >
                  {!cell.owner && !dead && cell.points}
                </motion.div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function Podiums({ state }: { state: PublicState }) {
  const { t } = useTranslation();
  const r3 = state.r3!;
  return (
    <div className="flex flex-col gap-5">
      {r3.finalists.map((f) => {
        const p = playerById(state, f.id);
        if (!p) return null;
        const hex = PLAYER_HEX[f.color];
        const active = r3.activePlayer === f.id;
        return (
          <motion.div
            key={f.id}
            className="glass relative flex items-center gap-5 overflow-hidden rounded-[28px] px-6 py-4"
            animate={active ? { scale: [1, 1.03, 1] } : { scale: 1 }}
            transition={{ repeat: active ? Infinity : 0, duration: 1.6 }}
            style={{ boxShadow: active ? `0 0 0 5px ${hex}, 0 0 60px ${hex}` : `inset 10px 0 0 ${hex}` }}
          >
            <span className="text-[60px]">{p.avatar}</span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[38px] font-extrabold" style={{ color: hex }}>
                {p.name}
              </div>
              {r3.bonus?.playerId === f.id && <div className="text-[22px] font-bold text-[#ffc93c]">{t('dashboard.r3.lineBonus', { points: r3.bonusPoints })}</div>}
            </div>
            <CountUp value={p.scores.r3} className="tabular text-[72px] font-black" />
          </motion.div>
        );
      })}
      <div className="mt-2 text-center text-[30px] font-bold text-white/60">{t('dashboard.r3.turn', { n: Math.min(r3.turn + 1, r3.totalTurns), total: r3.totalTurns })}</div>
    </div>
  );
}

function QuestionOverlay({ state }: { state: PublicState }) {
  const lang = useLang();
  const r3 = state.r3!;
  const p = playerById(state, r3.activePlayer);
  const f = r3.finalists.find((x) => x.id === r3.activePlayer);
  const hex = f ? PLAYER_HEX[f.color] : '#fff';
  const cell = r3.active !== null ? r3.cells[r3.active] : null;
  const topicId = r3.active !== null ? r3.rows[Math.floor(r3.active / r3.size)] : undefined;
  const topic = topicId ? state.topics[topicId] : undefined;
  if (!r3.question) return null;
  return (
    <motion.div
      className="absolute inset-0 z-10 flex flex-col justify-center gap-10 bg-[#03040f]/80 px-[120px] backdrop-blur-md"
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.6 }}
      transition={{ type: 'spring', stiffness: 160, damping: 20 }}
    >
      <div className="flex items-center gap-8">
        <span className="text-[100px]">{p?.avatar}</span>
        <div className="flex-1">
          <div className="display-title text-[84px]" style={{ color: hex, textShadow: `0 0 30px ${hex}` }}>
            {p?.name}
          </div>
          <div className="text-[40px] font-bold text-white/80">
            {topic?.emoji} {loc(topic, 'name', lang)}
          </div>
        </div>
        <div className="flex h-[150px] w-[150px] items-center justify-center rounded-[30px] text-[100px] font-black" style={{ background: hex, color: '#0a0b2a' }}>
          {cell?.points}
        </div>
        {state.timer && <TimerRing timer={state.timer} size={190} />}
      </div>
      <QuestionCard question={r3.question} />
    </motion.div>
  );
}

function ResultBanner({ state }: { state: PublicState }) {
  const { t } = useTranslation();
  const lang = useLang();
  const r3 = state.r3!;
  const res = r3.lastResult;
  if (!res) return null;
  const answer = lang === 'hy' ? res.answer_hy : res.answer_en;
  const p = playerById(state, res.playerId);
  return (
    <motion.div
      className="absolute inset-x-[120px] bottom-[60px] z-10 flex flex-col items-center gap-3"
      initial={{ opacity: 0, y: 80 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 80 }}
    >
      {res.bonus && (
        <motion.div
          className="display-title rounded-[30px] bg-[#ffc93c] px-12 py-4 text-[80px] text-[#0a0b2a]"
          initial={{ scale: 0, rotate: -8 }}
          animate={{ scale: [0, 1.25, 1], rotate: 0 }}
          transition={{ duration: 0.9 }}
          style={{ boxShadow: '0 0 90px #ffc93c' }}
        >
          {t('dashboard.r3.lineBonus', { points: r3.bonusPoints })}
        </motion.div>
      )}
      <div className={cn('glass flex items-center gap-6 rounded-[30px] px-10 py-5', res.correct ? 'ring-4 ring-[#3bff8a]' : 'ring-4 ring-[#ff4d6d]')}>
        {res.correct ? <Check className="size-20 text-[#3bff8a]" strokeWidth={3} /> : <X className="size-20 text-[#ff4d6d]" strokeWidth={3} />}
        <div>
          <div className="text-[48px] font-black">
            {p?.avatar} {res.correct ? t('dashboard.r3.captured') : t('dashboard.r3.missed')}
          </div>
          {answer && <div className="text-[36px] font-bold text-white/80">{t('dashboard.r3.answer', { answer })}</div>}
        </div>
      </div>
    </motion.div>
  );
}

export function R3Scene({ state }: { state: PublicState }) {
  const { t } = useTranslation();
  const r3 = state.r3;
  if (!r3) return null;
  if (state.phase === 'R3_SCOREBOARD') {
    const finalists = state.players.filter((p) => r3.finalists.some((f) => f.id === p.id));
    return (
      <div className="absolute inset-0 flex flex-col px-[200px] pt-[80px]">
        <h1 className="display-title gradient-title mb-12 text-[110px]">{t('dashboard.r3.scores')}</h1>
        <Leaderboard players={finalists} round="r3" rowHeight={130} />
      </div>
    );
  }
  const active = playerById(state, r3.activePlayer);
  return (
    <div className="absolute inset-0 flex gap-10 px-[60px] pt-[56px] pb-[40px]">
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div className="eyebrow text-[28px]">{t('rounds.r3.title')}</div>
          {state.phase === 'R3_PICK' && active && <div className="text-[34px] font-bold text-[#ffc93c]">{t('dashboard.r3.picking', { name: active.name })}</div>}
        </div>
        <Board state={state} />
      </div>
      <div className="min-w-0 flex-1 pt-14">
        <Podiums state={state} />
      </div>
      <AnimatePresence>{state.phase === 'R3_QUESTION' && <QuestionOverlay key="q" state={state} />}</AnimatePresence>
      <AnimatePresence>{state.phase === 'R3_RESULT' && <ResultBanner key="r" state={state} />}</AnimatePresence>
    </div>
  );
}
