import type { PlayerState, PublicQuestion } from '@smartest/shared';
import { motion } from 'motion/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OPTION_STYLES, OptionBadge } from '@/components/game/options';
import { tMessage } from '@/i18n';
import { mediaUrl } from '@/lib/api';
import { vibrate } from '@/lib/device';
import { roundOfPhase } from '@/lib/game';
import { loc, locArray, useLang } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { sendIntent } from '@/store/surface';

export function Centered({ icon, title, hint, children }: { icon?: string; title: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      {icon && <div className="text-7xl">{icon}</div>}
      <h2 className="text-3xl font-black" style={{ fontStretch: '80%' }}>
        {title}
      </h2>
      {hint && <p className="max-w-xs text-lg text-white/70">{hint}</p>}
      {children}
    </div>
  );
}

export function ScoreChip({ state }: { state: PlayerState }) {
  const { t } = useTranslation();
  const me = state.me;
  if (!me) return null;
  const round = roundOfPhase(state);
  return <div className="rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold">{t('player.roundScore', { count: me.scores[round] })}</div>;
}

export function QuestionText({ question }: { question: PublicQuestion }) {
  const lang = useLang();
  const img = mediaUrl(question.imagePath);
  return (
    <div className="space-y-3">
      <p className="text-xl leading-snug font-bold" lang={lang}>
        {loc(question, 'text', lang)}
      </p>
      {img && <img src={img} alt="" className="max-h-44 w-full rounded-2xl object-contain" />}
    </div>
  );
}

/** Four big answer buttons. One tap locks the answer in. */
export function AnswerButtons({
  question,
  onPick,
  disabled,
}: {
  question: PublicQuestion;
  onPick: (choice: number) => void;
  disabled?: boolean;
}) {
  const lang = useLang();
  const options = locArray(question, lang);
  return (
    <div className="grid flex-1 grid-cols-1 gap-3">
      {options.map((text, i) => {
        const s = OPTION_STYLES[i]!;
        return (
          <motion.button
            key={i}
            type="button"
            disabled={disabled}
            whileTap={{ scale: 0.96 }}
            onClick={() => onPick(i)}
            className="flex min-h-[68px] items-center gap-4 rounded-2xl px-4 py-3 text-left text-lg font-extrabold text-white shadow-lg disabled:opacity-60"
            style={{ background: `linear-gradient(135deg, ${s.color}, ${s.color}bb)` }}
            lang={lang}
          >
            <OptionBadge index={i} size={44} />
            <span className="min-w-0 flex-1">{text}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

/** The locked-in choice, shown after tapping. */
export function LockedChoice({ question, choice, correctIndex }: { question: PublicQuestion; choice: number | null; correctIndex?: number }) {
  const lang = useLang();
  const options = locArray(question, lang);
  return (
    <div className="space-y-2">
      {options.map((text, i) => {
        const s = OPTION_STYLES[i]!;
        const mine = choice === i;
        const right = correctIndex === i;
        return (
          <div
            key={i}
            className={cn('flex items-center gap-3 rounded-xl px-3 py-2 text-base font-bold', !mine && !right && 'opacity-35')}
            style={{ background: mine || right ? `${s.color}` : `${s.color}55`, outline: right ? '3px solid #fff' : undefined }}
            lang={lang}
          >
            <OptionBadge index={i} size={32} />
            <span className="min-w-0 flex-1">{text}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Send an answer intent with optimistic locking; returns [pending choice, pick]. */
export function useAnswer(type: 'r1Answer' | 'tbAnswer', questionId: string | undefined) {
  const [pending, setPending] = useState<{ q: string; choice: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pick = async (choice: number) => {
    if (!questionId || pending?.q === questionId) return;
    setPending({ q: questionId, choice });
    setError(null);
    vibrate(40);
    const res = await sendIntent({ type, questionId, choice });
    if (!res.ok) {
      setError(tMessage(res.error));
      if (res.error.key !== 'errors.alreadyAnswered') setPending(null);
    }
  };
  return { pendingChoice: pending && pending.q === questionId ? pending.choice : null, pick, error };
}
