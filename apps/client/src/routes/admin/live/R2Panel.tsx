import type { AdminState, R2MarkResult } from '@smartest/shared';
import { Check, SkipForward, Undo2, X } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { loc, useLang } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useAdminAction } from '../useAction';
import { QuestionView } from './QuestionView';

/** Laptop shortcuts: → / J correct, ← / K wrong, ↓ / L pass. */
function useMarkShortcuts(enabled: boolean, mark: (r: R2MarkResult) => void) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowright' || k === 'j') mark('correct');
      else if (k === 'arrowleft' || k === 'k') mark('wrong');
      else if (k === 'arrowdown' || k === 'l') mark('pass');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled, mark]);
}

export function R2Panel({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const lang = useLang();
  const { run, busy } = useAdminAction();
  const g = admin.game;
  const r2 = g.r2;
  const turn = r2.turn;
  const activeId = turn?.playerId ?? r2.order[r2.slot];
  const player = g.players.find((p) => p.id === activeId);
  const stage = turn?.stage;
  const running = g.phase === 'R2_TURN' && stage === 'running';
  const judging = g.phase === 'R2_TURN' && stage === 'judging';

  const mark = (result: R2MarkResult) => {
    if (judging) {
      if (result !== 'pass') void run({ type: 'r2Judge', correct: result === 'correct' });
    } else if (running && !busy) void run({ type: 'r2Mark', result });
  };
  useMarkShortcuts(running || judging, mark);

  if (g.phase === 'R2_INTRO') {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">{t('admin.live.noQuestionYet')}</CardContent>
      </Card>
    );
  }

  if (g.phase === 'R2_TOPIC_PICK') {
    const taken = new Set(r2.picks.filter((p) => p.circle === r2.circle).map((p) => p.topicId));
    const topics = r2.circles[r2.circle] ?? [];
    const available = topics.filter((x) => !taken.has(x));
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            {player?.avatar} {t('admin.r2.pickFor', { name: player?.name ?? '' })}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2">
          {(available.length ? available : topics).map((id) => {
            const topic = g.content.topics[id];
            return (
              <Button key={id} variant="outline" className="h-14 justify-start text-lg" onClick={() => void run({ type: 'pickTopic', topicId: id })}>
                <span className="text-2xl">{topic?.emoji}</span>
                {loc(topic, 'name', lang)}
                <Badge variant="secondary" className="ml-auto">
                  {r2.pools[id]?.length ?? 0}
                </Badge>
              </Button>
            );
          })}
        </CardContent>
      </Card>
    );
  }

  if (!turn) return null;
  const topic = g.content.topics[turn.topicId];
  const q = turn.questionId ? g.content.questions[turn.questionId] : undefined;
  const marks = r2.marks.filter((m) => m.playerId === turn.playerId && m.circle === turn.circle);
  const score = marks.filter((m) => m.result === 'correct').length;
  const canUndo = marks.length > 0;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center gap-3">
          <CardTitle className="text-xl">
            {player?.avatar} {player?.name}
          </CardTitle>
          <Badge variant="outline" className="h-7 text-sm">
            {topic?.emoji} {loc(topic, 'name', lang)}
          </Badge>
          <Badge className="h-7 bg-success text-sm text-black">{t('admin.r2.turnScore', { count: score })}</Badge>
          <Badge variant="secondary" className="h-7">
            {t('admin.r2.left', { count: r2.pools[turn.topicId]?.length ?? 0 })}
          </Badge>
          <div className="flex-1" />
          <Button variant="outline" className="min-h-11" disabled={!canUndo} onClick={() => void run({ type: 'undo' })}>
            <Undo2 />
            {t('admin.r2.undo')}
          </Button>
        </CardHeader>
        <CardContent className="space-y-5">
          {stage === 'ready' && <p className="text-muted-foreground">{t('admin.r2.readyHint')}</p>}
          {(running || judging) && (q ? <QuestionView question={q} /> : <p className="text-warning">{t('admin.r2.noQuestions')}</p>)}

          {judging && <div className="rounded-xl bg-warning/15 px-4 py-3 text-center text-2xl font-black text-warning">{t('admin.r2.judge')}</div>}

          {(running || judging) && q && (
            <div className={cn('grid gap-3', judging ? 'grid-cols-2' : 'grid-cols-3')}>
              <Button className="h-24 flex-col gap-1 bg-success px-2 text-xl leading-tight font-black whitespace-normal text-black hover:bg-success/90" disabled={busy} onClick={() => mark('correct')}>
                <Check className="size-8" />
                {judging ? t('admin.r2.judgeYes') : t('admin.r2.correct')}
              </Button>
              <Button className="h-24 flex-col gap-1 bg-destructive px-2 text-xl leading-tight font-black whitespace-normal text-white hover:bg-destructive/90" disabled={busy} onClick={() => mark('wrong')}>
                <X className="size-8" />
                {judging ? t('admin.r2.judgeNo') : t('admin.r2.wrong')}
              </Button>
              {!judging && (
                <Button variant="secondary" className="h-24 flex-col gap-1 px-2 text-xl leading-tight font-black whitespace-normal" disabled={busy} onClick={() => mark('pass')}>
                  <SkipForward className="size-8" />
                  {t('admin.r2.pass')}
                </Button>
              )}
            </div>
          )}
          {(running || judging) && <p className="hidden text-xs text-muted-foreground md:block">{t('admin.r2.shortcuts')}</p>}

          {marks.length > 0 && (
            <div className="space-y-1">
              <div className="text-xs font-semibold text-muted-foreground uppercase">{t('admin.r2.marks')}</div>
              <div className="flex flex-wrap gap-1.5">
                {marks.map((m, i) => (
                  <span
                    key={i}
                    title={loc(g.content.questions[m.questionId], 'text', lang)}
                    className={cn(
                      'flex size-8 items-center justify-center rounded-md',
                      m.result === 'correct' ? 'bg-success/25 text-success' : m.result === 'wrong' ? 'bg-destructive/25 text-destructive' : 'bg-secondary text-muted-foreground',
                    )}
                  >
                    {m.result === 'correct' ? <Check className="size-4" /> : m.result === 'wrong' ? <X className="size-4" /> : <SkipForward className="size-4" />}
                  </span>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      {running && admin.nextQuestion && (
        <Card className="opacity-70">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">{t('admin.live.nextPreview')}</CardTitle>
          </CardHeader>
          <CardContent>
            <QuestionView question={admin.nextQuestion} large={false} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
