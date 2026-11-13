import {
  type FieldError,
  type Lang,
  type Question,
  type RoundTag,
  questionInputSchema,
  toFieldErrors,
} from '@smartest/shared';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { tMessage } from '@/i18n';
import { ApiError, api } from '@/lib/api';
import { useLang } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import type { TopicWithCount } from './data';
import { AudioField, ImageField } from './MediaField';

const ROUND_TAGS: RoundTag[] = ['r1', 'r2', 'r3', 'tiebreak'];
const NONE = '__none';

interface Draft {
  kind: 'mc' | 'open';
  rounds: RoundTag[];
  topicId: string | null;
  points: number;
  text_hy: string;
  text_en: string;
  options_hy: string[];
  options_en: string[];
  correctIndex: number;
  answer_hy: string;
  answer_en: string;
  hostNote_hy: string;
  hostNote_en: string;
  imagePath: string | null;
  audioPath: string | null;
  audioStartSec: number | null;
  audioEndSec: number | null;
  timerStartsAfterAudio: boolean;
  isDemo: boolean;
}

function emptyDraft(): Draft {
  return {
    kind: 'mc',
    rounds: ['r1'],
    topicId: null,
    points: 1,
    text_hy: '',
    text_en: '',
    options_hy: ['', '', '', ''],
    options_en: ['', '', '', ''],
    correctIndex: 0,
    answer_hy: '',
    answer_en: '',
    hostNote_hy: '',
    hostNote_en: '',
    imagePath: null,
    audioPath: null,
    audioStartSec: null,
    audioEndSec: null,
    timerStartsAfterAudio: false,
    isDemo: false,
  };
}

function fromQuestion(q: Question): Draft {
  const four = (a: string[] | null) => [0, 1, 2, 3].map((i) => a?.[i] ?? '');
  return {
    kind: q.kind,
    rounds: q.rounds,
    topicId: q.topicId,
    points: q.points,
    text_hy: q.text_hy,
    text_en: q.text_en,
    options_hy: four(q.options_hy),
    options_en: four(q.options_en),
    correctIndex: q.correctIndex ?? 0,
    answer_hy: q.answer_hy ?? '',
    answer_en: q.answer_en ?? '',
    hostNote_hy: q.hostNote_hy ?? '',
    hostNote_en: q.hostNote_en ?? '',
    imagePath: q.imagePath,
    audioPath: q.audioPath,
    audioStartSec: q.audioStartSec,
    audioEndSec: q.audioEndSec,
    timerStartsAfterAudio: q.timerStartsAfterAudio,
    isDemo: q.isDemo,
  };
}

function Segmented<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex rounded-lg bg-secondary p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-10 rounded-md px-3 text-sm font-medium transition-colors',
            value === o.value ? 'bg-background text-foreground shadow' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function QuestionForm({
  open,
  question,
  topics,
  onClose,
  onSaved,
}: {
  open: boolean;
  question: Question | null;
  topics: TopicWithCount[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(question ? fromQuestion(question) : emptyDraft());
      setErrors([]);
      setTried(false);
    }
  }, [open, question]);

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const validate = (d: Draft) => {
    const r = questionInputSchema.safeParse(d);
    return r.success ? { data: r.data, errors: [] } : { data: null, errors: toFieldErrors(r.error) };
  };
  // Live validation once the user has tried to save.
  useEffect(() => {
    if (tried) setErrors(validate(draft).errors);
  }, [draft, tried]);

  const err = (path: string) => {
    const e = errors.find((x) => x.path === path || x.path.startsWith(`${path}.`));
    return e ? <p className="text-xs text-destructive">{tMessage(e)}</p> : null;
  };

  const save = async () => {
    setTried(true);
    const { data, errors: errs } = validate(draft);
    setErrors(errs);
    if (!data) return;
    setBusy(true);
    try {
      if (question) await api(`/api/questions/${question.id}`, { method: 'PUT', json: data });
      else await api('/api/questions', { method: 'POST', json: data });
      toast.success(t('common.saved'));
      onSaved();
      onClose();
    } catch (e) {
      if (e instanceof ApiError) {
        setErrors(e.fields);
        toast.error(tMessage(e.error));
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleRound = (r: RoundTag) =>
    set({ rounds: draft.rounds.includes(r) ? draft.rounds.filter((x) => x !== r) : [...draft.rounds, r] });

  const column = (l: Lang) => (
    <div className="space-y-4">
      <div className="text-sm font-semibold text-primary">{l === 'hy' ? t('common.langHy') : t('common.langEn')}</div>
      <div className="space-y-1">
        <Label>{t('admin.question.text')}</Label>
        <Textarea lang={l} value={draft[`text_${l}`]} onChange={(e) => set({ [`text_${l}`]: e.target.value })} rows={3} />
        {err(`text_${l}`)}
      </div>
      {draft.kind === 'mc' && (
        <div className="space-y-2">
          <Label>{t('admin.question.options')}</Label>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => set({ correctIndex: i })}
                title={t('admin.question.markCorrect')}
                aria-label={t('admin.question.markCorrect')}
                aria-pressed={draft.correctIndex === i}
                className={cn(
                  'flex size-11 flex-none items-center justify-center rounded-lg border text-sm font-bold',
                  draft.correctIndex === i ? 'border-success bg-success/20 text-success' : 'text-muted-foreground',
                )}
              >
                {'ABCD'[i]}
              </button>
              <Input
                lang={l}
                value={draft[`options_${l}`][i]}
                onChange={(e) => {
                  const next = [...draft[`options_${l}`]];
                  next[i] = e.target.value;
                  set({ [`options_${l}`]: next });
                }}
                className="h-11"
              />
            </div>
          ))}
          {err(`options_${l}`)}
        </div>
      )}
      <div className="space-y-1">
        <Label>{t('admin.question.answer')}</Label>
        <Input lang={l} value={draft[`answer_${l}`]} onChange={(e) => set({ [`answer_${l}`]: e.target.value })} className="h-11" />
        {err(`answer_${l}`)}
      </div>
      <div className="space-y-1">
        <Label>{t('admin.question.hostNote')}</Label>
        <Textarea lang={l} value={draft[`hostNote_${l}`]} onChange={(e) => set({ [`hostNote_${l}`]: e.target.value })} rows={2} />
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{question ? t('admin.question.editTitle') : t('admin.question.newTitle')}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
          <div className="space-y-1">
            <Label>{t('admin.question.kind')}</Label>
            <div>
              <Segmented
                value={draft.kind}
                onChange={(kind) => set({ kind })}
                options={[
                  { value: 'mc', label: t('rounds.kind.mc') },
                  { value: 'open', label: t('rounds.kind.open') },
                ]}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label>{t('admin.question.rounds')}</Label>
            <div className="flex flex-wrap gap-3 pt-2">
              {ROUND_TAGS.map((r) => (
                <label key={r} className="flex min-h-8 items-center gap-2 text-sm">
                  <Checkbox checked={draft.rounds.includes(r)} onCheckedChange={() => toggleRound(r)} />
                  {t(`rounds.tag.${r}`)}
                </label>
              ))}
            </div>
            {err('rounds')}
          </div>
          <div className="min-w-48 space-y-1">
            <Label>{t('admin.question.topic')}</Label>
            <Select value={draft.topicId ?? NONE} onValueChange={(v) => set({ topicId: v === NONE ? null : v })}>
              <SelectTrigger className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>{t('admin.question.noTopic')}</SelectItem>
                {topics.map((tp) => (
                  <SelectItem key={tp.id} value={tp.id}>
                    {tp.emoji ? `${tp.emoji} ` : ''}
                    {lang === 'hy' ? tp.name_hy : tp.name_en}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {err('topicId')}
          </div>
          <div className="space-y-1">
            <Label>{t('admin.question.points')}</Label>
            <div>
              <Segmented value={draft.points} onChange={(points) => set({ points })} options={[1, 2, 3].map((p) => ({ value: p, label: String(p) }))} />
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {column('hy')}
          {column('en')}
        </div>
        {err('correctIndex')}

        <div className="grid gap-6 border-t pt-4 md:grid-cols-2">
          <ImageField value={draft.imagePath} onChange={(imagePath) => set({ imagePath })} />
          <div className="space-y-3">
            <AudioField value={draft} onChange={set} />
            {err('audioEndSec')}
            {draft.audioPath && (
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <Switch checked={draft.timerStartsAfterAudio} onCheckedChange={(v) => set({ timerStartsAfterAudio: v })} />
                {t('admin.question.timerAfterAudio')}
              </label>
            )}
          </div>
        </div>

        <DialogFooter className="items-center gap-3 sm:justify-between">
          <label className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
            <Checkbox checked={draft.isDemo} onCheckedChange={(v) => set({ isDemo: v === true })} />
            {t('admin.question.isDemo')}
          </label>
          <div className="flex gap-2">
            <Button variant="outline" className="min-h-11" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button className="min-h-11" onClick={() => void save()} disabled={busy}>
              {t('common.save')}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
