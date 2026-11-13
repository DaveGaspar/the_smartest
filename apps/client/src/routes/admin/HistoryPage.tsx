import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useApi } from './content/data';

interface HistoryRow {
  id: string;
  status: 'finished' | 'aborted';
  title: string;
  createdAt: number;
  endedAt: number | null;
  standings: { id: string; name: string; avatar: string; place: number; scores: { r1: number; r2: number; r3: number } }[] | null;
}

export function HistoryPage() {
  const { t, i18n } = useTranslation();
  const history = useApi<HistoryRow[]>('/api/game/history');
  const fmt = new Intl.DateTimeFormat(i18n.language === 'en' ? 'en-GB' : 'hy-AM', { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('admin.nav.history')}</h1>
      {history.data?.length === 0 && <p className="text-muted-foreground">{t('admin.history.none')}</p>}
      {history.data?.map((g) => (
        <Card key={g.id}>
          <CardHeader className="flex flex-row flex-wrap items-center gap-3">
            <CardTitle className="text-base">{fmt.format(new Date(g.createdAt))}</CardTitle>
            <Badge variant={g.status === 'finished' ? 'secondary' : 'outline'}>{t(`admin.history.${g.status}`)}</Badge>
          </CardHeader>
          <CardContent className="space-y-1">
            {(g.standings ?? []).slice(0, 12).map((s) => (
              <div key={s.id} className="flex min-h-10 items-center gap-3">
                <span className="tabular w-6 text-right font-bold">{s.place}</span>
                <span className="text-xl">{s.avatar}</span>
                <span className="flex-1 font-medium">{s.name}</span>
                <span className="tabular text-sm text-muted-foreground">
                  {s.scores.r1} · {s.scores.r2} · {s.scores.r3}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
