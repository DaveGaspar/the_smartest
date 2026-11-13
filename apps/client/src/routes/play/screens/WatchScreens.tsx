import type { PlayerState } from '@smartest/shared';
import { useTranslation } from 'react-i18next';
import { roundOfPhase } from '@/lib/game';
import { cn } from '@/lib/utils';
import { Centered } from './common';

/** Mini live leaderboard (spectators, results). */
export function MiniLeaderboard({ state }: { state: PlayerState }) {
  const round = roundOfPhase(state);
  const players = state.players
    .filter((p) => p.status === 'active' || p.eliminatedAfter === round)
    .sort((a, b) => b.scores[round] - a.scores[round]);
  return (
    <div className="w-full space-y-1.5">
      {players.map((p, i) => (
        <div
          key={p.id}
          className={cn('flex items-center gap-3 rounded-xl px-3 py-2', p.id === state.me?.id ? 'bg-sky-500/25' : 'bg-white/5', p.status !== 'active' && 'opacity-50')}
        >
          <span className="w-6 text-right text-sm font-bold text-white/50">{i + 1}</span>
          <span className="text-xl">{p.avatar}</span>
          <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
          <span className="tabular font-black">{p.scores[round]}</span>
        </div>
      ))}
    </div>
  );
}

/** Eliminated players: the live leaderboard and the current phase. */
export function SpectatorScreen({ state }: { state: PlayerState }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-1 flex-col gap-5">
      <div className="rounded-2xl bg-white/5 p-4 text-center">
        <div className="text-lg font-bold">{t('player.spectator')}</div>
        <div className="text-sm text-white/60">{t('player.phaseNow', { phase: t(`rounds.${state.phase}`) })}</div>
      </div>
      <MiniLeaderboard state={state} />
    </div>
  );
}

/** Results screen on a phone: your rank and whether you go through. */
export function ResultsScreen({ state }: { state: PlayerState }) {
  const { t } = useTranslation();
  const res = state.results!;
  const me = state.me!;
  const rank = res.ranking.indexOf(me.id) + 1;
  const advancing = res.override ?? (res.skipped ? res.ranking : [...res.sure, ...(res.tieWinners ?? [])]);
  return (
    <div className="flex flex-1 flex-col gap-5">
      {rank > 0 && (
        <div className="rounded-2xl bg-white/5 p-5 text-center">
          <div className="text-4xl font-black">{t('player.yourRank', { place: rank })}</div>
          {res.revealed && (
            <div className={cn('mt-2 text-2xl font-black', advancing.includes(me.id) ? 'text-emerald-400' : 'text-red-400')}>
              {advancing.includes(me.id) ? t('player.advanced') : t('player.eliminated')}
            </div>
          )}
        </div>
      )}
      <MiniLeaderboard state={state} />
    </div>
  );
}

/** Intros and in-between phases: look at the big screen. */
export function WatchScreen({ state }: { state: PlayerState }) {
  const { t } = useTranslation();
  const me = state.me!;
  return (
    <Centered icon={me.avatar} title={t(`rounds.${state.phase}`)} hint={t('player.watching')}>
      <div className="text-sm text-white/50">{me.name}</div>
    </Centered>
  );
}
