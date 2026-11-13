import type { Question, RoundTag } from '@smartest/shared';
import { Copy, ImageIcon, Music, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Confirm } from '@/components/admin/ConfirmButton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { api } from '@/lib/api';
import { loc, useLang } from '@/lib/hooks';
import { attempt, useQuestions, useTopics } from './data';
import { QuestionForm } from './QuestionForm';

const PAGE = 50;
const ALL = '__all';

interface Filters {
  q: string;
  topic: string;
  round: string;
  kind: string;
  media: string;
  usage: string;
  demo: string;
}

const NO_FILTERS: Filters = { q: '', topic: ALL, round: ALL, kind: ALL, media: ALL, usage: ALL, demo: ALL };

function matches(q: Question, f: Filters): boolean {
  if (f.topic !== ALL && (f.topic === '__none' ? q.topicId !== null : q.topicId !== f.topic)) return false;
  if (f.round !== ALL && !q.rounds.includes(f.round as RoundTag)) return false;
  if (f.kind !== ALL && q.kind !== f.kind) return false;
  if (f.media === 'image' && !q.imagePath) return false;
  if (f.media === 'audio' && !q.audioPath) return false;
  if (f.media === 'none' && (q.imagePath || q.audioPath)) return false;
  if (f.usage === 'unused' && q.timesUsed > 0) return false;
  if (f.usage === 'used' && q.timesUsed === 0) return false;
  if (f.demo === 'demo' && !q.isDemo) return false;
  if (f.demo === 'real' && q.isDemo) return false;
  if (f.q.trim()) {
    const needle = f.q.trim().toLocaleLowerCase();
    const hay = [q.text_hy, q.text_en, q.answer_hy, q.answer_en, ...(q.options_hy ?? []), ...(q.options_en ?? [])]
      .join(' ')
      .toLocaleLowerCase();
    if (!hay.includes(needle)) return false;
  }
  return true;
}

function FilterSelect({
  value,
  onChange,
  label,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  options: { value: string; label: string }[];
}) {
  const { t } = useTranslation();
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-11 min-w-36" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>
          {label}: {t('common.all')}
        </SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function QuestionsPage() {
  const { t } = useTranslation();
  const lang = useLang();
  const questions = useQuestions();
  const topics = useTopics();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Question | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const topicById = useMemo(() => new Map((topics.data ?? []).map((tp) => [tp.id, tp])), [topics.data]);
  const filtered = useMemo(() => (questions.data ?? []).filter((q) => matches(q, filters)).reverse(), [questions.data, filters]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = filtered.slice(page * PAGE, page * PAGE + PAGE);

  const setFilter = (patch: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(0);
  };
  const reloadAll = () => {
    void questions.reload();
    void topics.reload();
  };
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const allOnPageSelected = current.length > 0 && current.every((q) => selected.has(q.id));

  const remove = async (ids: string[]) => {
    const res = await attempt(() => api('/api/questions/delete', { method: 'POST', json: { ids } }), 'common.deleted');
    if (res) {
      setSelected(new Set());
      reloadAll();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{t('admin.bank.title')}</h1>
        <Badge variant="secondary">{t('admin.bank.count', { count: filtered.length })}</Badge>
        <div className="flex-1" />
        <Confirm
          title={t('admin.bank.resetUsageConfirm')}
          destructive={false}
          onConfirm={async () => {
            if (await attempt(() => api('/api/questions/reset-usage', { method: 'POST' }), 'admin.bank.resetUsageDone')) reloadAll();
          }}
        >
          <Button variant="outline" className="min-h-11">
            {t('admin.bank.resetUsage')}
          </Button>
        </Confirm>
        <Confirm
          title={t('admin.bank.deleteDemoConfirm')}
          onConfirm={async () => {
            const r = await attempt(() => api<{ questions: number; topics: number; words: number }>('/api/demo/delete', { method: 'POST' }));
            if (r) {
              reloadAll();
              setSelected(new Set());
              const { toast } = await import('sonner');
              toast.success(t('admin.bank.deleteDemoDone', r));
            }
          }}
        >
          <Button variant="outline" className="min-h-11">
            {t('admin.bank.deleteDemo')}
          </Button>
        </Confirm>
        <Button
          className="min-h-11"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          <Plus />
          {t('admin.bank.newQuestion')}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Input
          value={filters.q}
          onChange={(e) => setFilter({ q: e.target.value })}
          placeholder={t('common.search')}
          className="h-11 w-full sm:w-64"
        />
        <FilterSelect
          label={t('admin.bank.filters.topic')}
          value={filters.topic}
          onChange={(topic) => setFilter({ topic })}
          options={[
            { value: '__none', label: t('admin.question.noTopic') },
            ...(topics.data ?? []).map((tp) => ({ value: tp.id, label: lang === 'hy' ? tp.name_hy : tp.name_en })),
          ]}
        />
        <FilterSelect
          label={t('admin.bank.filters.round')}
          value={filters.round}
          onChange={(round) => setFilter({ round })}
          options={(['r1', 'r2', 'r3', 'tiebreak'] as const).map((r) => ({ value: r, label: t(`rounds.tag.${r}`) }))}
        />
        <FilterSelect
          label={t('admin.bank.filters.kind')}
          value={filters.kind}
          onChange={(kind) => setFilter({ kind })}
          options={[
            { value: 'mc', label: t('rounds.kind.mc') },
            { value: 'open', label: t('rounds.kind.open') },
          ]}
        />
        <FilterSelect
          label={t('admin.bank.filters.media')}
          value={filters.media}
          onChange={(media) => setFilter({ media })}
          options={[
            { value: 'image', label: t('admin.bank.mediaImage') },
            { value: 'audio', label: t('admin.bank.mediaAudio') },
            { value: 'none', label: t('admin.bank.mediaNone') },
          ]}
        />
        <FilterSelect
          label={t('admin.bank.filters.usage')}
          value={filters.usage}
          onChange={(usage) => setFilter({ usage })}
          options={[
            { value: 'unused', label: t('admin.bank.unused') },
            { value: 'used', label: t('admin.bank.used') },
          ]}
        />
        <FilterSelect
          label={t('admin.bank.filters.demo')}
          value={filters.demo}
          onChange={(demo) => setFilter({ demo })}
          options={[
            { value: 'demo', label: t('admin.bank.demoOnly') },
            { value: 'real', label: t('admin.bank.noDemo') },
          ]}
        />
      </div>

      {selected.size > 0 && (
        <div className="flex items-center gap-3 rounded-lg bg-secondary px-4 py-2">
          <span className="text-sm">{t('admin.bank.selected', { count: selected.size })}</span>
          <Confirm title={t('admin.bank.deleteConfirm', { count: selected.size })} onConfirm={() => remove([...selected])}>
            <Button variant="destructive" size="sm" className="min-h-10">
              <Trash2 />
              {t('admin.bank.deleteSelected')}
            </Button>
          </Confirm>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={allOnPageSelected}
                  onCheckedChange={(v) =>
                    setSelected((s) => {
                      const n = new Set(s);
                      for (const q of current) {
                        if (v) n.add(q.id);
                        else n.delete(q.id);
                      }
                      return n;
                    })
                  }
                />
              </TableHead>
              <TableHead className="min-w-72">{t('admin.bank.col.text')}</TableHead>
              <TableHead>{t('admin.bank.col.topic')}</TableHead>
              <TableHead>{t('admin.bank.col.rounds')}</TableHead>
              <TableHead>{t('admin.bank.col.points')}</TableHead>
              <TableHead>{t('admin.bank.col.media')}</TableHead>
              <TableHead>{t('admin.bank.col.used')}</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {current.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                  {questions.loading ? t('common.loading') : t('admin.bank.noQuestions')}
                </TableCell>
              </TableRow>
            )}
            {current.map((q) => {
              const tp = q.topicId ? topicById.get(q.topicId) : undefined;
              return (
                <TableRow key={q.id}>
                  <TableCell>
                    <Checkbox checked={selected.has(q.id)} onCheckedChange={() => toggle(q.id)} />
                  </TableCell>
                  <TableCell className="max-w-md">
                    <div className="truncate font-medium">{loc(q, 'text', lang)}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {t(`rounds.kind.${q.kind}`)}
                      {q.kind === 'open' ? ` · ${loc(q, 'answer', lang)}` : ''}
                      {q.isDemo ? ` · ${t('common.demo')}` : ''}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{tp ? `${tp.emoji ?? ''} ${loc(tp, 'name', lang)}` : t('common.none')}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {q.rounds.map((r) => (
                        <Badge key={r} variant="outline" className="whitespace-nowrap">
                          {t(`rounds.tag.${r}`)}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>{q.points}</TableCell>
                  <TableCell>
                    <div className="flex gap-1 text-muted-foreground">
                      {q.imagePath && <ImageIcon className="size-4" />}
                      {q.audioPath && <Music className="size-4" />}
                    </div>
                  </TableCell>
                  <TableCell>{q.timesUsed}</TableCell>
                  <TableCell>
                    <div className="flex justify-end">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-10"
                        aria-label={t('common.edit')}
                        onClick={() => {
                          setEditing(q);
                          setFormOpen(true);
                        }}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-10"
                        aria-label={t('common.duplicate')}
                        onClick={async () => {
                          if (await attempt(() => api(`/api/questions/${q.id}/duplicate`, { method: 'POST' }))) reloadAll();
                        }}
                      >
                        <Copy />
                      </Button>
                      <Confirm title={t('admin.bank.deleteConfirm', { count: 1 })} onConfirm={() => remove([q.id])}>
                        <Button variant="ghost" size="icon" className="size-10 text-destructive" aria-label={t('common.delete')}>
                          <Trash2 />
                        </Button>
                      </Confirm>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" className="min-h-11" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            {t('common.previous')}
          </Button>
          <span className="text-sm text-muted-foreground">{t('common.page', { page: page + 1, pages })}</span>
          <Button variant="outline" className="min-h-11" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>
            {t('common.next')}
          </Button>
        </div>
      )}

      <QuestionForm
        open={formOpen}
        question={editing}
        topics={topics.data ?? []}
        onClose={() => setFormOpen(false)}
        onSaved={reloadAll}
      />
    </div>
  );
}
