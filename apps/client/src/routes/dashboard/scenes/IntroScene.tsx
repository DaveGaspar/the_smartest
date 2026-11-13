import type { PublicState } from '@smartest/shared';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';

const KIND_BY_PHASE: Record<string, { key: 'r1' | 'decipher' | 'r2' | 'r3' | 'tiebreak'; num: string }> = {
  R1_INTRO: { key: 'r1', num: '1' },
  DECIPHER_INTRO: { key: 'decipher', num: '★' },
  R2_INTRO: { key: 'r2', num: '2' },
  R3_INTRO: { key: 'r3', num: '3' },
  TIEBREAK_INTRO: { key: 'tiebreak', num: '!' },
};

/** Round intro card: round title and a one-line summary of the rules. */
export function IntroScene({ state, extra }: { state: PublicState; extra?: React.ReactNode }) {
  const { t } = useTranslation();
  const kind = KIND_BY_PHASE[state.phase] ?? { key: 'r1', num: '1' };
  const rules = t(`rounds.${kind.key}.rules`, {
    count: kind.key === 'r1' ? state.counts.r1Advance : state.counts.r2Advance,
    sec: state.counts.r2TurnSec,
    line: state.counts.r3LineLength,
    bonus: state.counts.r3LineBonus,
  });
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center px-40 text-center">
      <motion.div
        className="relative mb-10 flex h-[300px] w-[300px] items-center justify-center rounded-full"
        style={{
          background: 'radial-gradient(circle at 35% 30%, #5b7bff 0%, #2a2f9e 45%, #0d0f3f 100%)',
          boxShadow: '0 0 0 6px rgba(59,232,255,0.6), 0 0 90px rgba(59,232,255,0.5), inset 0 -20px 60px rgba(0,0,0,0.5)',
        }}
        initial={{ scale: 0, rotate: -120 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 120, damping: 12 }}
      >
        <span className="display-title text-[200px] text-white" style={{ textShadow: '0 0 40px rgba(255,255,255,0.6)' }}>
          {kind.num}
        </span>
      </motion.div>
      <motion.h1
        className="display-title gradient-title text-[150px]"
        initial={{ opacity: 0, y: 60 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.6 }}
      >
        {t(`rounds.${kind.key}.title`)}
      </motion.h1>
      <motion.p
        className="mt-10 max-w-[1500px] text-[46px] leading-snug font-semibold text-white/85"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7, duration: 0.6 }}
      >
        {rules}
      </motion.p>
      {extra}
    </div>
  );
}
