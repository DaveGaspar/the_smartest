import { type AdminState, PLAYER_COLORS } from '@smartest/shared';
import { Check, Undo2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PLAYER_HEX } from '@/lib/game';
import { loc, useLang } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useAdminAction } from '../useAction';
import { AudioControls, QuestionView } from './QuestionView';

export function R3Panel({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const lang = useLang();
  const { run, busy } = useAdminAction();
  const g = admin.game;
  const r3 = g.r3;
  const n = r3.finalists.length;
  const total = g.settings.r3TurnsPerPlayer * n;
  const activeId = n ? r3.finalists[r3.turn % n] : undefined;
  const active = g.players.find((p) => p.id === activeId);
  const colorOf = (id: string | null | undefined) => {
    const i = id ? r3.finalists.indexOf(id) : -1;
    return i >= 0 ? PLAYER_HEX[PLAYER_COLORS[i] ?? 'green'] : null;
  };
  const activeHex = colorOf(activeId) ?? '#fff';
  const picking = g.phase === 'R3_PICK';
  const asking = g.phase === 'R3_QUESTION';
  const cell = r3.active !== null ? r3.cells[r3.active] : undefined;
  const q = asking && cell?.questionId ? g.content.questions[cell.questionId] : undefined;
  const bonusPlayer = r3.bonus ? g.players.find((p) => p.id === r3.bonus!.playerId) : undefined;

  if (g.phase === 'R3_INTRO') {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">{t('admin.live.noQuestionYet')}</CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center gap-3">
          <CardTitle className="flex items-center gap-2 text-xl">
            <span className="size-4 rounded-full" style={{ background: activeHex }} />
            {active?.avatar} {picking ? t('admin.r3.pickFor', { name: active?.name ?? '' }) : active?.name}
          </CardTitle>
          <Badge variant="outline">{t('admin.r3.turn', { n: Math.min(r3.turn + (asking || picking ? 1 : 0), total), total })}</Badge>
          {bonusPlayer && <Badge className="bg-warning text-black">{t('admin.r3.bonus', { name: bonusPlayer.name })}</Badge>}
          <div className="flex-1" />
          <Button variant="outline" className="min-h-11" disabled={r3.history.length === 0 || asking} onClick={() => void run({ type: 'undo' })}>
            <Undo2 />
            {t('admin.r3.undo')}
          </Button>
        </CardHeader>
        <CardContent className="space-y-5">
          {asking && q && (
            <>
              <div className="text-sm text-muted-foreground">
                {t('admin.r3.cellInfo', { topic: loc(g.content.topics[r3.rows[Math.floor(r3.active! / r3.size)]!], 'name', lang), points: cell?.points ?? 0 })}
              </div>
              <QuestionView question={q} />
              <AudioControls admin={admin} />
              <div className="grid grid-cols-2 gap-3">
                <Button className="h-24 flex-col gap-1 bg-success text-2xl font-black text-black hover:bg-success/90" disabled={busy} onClick={() => void run({ type: 'r3Mark', correct: true })}>
                  <Check className="size-8" />
                  {t('admin.r3.correct')}
                </Button>
                <Button className="h-24 flex-col gap-1 bg-destructive text-2xl font-black text-white hover:bg-destructive/90" disabled={busy} onClick={() => void run({ type: 'r3Mark', correct: false })}>
                  <X className="size-8" />
                  {t('admin.r3.wrong')}
                </Button>
              </div>
            </>
          )}

          {/* Grid: tap an open cell to pick for the active player. */}
          <div className="overflow-x-auto">
            <div className="inline-grid gap-1.5" style={{ gridTemplateColumns: `minmax(7rem, auto) repeat(${r3.size}, 3.25rem)` }}>
              {r3.rows.map((topicId, r) => (
                <div key={r} className="contents">
                  <div className="flex items-center truncate pr-2 text-xs font-medium">
                    {g.content.topics[topicId]?.emoji} {loc(g.content.topics[topicId], 'name', lang)}
                  </div>
                  {Array.from({ length: r3.size }, (_, c) => {
                    const i = r * r3.size + c;
                    const x = r3.cells[i]!;
                    const owner = colorOf(x.owner);
                    const open = !x.owner && !!x.questionId;
                    return (
                      <button
                        key={i}
                        type="button"
                        disabled={!picking || !open}
                        onClick={() => void run({ type: 'pickCell', cell: i })}
                        title={!x.owner && !x.questionId ? t('admin.r3.deadCell') : undefined}
                        className={cn(
                          'flex h-12 items-center justify-center rounded-lg text-lg font-black',
                          !owner && 'bg-secondary',
                          !x.owner && !x.questionId && 'opacity-25',
                          picking && open && 'ring-2 ring-primary hover:bg-primary/30',
                          r3.active === i && 'ring-4 ring-white',
                          r3.bonus?.cells.includes(i) && 'outline-3 outline-warning',
                        )}
                        style={owner ? { background: owner, color: '#0a0b2a' } : undefined}
                      >
                        {!x.owner && x.questionId ? x.points : ''}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
