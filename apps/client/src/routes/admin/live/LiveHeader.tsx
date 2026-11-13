import type { AdminState } from '@smartest/shared';
import { MonitorCheck, MonitorX, Pause, Play, Plus, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { secondsLeft } from '@/components/game/Timer';
import { useCountdown } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useAdminAction } from '../useAction';

function BigTimer({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const { run } = useAdminAction();
  const timer = admin.game.timer;
  const ms = useCountdown(timer);
  if (!timer) return null;
  const sec = secondsLeft(ms);
  return (
    <div className="flex items-center gap-2">
      <div
        className={cn(
          'tabular min-w-[4.5rem] rounded-xl px-3 py-1 text-center text-4xl font-black',
          timer.expired ? 'bg-destructive/20 text-destructive' : sec <= 5 && timer.running ? 'bg-destructive/20 text-destructive' : 'bg-secondary',
          !timer.running && !timer.expired && 'opacity-70',
        )}
        title={timer.waitingForAudio ? t('admin.live.waitingAudio') : undefined}
      >
        {sec}
      </div>
      {timer.waitingForAudio ? (
        <Button className="min-h-11" onClick={() => void run({ type: 'timer', op: 'start' })}>
          <Play />
          {t('admin.live.startTimer')}
        </Button>
      ) : timer.running ? (
        <Button variant="secondary" size="icon" className="size-11" aria-label={t('admin.live.pause')} title={t('admin.live.pause')} onClick={() => void run({ type: 'timer', op: 'pause' })}>
          <Pause />
        </Button>
      ) : (
        !timer.expired && (
          <Button size="icon" className="size-11" aria-label={t('admin.live.resume')} title={t('admin.live.resume')} onClick={() => void run({ type: 'timer', op: 'resume' })}>
            <Play />
          </Button>
        )
      )}
      <Button variant="secondary" className="min-h-11" onClick={() => void run({ type: 'timer', op: 'add', ms: 10_000 })}>
        <Plus />
        {t('admin.live.addTime')}
      </Button>
    </div>
  );
}

export function LiveHeader({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const g = admin.game;
  const online = new Set(admin.online);
  const seated = g.players.filter((p) => p.status !== 'kicked');
  const onlineCount = seated.filter((p) => online.has(p.id)).length;
  const r1 = g.phase === 'R1_QUESTION' || g.phase === 'R1_REVEAL';
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card px-4 py-3">
      <Badge className="h-8 px-3 text-sm">{t(`rounds.${g.phase}`)}</Badge>
      {r1 && <span className="text-sm font-semibold">{t('admin.live.questionOf', { n: g.r1.index + 1, total: g.r1.questionIds.length })}</span>}
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground" title={admin.dashboards > 0 ? t('admin.dashboardOnline') : t('admin.dashboardOffline')}>
        {admin.dashboards > 0 ? <MonitorCheck className="size-4 text-success" /> : <MonitorX className="size-4 text-destructive" />}
        <span className="hidden sm:inline">{admin.dashboards > 0 ? t('admin.dashboardOnline') : t('admin.dashboardOffline')}</span>
      </span>
      <span className={cn('flex items-center gap-1.5 text-sm', onlineCount < seated.length ? 'text-warning' : 'text-muted-foreground')}>
        <Users className="size-4" />
        {t('admin.playersOnline', { online: onlineCount, total: seated.length })}
      </span>
      <div className="flex-1" />
      <BigTimer admin={admin} />
    </div>
  );
}
