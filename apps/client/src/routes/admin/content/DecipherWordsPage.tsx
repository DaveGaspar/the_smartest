import {
  type DecipherWord,
  type FieldError,
  type Lang,
  decipherWordInputSchema,
  encodeWord,
  toFieldErrors,
  validateWord,
} from '@smartest/shared';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Confirm } from '@/components/admin/ConfirmButton';
import { KeypadLegend } from '@/components/game/KeypadLegend';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { tMessage } from '@/i18n';
import { ApiError, api } from '@/lib/api';
import { attempt, useWords } from './data';

interface Draft {
  word_hy: string;
  word_en: string;
  hint_hy: string;
  hint_en: string;
}
const empty: Draft = { word_hy: '', word_en: '', hint_hy: '', hint_en: '' };

function Code({ word, lang }: { word: string; lang: Lang }) {
  const check = validateWord(word, lang);
  if (!check.ok) return null;
  return <span className="font-mono text-sm tracking-[0.3em] text-primary">{encodeWord(word, lang).join(' ')}</span>;
}

export function DecipherWordsPage() {
  const { t } = useTranslation();
  const words = useWords();
  const [editing, setEditing] = useState<DecipherWord | null>(null);
  const [draft, setDraft] = useState<Draft>(empty);
  const [serverErrors, setServerErrors] = useState<FieldError[]>([]);

  // Live validation against the keypad mapping.
  const live = (lang: Lang) => {
    const v = draft[`word_${lang}`];
    if (!v.trim()) return null;
    const check = validateWord(v, lang);
    return check.ok ? null : { key: 'errors.invalidLetters', params: { letters: check.invalid.join(' ') } };
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = decipherWordInputSchema.safeParse({ ...draft, isDemo: editing?.isDemo ?? false });
    if (!parsed.success) return setServerErrors(toFieldErrors(parsed.error));
    try {
      if (editing) await api(`/api/words/${editing.id}`, { method: 'PUT', json: parsed.data });
      else await api('/api/words', { method: 'POST', json: parsed.data });
      setEditing(null);
      setDraft(empty);
      setServerErrors([]);
      void words.reload();
    } catch (err) {
      if (err instanceof ApiError) setServerErrors(err.fields);
    }
  };

  const fieldError = (path: string) => {
    const lang = path.endsWith('_en') ? 'en' : 'hy';
    const msg = path.startsWith('word') ? live(lang) : null;
    const e = msg ?? serverErrors.find((x) => x.path === path);
    return e ? <p className="text-xs text-destructive">{tMessage(e)}</p> : null;
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_420px]">
      <Card>
        <CardHeader>
          <CardTitle>{t('admin.decipher.title')}</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {words.data?.length === 0 && <p className="py-4 text-muted-foreground">{t('admin.decipher.none')}</p>}
          {words.data?.map((w) => (
            <div key={w.id} className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-1 py-2">
              <div className="min-w-40 flex-1">
                <div className="font-bold tracking-wide">{w.word_hy}</div>
                <Code word={w.word_hy} lang="hy" />
              </div>
              <div className="min-w-40 flex-1">
                <div className="font-bold tracking-wide">{w.word_en}</div>
                <Code word={w.word_en} lang="en" />
              </div>
              <Badge variant="outline">{t('admin.decipher.used', { count: w.timesUsed })}</Badge>
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                aria-label={t('common.edit')}
                onClick={() => {
                  setEditing(w);
                  setDraft({ word_hy: w.word_hy, word_en: w.word_en, hint_hy: w.hint_hy ?? '', hint_en: w.hint_en ?? '' });
                  setServerErrors([]);
                }}
              >
                <Pencil />
              </Button>
              <Confirm
                title={t('admin.decipher.deleteConfirm', { word: w.word_hy })}
                onConfirm={async () => {
                  if (await attempt(() => api(`/api/words/${w.id}`, { method: 'DELETE' }), 'common.deleted')) void words.reload();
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

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{editing ? t('common.edit') : t('admin.decipher.new')}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={save} className="space-y-3">
              {(['word_hy', 'word_en', 'hint_hy', 'hint_en'] as const).map((f) => (
                <div key={f} className="space-y-1">
                  <Label htmlFor={`w-${f}`}>{t(`admin.decipher.${f}`)}</Label>
                  <Input
                    id={`w-${f}`}
                    value={draft[f]}
                    onChange={(e) => setDraft((d) => ({ ...d, [f]: e.target.value }))}
                    className="h-11"
                    lang={f.endsWith('_en') ? 'en' : 'hy'}
                    autoCapitalize={f.startsWith('word') ? 'characters' : 'sentences'}
                  />
                  {f.startsWith('word') && draft[f] && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {t('admin.decipher.code')}: <Code word={draft[f]} lang={f.endsWith('_en') ? 'en' : 'hy'} />
                    </div>
                  )}
                  {fieldError(f)}
                </div>
              ))}
              <div className="flex gap-2">
                <Button type="submit" className="min-h-11" disabled={!!live('hy') || !!live('en')}>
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
                    }}
                  >
                    {t('common.cancel')}
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t('admin.decipher.keypad')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <KeypadLegend lang="hy" />
            <KeypadLegend lang="en" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
