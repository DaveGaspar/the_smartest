import {
  DEFAULT_SETTINGS,
  DEMO_PRESET,
  type DecipherWord,
  type FieldError,
  type GameSettings,
  type GameSetup,
  type Lang,
  type Question,
  R2_MIN_TOPIC_QUESTIONS,
  encodeWord,
  settingsSchema,
  toFieldErrors,
} from '@smartest/shared';
import { ArrowDown, ArrowUp, Dices, Plus, RefreshCw, Shuffle, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { LanguageToggle } from '@/components/game/LanguageToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { tMessage } from '@/i18n';
import { ApiError, api } from '@/lib/api';
import { loc, useLang } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useAdminStore } from '@/store/surface';
import { SettingsForm } from '../SettingsPage';
import { type TopicWithCount, attempt, useQuestions, useTopics, useWords } from '../content/data';

type GridCell = { points: 1 | 2 | 3; questionId: string | null };
type Shortage = { topicId: string; points: number; missing: number };
type LowSpare = { topicId: string; points: number; count: number };
type TopicStat = { topicId: string; total: number; unused: number };

const STEPS = ['settings', 'r1', 'decipher', 'r2', 'r3', 'lobby'] as const;
type Step = (typeof STEPS)[number];

const POINT_COLORS: Record<number, string> = { 1: 'bg-sky-500/25', 2: 'bg-violet-500/30', 3: 'bg-amber-500/30' };

function reshape(circles: string[][], count: number, per: number): string[][] {
  return Array.from({ length: count }, (_, i) => (circles[i] ?? []).slice(0, per));
}

export function NewGameWizard() {
  const { t } = useTranslation();
  const lang = useLang();
  const navigate = useNavigate();
  const admin = useAdminStore((s) => s.state);
  const inProgress = !!admin && !['LOBBY', 'WINNER', 'ABORTED'].includes(admin.game.phase);

  const questions = useQuestions();
  const topics = useTopics();
  const words = useWords();
  const [stats, setStats] = useState<TopicStat[]>([]);
  const [step, setStep] = useState<Step>('settings');
  const [settings, setSettings] = useState<GameSettings | null>(null);
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [r1, setR1] = useState<string[]>([]);
  const [wordId, setWordId] = useState<string | null>(null);
  const [circles, setCircles] = useState<string[][]>([]);
  const [rows, setRows] = useState<string[]>([]);
  const [cells, setCells] = useState<GridCell[]>([]);
  const [shortages, setShortages] = useState<Shortage[]>([]);
  const [lowSpares, setLowSpares] = useState<LowSpare[]>([]);
  const [language, setLanguage] = useState<Lang>('hy');
  const [busy, setBusy] = useState(false);
  const [editingCell, setEditingCell] = useState<number | null>(null);

  const qById = useMemo(() => new Map((questions.data ?? []).map((q) => [q.id, q])), [questions.data]);
  const topicById = useMemo(() => new Map((topics.data ?? []).map((tp) => [tp.id, tp])), [topics.data]);
  const topicName = (id: string | null | undefined) => {
    const tp = id ? topicById.get(id) : undefined;
    return tp ? `${tp.emoji ?? ''} ${loc(tp, 'name', lang)}`.trim() : t('common.none');
  };

  // Start from the automatic setup.
  useEffect(() => {
    void (async () => {
      const [s, auto, st] = await Promise.all([
        attempt(() => api<GameSettings>('/api/settings')),
        attempt(() => api<GameSetup>('/api/game/setup/auto')),
        attempt(() => api<TopicStat[]>('/api/game/setup/r2-topics')),
      ]);
      if (s) setSettings(s);
      if (st) setStats(st);
      if (auto) {
        setR1(auto.r1QuestionIds);
        setWordId(auto.decipherWordId);
        setCircles(auto.r2Circles);
        setRows(auto.r3.rows);
        setCells(auto.r3.cells as GridCell[]);
      }
    })();
  }, []);

  useEffect(() => {
    if (!settings) return;
    const r = settingsSchema.safeParse(settings);
    setErrors(r.success ? [] : toFieldErrors(r.error));
  }, [settings]);

  if (inProgress) return <p className="text-muted-foreground">{t('admin.wizard.gameInProgress')}</p>;
  if (!settings) return <p className="text-muted-foreground">{t('common.loading')}</p>;

  const drawR1 = async (count: number, exclude: string[]) =>
    (await attempt(() => api<Question[]>(`/api/game/setup/r1?count=${count}&exclude=${exclude.join(',')}`)))?.map((q) => q.id) ?? [];

  const fillGrid = async (keepLayout: boolean) => {
    const res = await attempt(() =>
      api<{ cells: GridCell[]; shortages: Shortage[]; lowSpares: LowSpare[] }>('/api/game/setup/grid', {
        method: 'POST',
        json: { rows, size: settings.r3GridSize, exclude: r1, ...(keepLayout && cells.length === rows.length * settings.r3GridSize ? { layout: cells.map((c) => ({ points: c.points, questionId: null })) } : {}) },
      }),
    );
    if (res) {
      setCells(res.cells);
      setShortages(res.shortages);
      setLowSpares(res.lowSpares);
    }
  };

  const goTo = async (next: Step) => {
    if (step === 'settings') {
      if (errors.length) return;
      // Adapt the later steps to the settings.
      if (r1.length > settings.r1QuestionCount) setR1(r1.slice(0, settings.r1QuestionCount));
      if (r1.length < settings.r1QuestionCount) setR1([...r1, ...(await drawR1(settings.r1QuestionCount - r1.length, r1))]);
      setCircles(reshape(circles, settings.r2Circles, settings.r2TopicsPerCircle));
      if (rows.length !== settings.r3GridSize) {
        setRows(Array.from({ length: settings.r3GridSize }, (_, i) => rows[i % Math.max(1, rows.length)] ?? ''));
        setCells([]);
      }
    }
    setStep(next);
  };

  const open = async () => {
    const setup: GameSetup = {
      settings,
      r1QuestionIds: r1,
      decipherWordId: wordId,
      r2Circles: circles.filter((c) => c.length > 0),
      r3: rows.every(Boolean) && cells.length === rows.length * settings.r3GridSize ? { rows, cells } : { rows: [], cells: [] },
    };
    setBusy(true);
    try {
      await api('/api/game', { method: 'POST', json: { setup, language } });
      navigate('/admin');
    } catch (err) {
      toast.error(tMessage(err instanceof ApiError ? (err.fields[0] ?? err.error) : { key: 'errors.server' }));
    } finally {
      setBusy(false);
    }
  };

  const idx = STEPS.indexOf(step);
  const word = words.data?.find((w) => w.id === wordId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{t('admin.wizard.title')}</h1>
      </div>
      <ol className="flex flex-wrap gap-2">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button
              type="button"
              onClick={() => (i < idx || errors.length === 0 ? void goTo(s) : undefined)}
              className={cn(
                'min-h-10 rounded-full px-4 text-sm font-medium',
                s === step ? 'bg-primary text-primary-foreground' : i < idx ? 'bg-secondary' : 'bg-secondary/50 text-muted-foreground',
              )}
            >
              {i + 1}. {t(`admin.wizard.step.${s}`)}
            </button>
          </li>
        ))}
      </ol>

      {step === 'settings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="min-h-11" onClick={() => setSettings({ ...settings, ...DEMO_PRESET })}>
              {t('admin.settings.demoPreset')}
            </Button>
            <Button variant="outline" className="min-h-11" onClick={() => setSettings({ ...DEFAULT_SETTINGS })}>
              {t('admin.settings.defaults')}
            </Button>
          </div>
          <SettingsForm value={settings} onChange={setSettings} errors={errors} />
        </div>
      )}

      {step === 'r1' && (
        <R1Step
          ids={r1}
          total={settings.r1QuestionCount}
          qById={qById}
          topicName={topicName}
          onChange={setR1}
          draw={drawR1}
        />
      )}

      {step === 'decipher' && <DecipherStep words={words.data ?? []} value={wordId} onChange={setWordId} />}

      {step === 'r2' && (
        <Card>
          <CardHeader>
            <CardTitle>{t('admin.wizard.pickTopics', { count: settings.r2TopicsPerCircle })}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {circles.map((circle, c) => (
              <div key={c} className="space-y-2">
                <div className="font-semibold">
                  {t('admin.wizard.circle', { n: c + 1 })}{' '}
                  <span className="text-muted-foreground">
                    ({circle.length}/{settings.r2TopicsPerCircle})
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {stats
                    .filter((s) => s.total > 0)
                    .map((s) => {
                      const on = circle.includes(s.topicId);
                      const elsewhere = circles.some((other, j) => j !== c && other.includes(s.topicId));
                      const low = s.unused < R2_MIN_TOPIC_QUESTIONS;
                      return (
                        <button
                          key={s.topicId}
                          type="button"
                          disabled={elsewhere || (!on && circle.length >= settings.r2TopicsPerCircle)}
                          onClick={() =>
                            setCircles(circles.map((x, j) => (j !== c ? x : on ? x.filter((y) => y !== s.topicId) : [...x, s.topicId])))
                          }
                          className={cn(
                            'min-h-11 rounded-xl border px-3 py-1.5 text-left text-sm disabled:opacity-35',
                            on ? 'border-primary bg-primary/15' : 'bg-secondary/50',
                          )}
                        >
                          <div className="font-medium">{topicName(s.topicId)}</div>
                          <div className={cn('text-xs', low ? 'text-warning' : 'text-muted-foreground')}>
                            {t('admin.wizard.topicStats', { total: s.total, unused: s.unused })}
                            {low && ` · ${t('admin.wizard.lowTopic')}`}
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {step === 'r3' && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center gap-2">
            <CardTitle>{t('admin.wizard.step.r3')}</CardTitle>
            <div className="flex-1" />
            <Button variant="outline" className="min-h-11" disabled={!rows.every(Boolean)} onClick={() => void fillGrid(false)}>
              <Shuffle />
              {t('admin.wizard.reshuffle')}
            </Button>
            <Button className="min-h-11" disabled={!rows.every(Boolean)} onClick={() => void fillGrid(true)}>
              <RefreshCw />
              {t('admin.wizard.buildGrid')}
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 overflow-x-auto">
            {shortages.map((s) => (
              <div key={`${s.topicId}:${s.points}`} className="text-sm text-warning">
                {t('admin.wizard.shortage', { topic: topicName(s.topicId), points: s.points, count: s.missing })}
              </div>
            ))}
            {lowSpares.map((s) => (
              <div key={`spare-${s.topicId}:${s.points}`} className="text-sm text-warning">
                {t('admin.wizard.sparesLow', { topic: topicName(s.topicId), points: s.points, count: s.count })}
              </div>
            ))}
            {rows.map((topicId, r) => (
              <div key={r} className="flex items-center gap-2">
                <div className="w-52 flex-none">
                  <Select
                    value={topicId || undefined}
                    onValueChange={(v) => {
                      setRows(rows.map((x, i) => (i === r ? v : x)));
                      setCells([]);
                    }}
                  >
                    <SelectTrigger className="h-11 w-full" aria-label={t('admin.wizard.row', { n: r + 1 })}>
                      <SelectValue placeholder={t('admin.wizard.row', { n: r + 1 })} />
                    </SelectTrigger>
                    <SelectContent>
                      {(topics.data ?? []).map((tp: TopicWithCount) => (
                        <SelectItem key={tp.id} value={tp.id}>
                          {topicName(tp.id)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {Array.from({ length: settings.r3GridSize }, (_, c) => {
                  const cell = cells[r * settings.r3GridSize + c];
                  const q = cell?.questionId ? qById.get(cell.questionId) : undefined;
                  return (
                    <button
                      key={c}
                      type="button"
                      disabled={!cell}
                      onClick={() => setEditingCell(r * settings.r3GridSize + c)}
                      title={q ? loc(q, 'text', lang) : t('admin.wizard.emptyCell')}
                      className={cn(
                        'flex h-14 w-20 flex-none flex-col items-center justify-center rounded-lg text-xs hover:ring-2 hover:ring-primary',
                        cell ? POINT_COLORS[cell.points] : 'bg-secondary/40',
                        cell && !q && 'ring-2 ring-destructive',
                      )}
                    >
                      <span className="text-lg font-black">{cell?.points ?? '·'}</span>
                      {cell && !q && <span className="text-[10px] text-destructive">{t('admin.wizard.emptyCell')}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
            {cells.length > 0 && <p className="text-xs text-muted-foreground">{t('admin.grid.clickCell')}</p>}
            {editingCell !== null && cells[editingCell] && (
              <GridCellDialog
                index={editingCell}
                size={settings.r3GridSize}
                cells={cells}
                topicId={rows[Math.floor(editingCell / settings.r3GridSize)]!}
                topicName={topicName}
                questions={questions.data ?? []}
                exclude={r1}
                onChange={setCells}
                onClose={() => setEditingCell(null)}
              />
            )}
          </CardContent>
        </Card>
      )}

      {step === 'lobby' && (
        <Card>
          <CardHeader>
            <CardTitle>{t('admin.wizard.summary')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>{t('admin.wizard.summaryR1', { count: r1.length })}</div>
            <div>{word ? t('admin.wizard.summaryWord', { word: `${word.word_hy} / ${word.word_en}` }) : t('admin.wizard.noWord')}</div>
            <div>{t('admin.wizard.summaryR2', { count: circles.flat().length })}</div>
            <div>{t('admin.wizard.summaryR3', { count: cells.filter((c) => c.questionId).length })}</div>
            <div className="flex items-center gap-3 pt-2">
              <span className="text-sm text-muted-foreground">{t('admin.dashboardLanguage')}</span>
              <LanguageToggle value={language} onChange={setLanguage} className="bg-secondary" />
            </div>
          </CardContent>
        </Card>
      )}

      <div className="sticky bottom-0 -mx-4 flex gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
        <Button variant="outline" className="min-h-12" disabled={idx === 0} onClick={() => setStep(STEPS[idx - 1]!)}>
          {t('admin.wizard.back')}
        </Button>
        <div className="flex-1" />
        {step === 'lobby' ? (
          <Button className="min-h-12 px-8 text-lg" disabled={busy || r1.length === 0} onClick={() => void open()}>
            {t('admin.wizard.openLobby')}
          </Button>
        ) : (
          <Button className="min-h-12 px-8 text-lg" disabled={errors.length > 0} onClick={() => void goTo(STEPS[idx + 1]!)}>
            {t('admin.wizard.continue')}
          </Button>
        )}
      </div>
    </div>
  );
}

function R1Step({
  ids,
  total,
  qById,
  topicName,
  onChange,
  draw,
}: {
  ids: string[];
  total: number;
  qById: Map<string, Question>;
  topicName: (id: string | null) => string;
  onChange: (ids: string[]) => void;
  draw: (count: number, exclude: string[]) => Promise<string[]>;
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const move = (i: number, d: number) => {
    const next = [...ids];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x!);
    onChange(next);
  };
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center gap-2">
        <CardTitle>{t('admin.wizard.step.r1')}</CardTitle>
        <Badge variant={ids.length < total ? 'destructive' : 'secondary'}>
          {ids.length < total ? t('admin.wizard.notEnough', { count: ids.length, total }) : t('admin.wizard.count', { count: ids.length, total })}
        </Badge>
        <div className="flex-1" />
        <Button variant="outline" className="min-h-11" onClick={async () => onChange(await draw(total, []))}>
          <Dices />
          {t('admin.wizard.redraw')}
        </Button>
        <Button variant="outline" className="min-h-11" onClick={async () => onChange([...ids, ...(await draw(1, ids))])}>
          <Plus />
          {t('common.add')}
        </Button>
      </CardHeader>
      <CardContent className="space-y-1">
        {ids.map((id, i) => {
          const q = qById.get(id);
          return (
            <div key={id} className="flex min-h-14 items-center gap-2 rounded-lg px-2 hover:bg-accent/50">
              <span className="tabular w-7 text-right font-bold text-muted-foreground">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{q ? loc(q, 'text', lang) : id}</div>
                <div className="text-xs text-muted-foreground">
                  {topicName(q?.topicId ?? null)} · {t('admin.bank.col.used')} {q?.timesUsed ?? 0}
                </div>
              </div>
              <Button variant="ghost" size="icon" className="size-10" aria-label={t('admin.wizard.moveUp')} disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp />
              </Button>
              <Button variant="ghost" size="icon" className="size-10" aria-label={t('admin.wizard.moveDown')} disabled={i === ids.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-10"
                aria-label={t('admin.wizard.swap')}
                title={t('admin.wizard.swap')}
                onClick={async () => {
                  const [repl] = await draw(1, ids);
                  if (repl) onChange(ids.map((x) => (x === id ? repl : x)));
                }}
              >
                <RefreshCw />
              </Button>
              <Button variant="ghost" size="icon" className="size-10 text-destructive" aria-label={t('common.remove')} onClick={() => onChange(ids.filter((x) => x !== id))}>
                <Trash2 />
              </Button>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

/** Swap a grid cell's question, or trade places with another cell in the same row. */
function GridCellDialog({
  index,
  size,
  cells,
  topicId,
  topicName,
  questions,
  exclude,
  onChange,
  onClose,
}: {
  index: number;
  size: number;
  cells: GridCell[];
  topicId: string;
  topicName: (id: string | null) => string;
  questions: Question[];
  exclude: string[];
  onChange: (cells: GridCell[]) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const cell = cells[index]!;
  const row = Math.floor(index / size);
  const current = questions.find((q) => q.id === cell.questionId);
  const used = new Set([...cells.map((c) => c.questionId), ...exclude]);
  const candidates = questions
    .filter((q) => q.rounds.includes('r3') && q.topicId === topicId && q.points === cell.points && !used.has(q.id))
    .sort((a, b) => a.timesUsed - b.timesUsed);
  const setCell = (patch: Partial<GridCell>) => onChange(cells.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  const swapWith = (other: number) => {
    const next = [...cells];
    [next[index], next[other]] = [next[other]!, next[index]!];
    onChange(next);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {t('admin.grid.cellTitle', { row: row + 1, col: (index % size) + 1 })} · {topicName(topicId)} · {t('admin.grid.points', { count: cell.points })}
          </DialogTitle>
        </DialogHeader>
        {current ? (
          <div className="rounded-lg bg-secondary px-3 py-2">
            <div className="font-medium">{loc(current, 'text', lang)}</div>
            <div className="text-sm text-success">{loc(current, 'answer', lang)}</div>
          </div>
        ) : (
          <p className="text-destructive">{t('admin.wizard.emptyCell')}</p>
        )}
        <div className="space-y-2">
          <div className="text-sm font-semibold">{t('admin.grid.swapWith')}</div>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: size }, (_, c) => row * size + c)
              .filter((i) => i !== index)
              .map((i) => (
                <Button key={i} variant="outline" className={cn('min-h-11 min-w-14', POINT_COLORS[cells[i]!.points])} onClick={() => swapWith(i)}>
                  {(i % size) + 1}: {cells[i]!.points}
                </Button>
              ))}
          </div>
        </div>
        <div className="space-y-2">
          <div className="text-sm font-semibold">{t('admin.grid.swapQuestion')}</div>
          {candidates.length === 0 && <p className="text-sm text-muted-foreground">{t('admin.grid.noCandidates')}</p>}
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {candidates.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  setCell({ questionId: q.id });
                  onClose();
                }}
                className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left hover:bg-accent"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{loc(q, 'text', lang)}</span>
                  <span className="block truncate text-xs text-muted-foreground">{loc(q, 'answer', lang)}</span>
                </span>
                <Badge variant="outline">{t('admin.bank.col.used')} {q.timesUsed}</Badge>
              </button>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DecipherStep({ words, value, onChange }: { words: DecipherWord[]; value: string | null; onChange: (id: string | null) => void }) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2">
        <CardTitle>{t('admin.wizard.step.decipher')}</CardTitle>
        <div className="flex-1" />
        <Button
          variant="outline"
          className="min-h-11"
          disabled={words.length === 0}
          onClick={async () => {
            const r = await attempt(() => api<{ id: string | null }>('/api/game/setup/word'));
            if (r) onChange(r.id);
          }}
        >
          <Dices />
          {t('common.random')}
        </Button>
      </CardHeader>
      <CardContent className="space-y-1">
        <label className="flex min-h-12 items-center gap-3 rounded-lg px-2 hover:bg-accent/50">
          <input type="radio" name="word" checked={value === null} onChange={() => onChange(null)} className="size-5" />
          <span className="text-muted-foreground">{t('admin.wizard.noWord')}</span>
        </label>
        {words.map((w) => (
          <label key={w.id} className="flex min-h-12 items-center gap-3 rounded-lg px-2 hover:bg-accent/50">
            <input type="radio" name="word" checked={value === w.id} onChange={() => onChange(w.id)} className="size-5" />
            <span className="w-40 font-bold tracking-wide">{w.word_hy}</span>
            <span className="w-28 font-mono text-xs text-primary">{encodeWord(w.word_hy, 'hy').join('')}</span>
            <span className="w-40 font-bold tracking-wide">{w.word_en}</span>
            <span className="font-mono text-xs text-primary">{encodeWord(w.word_en, 'en').join('')}</span>
            <span className="flex-1" />
            <Badge variant="outline">{t('admin.decipher.used', { count: w.timesUsed })}</Badge>
          </label>
        ))}
      </CardContent>
    </Card>
  );
}
