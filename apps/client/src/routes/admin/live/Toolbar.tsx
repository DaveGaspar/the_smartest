import type { AdminState } from '@smartest/shared';
import { Ban, FastForward, ListOrdered, MonitorPause, QrCode, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Confirm } from '@/components/admin/ConfirmButton';
import { LanguageToggle } from '@/components/game/LanguageToggle';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { useAdminAction } from '../useAction';

function Toggle({ on, onClick, icon: Icon, label }: { on: boolean; onClick: () => void; icon: typeof QrCode; label: string }) {
  return (
    <Button variant={on ? 'default' : 'outline'} className="min-h-11" onClick={onClick} aria-pressed={on} aria-label={label} title={label}>
      <Icon />
      <span className="hidden md:inline">{label}</span>
    </Button>
  );
}

function SoundMenu({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const { run } = useAdminAction();
  const v = admin.game.volume;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="min-h-11" aria-label={t('admin.toolbar.sound')}>
          {v.muted ? <VolumeX /> : <Volume2 />}
          <span className="hidden md:inline">{t('admin.toolbar.sound')}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-72 space-y-4 p-4">
        <label className="flex min-h-10 items-center justify-between gap-3 text-sm">
          {t('admin.toolbar.mute')}
          <Switch checked={v.muted} onCheckedChange={(muted) => void run({ type: 'volume', patch: { muted } })} />
        </label>
        {(['master', 'music', 'sfx'] as const).map((k) => (
          <div key={k} className="space-y-2">
            <div className="text-sm">{t(`admin.toolbar.${k}`)}</div>
            <Slider value={[Math.round(v[k] * 100)]} max={100} step={5} onValueCommit={([x]) => void run({ type: 'volume', patch: { [k]: (x ?? 0) / 100 } })} />
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Toolbar({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const { run } = useAdminAction();
  const g = admin.game;
  const d = g.display;
  const ended = g.phase === 'WINNER' || g.phase === 'ABORTED';
  const canSkip = ['R1_QUESTION', 'R1_REVEAL', 'R2_TURN', 'R3_QUESTION', 'TIEBREAK_QUESTION'].includes(g.phase);
  const canEnd = !ended && g.phase !== 'LOBBY' && !g.phase.endsWith('_RESULTS') && !g.phase.startsWith('TIEBREAK');
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2">
      <LanguageToggle value={d.language} onChange={(language) => void run({ type: 'display', patch: { language } })} className="bg-secondary" />
      <Toggle on={d.showQr} icon={QrCode} label={t('admin.toolbar.showQr')} onClick={() => void run({ type: 'display', patch: { showQr: !d.showQr } })} />
      <Toggle on={d.holding} icon={MonitorPause} label={t('admin.toolbar.holding')} onClick={() => void run({ type: 'display', patch: { holding: !d.holding } })} />
      <Toggle on={d.leaderboard} icon={ListOrdered} label={t('admin.toolbar.leaderboard')} onClick={() => void run({ type: 'display', patch: { leaderboard: !d.leaderboard } })} />
      <SoundMenu admin={admin} />
      <div className="flex-1" />
      {canSkip && (
        <Button variant="outline" className="min-h-11" aria-label={t('admin.toolbar.skipQuestion')} onClick={() => void run({ type: 'skipQuestion' })}>
          <SkipForward />
          <span className="hidden md:inline">{t('admin.toolbar.skipQuestion')}</span>
        </Button>
      )}
      {canEnd && (
        <Confirm title={t('admin.toolbar.endRoundConfirm')} onConfirm={() => run({ type: 'endRoundEarly' })}>
          <Button variant="outline" className="min-h-11" aria-label={t('admin.toolbar.endRoundEarly')}>
            <FastForward />
            <span className="hidden md:inline">{t('admin.toolbar.endRoundEarly')}</span>
          </Button>
        </Confirm>
      )}
      {!ended && (
        <Confirm title={t('admin.toolbar.abortConfirm')} onConfirm={() => run({ type: 'abort' })}>
          <Button variant="outline" className={cn('min-h-11 text-destructive')} aria-label={t('admin.toolbar.abort')}>
            <Ban />
            <span className="hidden md:inline">{t('admin.toolbar.abort')}</span>
          </Button>
        </Confirm>
      )}
    </div>
  );
}
