import type { AdminState, Player, ScoreRound } from '@smartest/shared';
import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { roundOfPhase } from '@/lib/game';
import { cn } from '@/lib/utils';
import { useAdminAction } from '../useAction';

function SetScoreDialog({ player, round, value, onClose }: { player: Player; round: ScoreRound; value: number; onClose: () => void }) {
  const { t } = useTranslation();
  const { run } = useAdminAction();
  const [v, setV] = useState(String(value));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {t('admin.live.setScore')} · {player.name} · {t(`rounds.tag.${round}`)}
          </DialogTitle>
        </DialogHeader>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run({ type: 'scoreSet', playerId: player.id, round, value: Number(v) || 0 })) onClose();
          }}
          className="space-y-4"
        >
          <Input type="number" value={v} onChange={(e) => setV(e.target.value)} className="h-12 text-xl" autoFocus />
          <DialogFooter>
            <Button type="submit" className="min-h-11">
              {t('common.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Live scoreboard with ±1 and "set score" per player. */
export function Scoreboard({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const { run } = useAdminAction();
  const g = admin.game;
  const current = roundOfPhase({ phase: g.phase, tiebreak: g.tiebreak ? { round: g.tiebreak.round } as never : null, results: g.results });
  const [round, setRound] = useState<ScoreRound | null>(null);
  const r = round ?? current;
  const [editing, setEditing] = useState<Player | null>(null);
  const online = new Set(admin.online);
  const players = g.players
    .filter((p) => p.status !== 'kicked')
    .sort((a, b) => (admin.scores[b.id]?.[r] ?? 0) - (admin.scores[a.id]?.[r] ?? 0));

  return (
    <Card className="gap-3">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">{t('admin.live.scoreboard')}</CardTitle>
        <div className="inline-flex rounded-lg bg-secondary p-0.5">
          {(['r1', 'r2', 'r3'] as const).map((x) => (
            <button
              key={x}
              type="button"
              onClick={() => setRound(x)}
              className={cn('min-h-9 rounded-md px-2.5 text-xs font-semibold', r === x ? 'bg-background shadow' : 'text-muted-foreground')}
            >
              {t(`rounds.tag.${x}`)}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-1 px-3">
        {players.map((p) => {
          const score = admin.scores[p.id]?.[r] ?? 0;
          return (
            <div key={p.id} className={cn('flex min-h-12 items-center gap-2 rounded-lg px-2', p.status === 'eliminated' && 'opacity-50')}>
              <span className={cn('size-2 flex-none rounded-full', online.has(p.id) ? 'bg-success' : 'bg-destructive')} />
              <span className="text-xl">{p.avatar}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
              <Button variant="ghost" size="icon" className="size-10" aria-label="-1" onClick={() => void run({ type: 'scoreAdjust', playerId: p.id, round: r, delta: -1 })}>
                <Minus />
              </Button>
              <button type="button" className="tabular w-10 rounded-md py-1 text-center text-lg font-black hover:bg-accent" onClick={() => setEditing(p)} title={t('admin.live.setScore')}>
                {score}
              </button>
              <Button variant="ghost" size="icon" className="size-10" aria-label="+1" onClick={() => void run({ type: 'scoreAdjust', playerId: p.id, round: r, delta: 1 })}>
                <Plus />
              </Button>
            </div>
          );
        })}
      </CardContent>
      {editing && <SetScoreDialog player={editing} round={r} value={admin.scores[editing.id]?.[r] ?? 0} onClose={() => setEditing(null)} />}
    </Card>
  );
}
