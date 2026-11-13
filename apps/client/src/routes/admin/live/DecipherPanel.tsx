import { type AdminState, encodeWord, validateWord } from '@smartest/shared';
import { SkipForward } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Confirm } from '@/components/admin/ConfirmButton';
import { KeypadLegend } from '@/components/game/KeypadLegend';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useAdminAction } from '../useAction';

export function DecipherPanel({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const { run } = useAdminAction();
  const g = admin.game;
  const d = g.decipher;
  const lang = d.lang ?? g.display.language;
  const word = lang === 'hy' ? d.word_hy : d.word_en;
  const valid = validateWord(word, lang).ok;
  const hint = lang === 'hy' ? d.hint_hy : d.hint_en;
  const active = g.players.filter((p) => p.status === 'active');
  const solveOf = (id: string) => d.solves.find((s) => s.playerId === id);
  const sorted = [...active].sort((a, b) => (solveOf(a.id)?.ms ?? Infinity) - (solveOf(b.id)?.ms ?? Infinity));

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center gap-3">
          <CardTitle>{t('rounds.decipher.title')}</CardTitle>
          <Badge variant="outline">
            {t('admin.decipherLive.language')}: {lang === 'hy' ? t('common.langHy') : t('common.langEn')}
          </Badge>
          <div className="flex-1" />
          {g.phase !== 'DECIPHER_RESULTS' && (
            <Confirm title={t('admin.decipherLive.skipConfirm')} onConfirm={() => run({ type: 'skipDecipher' })}>
              <Button variant="outline" className="min-h-11">
                <SkipForward />
                {t('admin.decipherLive.skip')}
              </Button>
            </Confirm>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {!valid ? (
            <p className="text-warning">{t('admin.decipherLive.noWord')}</p>
          ) : (
            <div className="flex flex-wrap items-end gap-8">
              <div>
                <div className="text-xs text-muted-foreground uppercase">{t('admin.decipherLive.word')}</div>
                <div className="text-4xl font-black tracking-widest">{word}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground uppercase">{t('admin.decipherLive.code')}</div>
                <div className="font-mono text-3xl font-black tracking-[0.3em] text-primary">{encodeWord(word, lang).join('')}</div>
              </div>
              {hint && <div className="text-lg text-warning">{hint}</div>}
            </div>
          )}
          {g.phase === 'DECIPHER_INTRO' && <p className="text-sm text-muted-foreground">{t('admin.decipherLive.languageNote')}</p>}
          <KeypadLegend lang={lang} />
        </CardContent>
      </Card>
      <Card>
        <CardContent className="space-y-1 pt-6">
          {sorted.map((p) => {
            const s = solveOf(p.id);
            return (
              <div key={p.id} className={cn('flex min-h-12 items-center gap-3 rounded-lg px-2', s && 'bg-success/10')}>
                <span className="text-xl">{p.avatar}</span>
                <span className="flex-1 font-medium">{p.name}</span>
                <span className="text-sm text-muted-foreground">{t('admin.decipherLive.attempts', { count: d.attempts[p.id] ?? 0 })}</span>
                {s && <Badge className="bg-success text-black">{t('admin.decipherLive.solvedIn', { value: (s.ms / 1000).toFixed(1) })}</Badge>}
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
