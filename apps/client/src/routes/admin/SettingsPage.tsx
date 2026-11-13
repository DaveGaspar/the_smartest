import { DEFAULT_SETTINGS, DEMO_PRESET, type FieldError, type GameSettings, settingsSchema, toFieldErrors } from '@smartest/shared';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { tMessage } from '@/i18n';
import { ApiError, api, setAdminToken } from '@/lib/api';
import { attempt, useApi } from './content/data';

type Key = keyof GameSettings;

const GROUPS: { titleKey: string; fields: Key[] }[] = [
  { titleKey: 'admin.settings.general', fields: ['appTitle_hy', 'appTitle_en', 'wifiHint_hy', 'wifiHint_en', 'maxPlayers', 'carryScoresBetweenRounds'] },
  { titleKey: 'admin.settings.round1', fields: ['r1QuestionCount', 'r1TimerSec', 'r1AutoCloseWhenAllAnswered', 'r1Advance'] },
  { titleKey: 'admin.settings.decipher', fields: ['decipherTimeLimitSec'] },
  { titleKey: 'admin.settings.round2', fields: ['r2Circles', 'r2TopicsPerCircle', 'r2TurnSec', 'r2ShowQuestionOnDashboard', 'r2Advance'] },
  { titleKey: 'admin.settings.round3', fields: ['r3TurnsPerPlayer', 'r3GridSize', 'r3QuestionTimerSec', 'r3LineLength', 'r3LineBonus'] },
  { titleKey: 'admin.settings.tiebreak', fields: ['tiebreakTimerSec'] },
];

/** Settings form, reused by the new-game wizard. */
export function SettingsForm({
  value,
  onChange,
  errors,
}: {
  value: GameSettings;
  onChange: (s: GameSettings) => void;
  errors: FieldError[];
}) {
  const { t } = useTranslation();
  const field = (k: Key) => {
    const v = value[k];
    const e = errors.find((x) => x.path === k);
    const label = t(`admin.settings.field.${k}`);
    if (typeof v === 'boolean') {
      return (
        <label key={k} className="flex min-h-11 items-center gap-3 text-sm">
          <Switch checked={v} onCheckedChange={(c) => onChange({ ...value, [k]: c })} />
          {label}
        </label>
      );
    }
    return (
      <div key={k} className="space-y-1">
        <Label htmlFor={`s-${k}`}>{label}</Label>
        <Input
          id={`s-${k}`}
          type={typeof v === 'number' ? 'number' : 'text'}
          value={v}
          onChange={(ev) => onChange({ ...value, [k]: typeof v === 'number' ? Number(ev.target.value) : ev.target.value })}
          className="h-11"
        />
        {e && <p className="text-xs text-destructive">{tMessage(e)}</p>}
      </div>
    );
  };
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {GROUPS.map((g) => (
        <Card key={g.titleKey}>
          <CardHeader>
            <CardTitle className="text-base">{t(g.titleKey)}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">{g.fields.map(field)}</CardContent>
        </Card>
      ))}
    </div>
  );
}

function PinCard() {
  const { t } = useTranslation();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const { token } = await api<{ token: string }>('/api/settings/pin', { method: 'POST', json: { current, next } });
      setAdminToken(token);
      setCurrent('');
      setNext('');
      toast.success(t('admin.settings.pinChanged'));
      window.location.reload();
    } catch (err) {
      if (err instanceof ApiError) setError(tMessage(err.fields[0] ?? err.error));
    }
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t('admin.settings.pinTitle')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div className="space-y-1">
            <Label htmlFor="pin-cur">{t('admin.settings.currentPin')}</Label>
            <Input id="pin-cur" type="password" inputMode="numeric" value={current} onChange={(e) => setCurrent(e.target.value)} className="h-11" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="pin-new">{t('admin.settings.newPin')}</Label>
            <Input id="pin-new" type="password" inputMode="numeric" value={next} onChange={(e) => setNext(e.target.value)} className="h-11" />
          </div>
          <Button type="submit" className="min-h-11" disabled={!current || !next}>
            {t('admin.settings.changePin')}
          </Button>
        </form>
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      </CardContent>
    </Card>
  );
}

export function SettingsPage() {
  const { t } = useTranslation();
  const saved = useApi<GameSettings>('/api/settings');
  const [draft, setDraft] = useState<GameSettings | null>(null);
  const [errors, setErrors] = useState<FieldError[]>([]);

  useEffect(() => {
    if (saved.data) setDraft(saved.data);
  }, [saved.data]);

  useEffect(() => {
    if (!draft) return;
    const r = settingsSchema.safeParse(draft);
    setErrors(r.success ? [] : toFieldErrors(r.error));
  }, [draft]);

  if (!draft) return <p className="text-muted-foreground">{t('common.loading')}</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{t('admin.settings.title')}</h1>
        <div className="flex-1" />
        <Button variant="outline" className="min-h-11" onClick={() => setDraft({ ...draft, ...DEMO_PRESET })}>
          {t('admin.settings.demoPreset')}
        </Button>
        <Button variant="outline" className="min-h-11" onClick={() => setDraft({ ...DEFAULT_SETTINGS })}>
          {t('admin.settings.defaults')}
        </Button>
        <Button
          className="min-h-11"
          disabled={errors.length > 0}
          onClick={async () => {
            const r = await attempt(() => api<GameSettings>('/api/settings', { method: 'PUT', json: draft }), 'admin.settings.saved');
            if (r) saved.setData(r);
          }}
        >
          {t('common.save')}
        </Button>
      </div>
      <SettingsForm value={draft} onChange={setDraft} errors={errors} />
      <PinCard />
    </div>
  );
}
