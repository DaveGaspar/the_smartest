import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAdminStore } from '@/store/surface';
import { Button } from '@/components/ui/button';
import { KickButton, RenameButton } from './PlayerControls';
import { useAdminAction } from './useAction';

export function PlayersPage() {
  const { t } = useTranslation();
  const admin = useAdminStore((s) => s.state);
  const { run } = useAdminAction();
  if (!admin) return <p className="text-muted-foreground">{t('admin.noGame')}</p>;
  const online = new Set(admin.online);
  const players = admin.game.players;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('admin.nav.players')}</CardTitle>
      </CardHeader>
      <CardContent className="divide-y divide-border">
        {players.length === 0 && <p className="py-4 text-muted-foreground">{t('admin.noPlayers')}</p>}
        {players.map((p) => (
          <div key={p.id} className="flex min-h-14 items-center gap-3 py-2">
            <span className="text-2xl">{p.avatar}</span>
            <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
            {!online.has(p.id) && p.status !== 'kicked' && <Badge variant="outline">{t('admin.offline')}</Badge>}
            <Badge variant={p.status === 'active' ? 'secondary' : 'outline'}>{t(`admin.status.${p.status}`)}</Badge>
            {p.status !== 'kicked' && (
              <>
                {admin.game.phase !== 'LOBBY' && (
                  <Button
                    variant="outline"
                    className="min-h-11"
                    onClick={() => void run({ type: 'setAdvance', playerId: p.id, advance: p.status !== 'active' })}
                  >
                    {p.status === 'active' ? t('admin.forceEliminate') : t('admin.forceAdvance')}
                  </Button>
                )}
                <RenameButton player={p} />
                <KickButton player={p} />
              </>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
