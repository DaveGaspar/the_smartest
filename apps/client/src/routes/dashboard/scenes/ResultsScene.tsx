import type { PublicPlayer, PublicState, ScoreRound } from '@smartest/shared';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { CountUp } from '@/components/game/CountUp';
import { PLAYER_HEX } from '@/lib/game';
import { cn } from '@/lib/utils';

export type RowStatus = 'advance' | 'out' | 'tie' | null;

/** Animated leaderboard: rows reorder with layout animation and scores count up. */
export function Leaderboard({
  players,
  round,
  status,
  rowHeight = 92,
  columns = 1,
}: {
  players: PublicPlayer[];
  round: ScoreRound;
  status?: (p: PublicPlayer) => RowStatus;
  rowHeight?: number;
  columns?: 1 | 2;
}) {
  const { t } = useTranslation();
  const sorted = [...players].sort((a, b) => b.scores[round] - a.scores[round]);
  return (
    <div className={cn('grid gap-4', columns === 2 && 'grid-flow-col grid-cols-2')} style={columns === 2 ? { gridTemplateRows: `repeat(${Math.ceil(sorted.length / 2)}, auto)` } : undefined}>
      {sorted.map((p, i) => {
        const st = status?.(p) ?? null;
        const color = p.color ? PLAYER_HEX[p.color] : null;
        return (
          <motion.div
            key={p.id}
            layout
            transition={{ type: 'spring', stiffness: 220, damping: 26 }}
            className={cn(
              'glass flex items-center gap-6 rounded-[26px] px-7',
              st === 'out' && 'opacity-35 grayscale',
              st === 'tie' && 'ring-4 ring-[#ffc93c]/80',
            )}
            style={{ height: rowHeight, ...(color ? { boxShadow: `inset 8px 0 0 ${color}` } : {}) }}
          >
            <div className="tabular w-[64px] text-center text-[44px] font-black text-white/50" style={{ fontStretch: '80%' }}>
              {i + 1}
            </div>
            <div className="text-[52px]">{p.avatar}</div>
            <div className="min-w-0 flex-1 truncate text-[44px] font-extrabold" style={{ fontStretch: '85%' }}>
              {p.name}
            </div>
            {st === 'advance' && <div className="rounded-full bg-[#3bff8a]/20 px-5 py-1 text-[26px] font-bold text-[#3bff8a]">{t('dashboard.goesThrough')}</div>}
            {st === 'tie' && <div className="rounded-full bg-[#ffc93c]/20 px-5 py-1 text-[26px] font-bold text-[#ffc93c]">{t('dashboard.tie')}</div>}
            <CountUp value={p.scores[round]} className="tabular w-[120px] text-right text-[60px] font-black text-white" />
          </motion.div>
        );
      })}
    </div>
  );
}

export function ResultsScene({ state }: { state: PublicState }) {
  const { t } = useTranslation();
  const res = state.results;
  if (!res) return null;
  const eligible = state.players.filter((p) => res.ranking.includes(p.id));
  const advancing = res.override ?? (res.skipped ? res.ranking : [...res.sure, ...(res.tieWinners ?? [])]);
  const status = (p: PublicPlayer): RowStatus => {
    if (res.revealed) return advancing.includes(p.id) ? 'advance' : 'out';
    if (!res.override && !res.tieWinners && res.tied.includes(p.id)) return 'tie';
    return null;
  };
  const title = res.round === 'r1' ? t('rounds.R1_RESULTS') : res.round === 'r2' ? t('rounds.R2_RESULTS') : t('rounds.R3_RESULTS');
  const pendingTie = !res.revealed && !res.override && res.tied.length > 0 && !res.tieWinners;
  return (
    <div className="absolute inset-0 flex flex-col px-[140px] pt-[60px] pb-[60px]">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <div className="eyebrow text-[28px]">{t('dashboard.leaderboard')}</div>
          <h1 className="display-title gradient-title text-[100px]">{title}</h1>
        </div>
        {res.revealed && res.round !== 'r3' && <div className="pb-4 text-[38px] font-bold text-[#3bff8a]">{t('dashboard.advances')}</div>}
        {pendingTie && (
          <motion.div className="pb-4 text-[38px] font-bold text-[#ffc93c]" animate={{ opacity: [0.6, 1, 0.6] }} transition={{ repeat: Infinity, duration: 1.6 }}>
            {t('dashboard.tieBreakFor', { count: res.tieSlots })}
          </motion.div>
        )}
      </div>
      <div className="min-h-0 flex-1">
        <Leaderboard players={eligible} round={res.round} status={status} columns={eligible.length > 6 ? 2 : 1} rowHeight={eligible.length > 6 ? 104 : 96} />
      </div>
    </div>
  );
}
