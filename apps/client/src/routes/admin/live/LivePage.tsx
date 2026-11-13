import { MonitorCheck, MonitorX } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { LanguageToggle } from '@/components/game/LanguageToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { tMessage } from '@/i18n';
import { ApiError, api } from '@/lib/api';
import { joinUrlFor } from '@/lib/hooks';
import { useAdminStore } from '@/store/surface';
import { KickButton, RenameButton } from '../PlayerControls';
import { useAdminAction } from '../useAction';

function NoGame() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    try {
      await api('/api/game/quick', { method: 'POST', json: {} });
    } catch (err) {
      toast.error(tMessage(err instanceof ApiError ? err.error : { key: 'errors.server' }));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="mx-auto max-w-lg">
      <CardHeader>
        <CardTitle>{t('admin.noGame')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-muted-foreground">{t('admin.noGameHint')}</p>
        <Button size="lg" className="h-12" onClick={open} disabled={busy}>
          {t('admin.openLobby')}
        </Button>
      </CardContent>
    </Card>
  );
}

export function LivePage() {
  const { t } = useTranslation();
  const admin = useAdminStore((s) => s.state);
  const ready = useAdminStore((s) => s.ready);
  const { run } = useAdminAction();
  if (!ready) return <p className="text-muted-foreground">{t('common.loading')}</p>;
  if (!admin) return <NoGame />;

  const g = admin.game;
  const online = new Set(admin.online);
  const seated = g.players.filter((p) => p.status !== 'kicked');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Badge className="h-8 px-3 text-sm">{t(`rounds.${g.phase}`)}</Badge>
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          {admin.dashboards > 0 ? <MonitorCheck className="size-4 text-success" /> : <MonitorX className="size-4 text-destructive" />}
          {admin.dashboards > 0 ? t('admin.dashboardOnline') : t('admin.dashboardOffline')}
        </span>
        <span className="text-sm text-muted-foreground">
          {t('admin.playersOnline', { online: seated.filter((p) => online.has(p.id)).length, total: seated.length })}
        </span>
        <div className="flex-1" />
        <span className="text-sm text-muted-foreground">{t('admin.dashboardLanguage')}</span>
        <LanguageToggle
          value={g.display.language}
          onChange={(language) => void run({ type: 'display', patch: { language } })}
          className="bg-secondary"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader>
            <CardTitle>{t('admin.nav.players')}</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {seated.length === 0 && <p className="py-4 text-muted-foreground">{t('admin.noPlayers')}</p>}
            {seated.map((p) => (
              <div key={p.id} className="flex min-h-14 items-center gap-3 py-1">
                <span className="text-2xl">{p.avatar}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                {!online.has(p.id) && <Badge variant="outline">{t('admin.offline')}</Badge>}
                <RenameButton player={p} />
                <KickButton player={p} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.joinAddress')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-lg bg-secondary px-3 py-2 font-mono text-sm break-all">{joinUrlFor(admin.joinHost)}</div>
            {admin.lanHosts.length > 1 && (
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">{t('admin.advertisedIp')}</div>
                <Select value={admin.joinHost} onValueChange={(host) => void run({ type: 'display', patch: { advertisedHost: host } })}>
                  <SelectTrigger className="h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {admin.lanHosts.map((h) => (
                      <SelectItem key={h} value={h}>
                        {h}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
