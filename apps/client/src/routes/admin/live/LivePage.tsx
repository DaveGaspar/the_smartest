import type { AdminState } from '@smartest/shared';
import { AlertTriangle, Flag, Wand2, Zap } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { tMessage } from '@/i18n';
import { ApiError, api } from '@/lib/api';
import { useAdminStore } from '@/store/surface';
import { useAdminAction } from '../useAction';
import { LiveHeader } from './LiveHeader';
import { DecipherPanel } from './DecipherPanel';
import { R2Panel } from './R2Panel';
import { R3Panel } from './R3Panel';
import { EndPanel, IntroPanel, LobbyPanel, R1Panel, ResultsPanel, TiebreakPanel } from './panels';
import { PrimaryButton } from './PrimaryButton';
import { Scoreboard } from './Scoreboard';
import { Toolbar } from './Toolbar';

function NoGame() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const quick = async () => {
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
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg" className="h-12">
            <Link to="/admin/new">
              <Wand2 />
              {t('admin.wizard.title')}
            </Link>
          </Button>
          <Button size="lg" variant="outline" className="h-12" onClick={quick} disabled={busy}>
            <Zap />
            {t('admin.wizard.quickGame')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function PhasePanel({ admin }: { admin: AdminState }) {
  const p = admin.game.phase;
  if (p === 'LOBBY') return <LobbyPanel admin={admin} />;
  if (p === 'R1_QUESTION' || p === 'R1_REVEAL') return <R1Panel admin={admin} />;
  if (p.endsWith('_RESULTS') && p !== 'DECIPHER_RESULTS') return <ResultsPanel admin={admin} />;
  if (p.startsWith('TIEBREAK')) return <TiebreakPanel admin={admin} />;
  if (p.startsWith('DECIPHER')) return <DecipherPanel admin={admin} />;
  if (p.startsWith('R2_')) return <R2Panel admin={admin} />;
  if (p.startsWith('R3_')) return <R3Panel admin={admin} />;
  if (p === 'WINNER' || p === 'ABORTED') return <EndPanel admin={admin} />;
  return <IntroPanel admin={admin} />;
}

function WinnerDecided({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const { run } = useAdminAction();
  if (!admin.winnerDecided) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-warning bg-warning/10 px-4 py-3">
      <Flag className="size-5 text-warning" />
      <span className="flex-1 text-sm">{t('admin.live.winnerDecidedHint')}</span>
      <Button className="min-h-11" onClick={() => void run({ type: 'endGameDecided' })}>
        {t('admin.live.endGameDecided')}
      </Button>
    </div>
  );
}

export function LivePage() {
  const { t } = useTranslation();
  const admin = useAdminStore((s) => s.state);
  const ready = useAdminStore((s) => s.ready);
  if (!ready) return <p className="text-muted-foreground">{t('common.loading')}</p>;
  if (!admin) return <NoGame />;

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] flex-col gap-4">
      <LiveHeader admin={admin} />
      {admin.warnings.map((w, i) => (
        <div key={i} className="flex items-center gap-2 rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning">
          <AlertTriangle className="size-4 flex-none" />
          {tMessage(w)}
        </div>
      ))}
      <WinnerDecided admin={admin} />
      <div className="grid flex-1 gap-4 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          <PhasePanel admin={admin} />
        </div>
        {admin.game.phase !== 'LOBBY' && (
          <div>
            <Scoreboard admin={admin} />
          </div>
        )}
      </div>
      <Toolbar admin={admin} />
      <PrimaryButton admin={admin} />
    </div>
  );
}
