import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { tMessage } from '@/i18n';
import { ApiError, api } from '@/lib/api';
import type { I18nMessage } from '@smartest/shared';

export function Login({ onLogin }: { onLogin: (token: string) => void }) {
  const { t } = useTranslation();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<I18nMessage | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { token } = await api<{ token: string }>('/api/admin/login', { method: 'POST', json: { pin } });
      onLogin(token);
    } catch (err) {
      setError(err instanceof ApiError ? err.error : { key: 'errors.server' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">{t('admin.loginTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="pin">{t('admin.pin')}</Label>
              <Input
                id="pin"
                type="password"
                inputMode="numeric"
                autoComplete="current-password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="h-12 text-lg"
                autoFocus
              />
              {error && <p className="text-sm text-destructive">{tMessage(error)}</p>}
            </div>
            <Button type="submit" className="h-12 w-full text-base" disabled={busy || !pin}>
              {t('admin.login')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
