import { type FieldError, topicInputSchema, toFieldErrors } from '@smartest/shared';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Confirm } from '@/components/admin/ConfirmButton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { tMessage } from '@/i18n';
import { ApiError, api } from '@/lib/api';
import { loc, useLang } from '@/lib/hooks';
import { type TopicWithCount, attempt, useTopics } from './data';

interface Draft {
  name_hy: string;
  name_en: string;
  emoji: string;
}

const empty: Draft = { name_hy: '', name_en: '', emoji: '' };

export function TopicsPage() {
  const { t } = useTranslation();
  const lang = useLang();
  const topics = useTopics();
  const [editing, setEditing] = useState<TopicWithCount | null>(null);
  const [draft, setDraft] = useState<Draft>(empty);
  const [errors, setErrors] = useState<FieldError[]>([]);

  const err = (path: string) => {
    const e = errors.find((x) => x.path === path);
    return e ? <p className="text-xs text-destructive">{tMessage(e)}</p> : null;
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = topicInputSchema.safeParse(draft);
    if (!parsed.success) return setErrors(toFieldErrors(parsed.error));
    setErrors([]);
    try {
      if (editing) await api(`/api/topics/${editing.id}`, { method: 'PUT', json: { ...parsed.data, isDemo: editing.isDemo } });
      else await api('/api/topics', { method: 'POST', json: parsed.data });
      setEditing(null);
      setDraft(empty);
      void topics.reload();
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fields.length ? err.fields : [{ path: '', ...err.error }]);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <Card>
        <CardHeader>
          <CardTitle>{t('admin.topics.title')}</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {topics.data?.length === 0 && <p className="py-4 text-muted-foreground">{t('admin.topics.none')}</p>}
          {topics.data?.map((tp) => (
            <div key={tp.id} className="flex min-h-14 items-center gap-3 py-1">
              <span className="w-8 text-2xl">{tp.emoji}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{loc(tp, 'name', lang)}</div>
                <div className="truncate text-xs text-muted-foreground">{loc(tp, 'name', lang === 'hy' ? 'en' : 'hy')}</div>
              </div>
              <span className="text-sm text-muted-foreground">
                {t('admin.topics.questions')}: {tp.questionCount}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                aria-label={t('common.edit')}
                onClick={() => {
                  setEditing(tp);
                  setDraft({ name_hy: tp.name_hy, name_en: tp.name_en, emoji: tp.emoji ?? '' });
                  setErrors([]);
                }}
              >
                <Pencil />
              </Button>
              <Confirm
                title={t('admin.topics.deleteConfirm', { name: loc(tp, 'name', lang), count: tp.questionCount })}
                onConfirm={async () => {
                  if (await attempt(() => api(`/api/topics/${tp.id}`, { method: 'DELETE' }), 'common.deleted')) void topics.reload();
                }}
              >
                <Button variant="ghost" size="icon" className="size-11 text-destructive" aria-label={t('common.delete')}>
                  <Trash2 />
                </Button>
              </Confirm>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="h-fit">
        <CardHeader>
          <CardTitle>{editing ? t('common.edit') : t('admin.topics.new')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={save} className="space-y-3">
            {(['name_hy', 'name_en', 'emoji'] as const).map((f) => (
              <div key={f} className="space-y-1">
                <Label htmlFor={`topic-${f}`}>{t(`admin.topics.${f}`)}</Label>
                <Input
                  id={`topic-${f}`}
                  value={draft[f]}
                  onChange={(e) => setDraft((d) => ({ ...d, [f]: e.target.value }))}
                  className="h-11"
                  lang={f === 'name_en' ? 'en' : 'hy'}
                />
                {err(f)}
              </div>
            ))}
            {err('')}
            <div className="flex gap-2">
              <Button type="submit" className="min-h-11">
                {editing ? <Pencil /> : <Plus />}
                {editing ? t('common.save') : t('common.add')}
              </Button>
              {editing && (
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11"
                  onClick={() => {
                    setEditing(null);
                    setDraft(empty);
                    setErrors([]);
                  }}
                >
                  {t('common.cancel')}
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
