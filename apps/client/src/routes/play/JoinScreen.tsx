import { AVATARS, type I18nMessage, type JoinResult } from '@smartest/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { tMessage } from '@/i18n';
import { cn } from '@/lib/utils';
import { getActiveSocket } from '@/store/surface';

export function JoinScreen({ onJoined }: { onJoined: (r: JoinResult) => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<string>(() => AVATARS[Math.floor(Math.random() * AVATARS.length)]!);
  const [error, setError] = useState<I18nMessage | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const socket = getActiveSocket();
    if (!socket?.connected) return setError({ key: 'errors.network' });
    setBusy(true);
    setError(null);
    try {
      const res = await socket.timeout(8000).emitWithAck('player:join', { name, avatar: avatar as (typeof AVATARS)[number] });
      if (res.ok && res.data) onJoined(res.data);
      else if (!res.ok) setError(res.error);
    } catch {
      setError({ key: 'errors.network' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-6">
      <div className="space-y-2">
        <Label htmlFor="name" className="text-base text-white/80">
          {t('player.yourName')}
        </Label>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={24}
          autoComplete="nickname"
          autoCapitalize="words"
          placeholder={t('player.namePlaceholder')}
          className="h-14 rounded-2xl text-xl"
          aria-invalid={!!error}
        />
        {error && <p className="text-sm font-medium text-red-400">{tMessage(error)}</p>}
      </div>

      <div className="space-y-3">
        <div className="text-base text-white/80">{t('player.chooseAvatar')}</div>
        <div className="grid grid-cols-6 gap-2">
          {AVATARS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAvatar(a)}
              aria-pressed={avatar === a}
              className={cn(
                'flex aspect-square items-center justify-center rounded-2xl text-3xl transition-transform',
                avatar === a ? 'scale-105 bg-white/90 shadow-[0_0_20px] shadow-sky-400/60' : 'bg-white/8 active:scale-95',
              )}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      <Button type="submit" size="lg" disabled={busy || !name.trim()} className="mt-auto h-16 rounded-2xl text-xl font-bold">
        {busy ? t('player.joining') : t('player.join')}
      </Button>
    </form>
  );
}
