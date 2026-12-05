import { type AdminState, OPTION_LETTERS, advancingIds } from '@smartest/shared';
import { Check, Gavel, Plus, RotateCcw, Trophy } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Confirm } from '@/components/admin/ConfirmButton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { tMessage } from '@/i18n';
import { ApiError, api } from '@/lib/api';
import { joinUrlFor, locArray, useLang } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { KickButton, RenameButton } from '../PlayerControls';
import { useAdminAction } from '../useAction';
import { AudioControls, QuestionView } from './QuestionView';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const nameOf = (admin: AdminState, id: string) => admin.game.players.find((p) => p.id === id);

export function LobbyPanel({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const { run } = useAdminAction();
  const online = new Set(admin.online);
  const seated = admin.game.players.filter((p) => p.status !== 'kicked');
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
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
      <Card className="h-fit">
        <CardHeader>
          <CardTitle>{t('admin.joinAddress')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-lg bg-secondary px-3 py-2 font-mono text-sm break-all">{joinUrlFor(admin.joinHost, admin.publicUrl)}</div>
          {!admin.publicUrl && admin.lanHosts.length > 1 && (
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
  );
}

export function IntroPanel({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardContent className="py-8 text-center">
        <div className="text-3xl font-black">{t(`rounds.${admin.game.phase}`)}</div>
        <p className="mt-2 text-muted-foreground">{t('admin.live.noQuestionYet')}</p>
      </CardContent>
    </Card>
  );
}

export function R1Panel({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const lang = useLang();
  const { run } = useAdminAction();
  const g = admin.game;
  const qid = g.r1.questionIds[g.r1.index];
  const q = qid ? g.content.questions[qid] : undefined;
  const [regrade, setRegrade] = useState<number | null>(null);
  if (!q) return null;
  const answers = g.r1.answers[q.id] ?? {};
  const counts = [0, 1, 2, 3].map((i) => Object.values(answers).filter((a) => a.choice === i).length);
  const active = g.players.filter((p) => p.status === 'active');
  const revealed = g.phase === 'R1_REVEAL';
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-4 pt-6">
          <QuestionView question={q} counts={revealed ? counts : undefined} onOptionClick={revealed ? (i) => i !== q.correctIndex && setRegrade(i) : undefined} />
          {revealed && <p className="text-xs text-muted-foreground">{t('admin.live.regradeHint')}</p>}
          <AudioControls admin={admin} />
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary" className="h-7">
              {t('admin.live.answered', { count: Object.keys(answers).length, total: active.length })}
            </Badge>
            {active.map((p) => (
              <Badge key={p.id} variant={answers[p.id] ? 'default' : 'outline'} className="h-7">
                {p.avatar} {p.name} {answers[p.id] ? `· ${OPTION_LETTERS[answers[p.id]!.choice]}` : ''}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>
      {admin.nextQuestion && (
        <Card className="opacity-80">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">{t('admin.live.nextPreview')}</CardTitle>
          </CardHeader>
          <CardContent>
            <QuestionView question={admin.nextQuestion} large={false} />
          </CardContent>
        </Card>
      )}
      {regrade !== null && (
        <Dialog open onOpenChange={(o) => !o && setRegrade(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('admin.live.regradeConfirm', { option: `${OPTION_LETTERS[regrade]} · ${locArray(q, lang)[regrade]}` })}</DialogTitle>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" className="min-h-11" onClick={() => setRegrade(null)}>
                {t('common.cancel')}
              </Button>
              <Button
                className="min-h-11"
                onClick={async () => {
                  if (await run({ type: 'regrade', questionId: q.id, correctIndex: regrade })) setRegrade(null);
                }}
              >
                {t('common.confirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function DecideTieDialog({ admin, onClose }: { admin: AdminState; onClose: () => void }) {
  const { t } = useTranslation();
  const { run } = useAdminAction();
  const res = admin.game.results!;
  const [chosen, setChosen] = useState<string[]>([]);
  const pool = admin.game.tiebreak ? admin.game.tiebreak.contenders : res.tied;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('admin.results.chooseWinners', { count: res.tieSlots })}</DialogTitle>
        </DialogHeader>
        <div className="space-y-1">
          {res.tied.map((id) => {
            const p = nameOf(admin, id);
            const alreadyWon = admin.game.tiebreak?.winners.includes(id);
            return (
              <label key={id} className={cn('flex min-h-12 items-center gap-3 rounded-lg px-2 hover:bg-accent', !pool.includes(id) && !alreadyWon && 'opacity-50')}>
                <Checkbox
                  checked={chosen.includes(id)}
                  onCheckedChange={(v) => setChosen((c) => (v ? [...c, id] : c.filter((x) => x !== id)))}
                />
                <span className="text-xl">{p?.avatar}</span>
                <span className="font-medium">{p?.name}</span>
                {alreadyWon && <Badge>{t('admin.tiebreak.advanced')}</Badge>}
              </label>
            );
          })}
        </div>
        <DialogFooter>
          <Button
            className="min-h-11"
            disabled={chosen.length !== res.tieSlots}
            onClick={async () => {
              if (await run({ type: 'tieDecide', winners: chosen })) onClose();
            }}
          >
            {t('common.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ResultsPanel({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const { run } = useAdminAction();
  const [deciding, setDeciding] = useState(false);
  const res = admin.game.results;
  if (!res) return null;
  const advancing = advancingIds(res);
  const pendingTie = !res.override && res.tied.length > 0 && !res.tieWinners;
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center gap-3">
        <CardTitle>{t(`rounds.${admin.game.phase}`)}</CardTitle>
        {pendingTie && <Badge className="bg-warning text-black">{t('admin.results.tieInfo', { count: res.tieSlots })}</Badge>}
        {res.override && <Badge variant="secondary">{t('admin.results.manual')}</Badge>}
        <div className="flex-1" />
        {!res.revealed && res.override && (
          <Button variant="ghost" className="min-h-10" onClick={() => void run({ type: 'clearOverride' })}>
            <RotateCcw />
            {t('admin.results.clearOverride')}
          </Button>
        )}
        {!res.revealed && pendingTie && (
          <Button variant="outline" className="min-h-10" onClick={() => setDeciding(true)}>
            <Gavel />
            {t('admin.results.decideTie')}
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-1">
        {res.ranking.map((id, i) => {
          const p = nameOf(admin, id);
          if (!p) return null;
          const score = admin.scores[id]?.[res.round] ?? 0;
          const adv = advancing.includes(id);
          const tied = pendingTie && res.tied.includes(id);
          return (
            <div key={id} className={cn('flex min-h-14 items-center gap-3 rounded-lg px-2', tied && 'bg-warning/10', res.revealed && !adv && 'opacity-50')}>
              <span className="tabular w-6 text-right font-bold text-muted-foreground">{i + 1}</span>
              <span className="text-2xl">{p.avatar}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
              <span className="tabular w-10 text-right text-xl font-black">{score}</span>
              {res.round !== 'r3' &&
                (res.revealed ? (
                  <Badge variant={adv ? 'default' : 'outline'}>{adv ? t('admin.results.advances') : t('admin.results.out')}</Badge>
                ) : (
                  <Button
                    variant={adv ? 'default' : 'outline'}
                    className={cn('min-h-10 min-w-28', tied && 'border-warning text-warning')}
                    onClick={() => void run({ type: 'setAdvance', playerId: id, advance: !adv })}
                  >
                    {adv ? <Check /> : <Plus />}
                    {adv ? t('admin.results.advances') : tied ? t('dashboard.tie') : t('admin.results.out')}
                  </Button>
                ))}
              {res.round === 'r3' && adv && res.revealed && <Trophy className="size-6 text-warning" />}
            </div>
          );
        })}
      </CardContent>
      {deciding && <DecideTieDialog admin={admin} onClose={() => setDeciding(false)} />}
    </Card>
  );
}

export function TiebreakPanel({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const [deciding, setDeciding] = useState(false);
  const tb = admin.game.tiebreak;
  if (!tb) return null;
  const q = tb.questionId ? admin.game.content.questions[tb.questionId] : undefined;
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center gap-2">
          <CardTitle>{t('rounds.tiebreak.title')}</CardTitle>
          <Badge variant="secondary">{t('admin.tiebreak.slots', { count: tb.slots })}</Badge>
          <Badge variant="outline">{t('admin.tiebreak.asked', { count: tb.asked })}</Badge>
          <div className="flex-1" />
          <Button variant="outline" className="min-h-10" onClick={() => setDeciding(true)}>
            <Gavel />
            {t('admin.results.decideTie')}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {tb.asked >= 5 && <p className="text-sm font-semibold text-warning">{t('admin.tiebreak.fastestMode')}</p>}
          {q && admin.game.phase !== 'TIEBREAK_INTRO' && <QuestionView question={q} />}
          <div className="flex flex-wrap gap-2">
            {tb.winners.map((id) => (
              <Badge key={id} className="h-8 bg-success text-black">
                {nameOf(admin, id)?.avatar} {nameOf(admin, id)?.name} · {t('admin.tiebreak.advanced')}
              </Badge>
            ))}
            {tb.contenders.map((id) => {
              const a = tb.answers[id];
              const right = admin.game.phase === 'TIEBREAK_REVEAL' && tb.lastCorrect.includes(id);
              return (
                <Badge key={id} variant={a ? 'default' : 'outline'} className={cn('h-8', right && 'bg-success text-black')}>
                  {nameOf(admin, id)?.avatar} {nameOf(admin, id)?.name}
                  {a ? ` · ${OPTION_LETTERS[a.choice]} · ${(a.ms / 1000).toFixed(1)}s` : ''}
                </Badge>
              );
            })}
          </div>
        </CardContent>
      </Card>
      {deciding && <DecideTieDialog admin={admin} onClose={() => setDeciding(false)} />}
    </div>
  );
}

export function EndPanel({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const g = admin.game;
  const order = g.standings ?? g.players.map((p) => p.id);
  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-3">
        <CardTitle>{t(`rounds.${g.phase}`)}</CardTitle>
        <div className="flex-1" />
        <Confirm
          title={t('admin.toolbar.closeGame')}
          destructive={false}
          onConfirm={async () => {
            try {
              await api('/api/game/close', { method: 'POST' });
            } catch (err) {
              toast.error(tMessage(err instanceof ApiError ? err.error : { key: 'errors.server' }));
            }
          }}
        >
          <Button className="min-h-11">{t('admin.toolbar.closeGame')}</Button>
        </Confirm>
      </CardHeader>
      <CardContent className="space-y-1">
        {order.map((id, i) => {
          const p = nameOf(admin, id);
          if (!p || p.status === 'kicked') return null;
          const s = admin.scores[id];
          return (
            <div key={id} className="flex min-h-12 items-center gap-3 rounded-lg px-2">
              <span className="tabular w-6 text-right font-bold">{i + 1}</span>
              <span className="text-2xl">{p.avatar}</span>
              <span className="flex-1 font-medium">{p.name}</span>
              <span className="tabular text-sm text-muted-foreground">
                {s?.r1 ?? 0} · {s?.r2 ?? 0} · {s?.r3 ?? 0}
              </span>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
