import { type PlayerState, getKeypad } from '@smartest/shared';
import { Delete, PartyPopper } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { tMessage } from '@/i18n';
import { vibrate } from '@/lib/device';
import { cn } from '@/lib/utils';
import { sendIntent } from '@/store/surface';
import { Centered } from './common';

/** On-screen letter keypad grouped by digit: no Armenian keyboard needed on the phone. */
export function DecipherScreen({ state }: { state: PlayerState }) {
  const { t } = useTranslation();
  const d = state.decipher!;
  const me = state.me!;
  const [letters, setLetters] = useState<string[]>([]);
  const [shake, setShake] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (state.phase === 'DECIPHER_INTRO' || !d.code || !d.lang) return <Centered icon="🔐" title={t('player.decipher.waitStart')} />;
  if (me.decipher.solved) {
    return (
      <Centered title={t('player.decipher.solved')}>
        <PartyPopper className="size-20 text-emerald-400" />
        {me.decipher.rank && <div className="text-2xl font-black text-emerald-300">{t('player.decipher.rank', { rank: me.decipher.rank })}</div>}
      </Centered>
    );
  }
  if (d.closed || state.phase === 'DECIPHER_RESULTS') return <Centered icon="⏱️" title={t('player.decipher.notSolved')} />;

  const keypad = getKeypad(d.lang);
  const code = d.code;
  const pos = Math.min(letters.length, code.length - 1);
  const nextDigit = letters.length < code.length ? code[letters.length] : null;

  const type = (l: string) => {
    if (letters.length >= code.length) return;
    vibrate(15);
    setError(null);
    setLetters((x) => [...x, l]);
  };
  const submit = async () => {
    setBusy(true);
    const res = await sendIntent({ type: 'decipherGuess', guess: letters.join('') });
    setBusy(false);
    if (!res.ok) return setError(tMessage(res.error));
    if (!res.data?.correct) {
      vibrate([80, 40, 80]);
      setShake((s) => s + 1);
      setError(t('player.decipher.wrong'));
    } else {
      vibrate([60, 30, 60, 30, 120]);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="text-center text-lg font-bold">{t('player.decipher.title')}</div>
      {/* Code + typed letters */}
      <div key={shake} className={cn('flex justify-center gap-2', shake > 0 && 'animate-shake')}>
        {code.map((digit, i) => (
          <div key={i} className="flex flex-col items-center gap-1.5">
            <div className={cn('flex h-10 w-11 items-center justify-center rounded-lg text-xl font-black', i === pos && !letters[i] ? 'bg-sky-400 text-black' : 'bg-sky-400/20 text-sky-300')}>
              {digit}
            </div>
            <div className="flex h-12 w-11 items-center justify-center rounded-lg border-2 border-white/25 bg-white/5 text-2xl font-black">{letters[i] ?? ''}</div>
          </div>
        ))}
      </div>
      {error && <p className="text-center text-sm font-semibold text-red-400">{error}</p>}

      {/* Keypad */}
      <div className="grid grid-cols-2 gap-2">
        {keypad.map((k) => (
          <div
            key={k.digit}
            className={cn('rounded-xl border p-1.5', nextDigit === k.digit ? 'border-sky-400 bg-sky-400/10' : 'border-white/10 bg-white/5')}
          >
            <div className="mb-1 text-center text-xs font-black text-sky-300">{k.digit}</div>
            <div className="flex gap-1">
              {k.letters.map((l) => (
                <motion.button
                  key={l}
                  type="button"
                  whileTap={{ scale: 0.85 }}
                  onClick={() => type(l)}
                  className="flex h-11 min-w-0 flex-1 basis-0 items-center justify-center rounded-lg bg-white/12 text-xl font-bold active:bg-sky-400/40"
                >
                  {l}
                </motion.button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-auto grid grid-cols-[auto_1fr] gap-2">
        <Button
          variant="secondary"
          className="h-14 w-16"
          aria-label={t('player.decipher.backspace')}
          onClick={() => setLetters((x) => x.slice(0, -1))}
          onDoubleClick={() => setLetters([])}
        >
          <Delete className="size-6" />
        </Button>
        <Button className="h-14 text-xl font-black" disabled={busy || letters.length !== code.length} onClick={() => void submit()}>
          {t('player.decipher.submit')}
        </Button>
      </div>
    </div>
  );
}
