import { type PublicState, getKeypad } from '@smartest/shared';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { TimerRing } from '@/components/game/Timer';
import { playerById } from '@/lib/game';

function SolverList({ state }: { state: PublicState }) {
  const { t } = useTranslation();
  const d = state.decipher!;
  const solves = [...d.solves].sort((a, b) => a.ms - b.ms);
  const unsolved = (d.order ?? []).filter((id) => !solves.some((s) => s.playerId === id));
  return (
    <div className="glass flex h-full flex-col gap-3 p-8">
      <div className="eyebrow text-[24px]">{d.order ? t('dashboard.decipher.order') : t('dashboard.decipher.solvers')}</div>
      {solves.length === 0 && !d.order && <div className="mt-6 text-center text-[30px] text-white/50">{t('dashboard.decipher.nobodyYet')}</div>}
      {unsolved.map((id, i) => {
        const p = playerById(state, id);
        return (
          <motion.div
            key={id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.55 }}
            transition={{ delay: 0.3 + i * 0.1 }}
            className="order-last flex h-[66px] items-center gap-4 rounded-2xl bg-white/5 px-5"
          >
            <span className="tabular w-[50px] text-[34px] font-black text-white/60">{solves.length + i + 1}</span>
            <span className="text-[38px]">{p?.avatar}</span>
            <span className="min-w-0 flex-1 truncate text-[32px] font-bold">{p?.name}</span>
            <span className="text-[24px] text-white/60">{t('dashboard.decipher.notSolved')}</span>
          </motion.div>
        );
      })}
      <AnimatePresence>
        {solves.map((s, i) => {
          const p = playerById(state, s.playerId);
          return (
            <motion.div
              key={s.playerId}
              layout
              initial={{ opacity: 0, x: 80, scale: 0.8 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 220, damping: 18 }}
              className="flex h-[76px] items-center gap-4 rounded-2xl bg-white/8 px-5"
            >
              <span className="tabular w-[50px] text-[40px] font-black text-[#3be8ff]">{i + 1}</span>
              <span className="text-[44px]">{p?.avatar}</span>
              <span className="min-w-0 flex-1 truncate text-[36px] font-extrabold">{p?.name}</span>
              <span className="tabular text-[30px] font-bold text-white/70">{t('common.secondsValue', { value: (s.ms / 1000).toFixed(1) })}</span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export function DecipherScene({ state }: { state: PublicState }) {
  const { t } = useTranslation();
  const d = state.decipher;
  if (!d) return null;
  const lang = d.lang ?? 'hy';
  const keypad = getKeypad(lang);
  const results = state.phase === 'DECIPHER_RESULTS';
  const letters = d.word ? [...d.word] : Array.from({ length: d.length }, () => '');
  const hint = lang === 'hy' ? d.hint_hy : d.hint_en;

  if (results && (d.skipped || !d.code)) {
    const order = (d.order ?? []).map((id) => playerById(state, id)).filter(Boolean);
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-10 px-40">
        <div className="text-[44px] font-bold text-white/80">{t('dashboard.decipher.skipped')}</div>
        <div className="flex flex-wrap justify-center gap-4">
          {order.map((p, i) => (
            <div key={p!.id} className="glass flex items-center gap-4 rounded-[24px] px-6 py-3 text-[36px] font-extrabold">
              <span className="text-[#3be8ff]">{i + 1}</span>
              <span>{p!.avatar}</span>
              {p!.name}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 flex gap-12 px-[90px] pt-[60px] pb-[60px]">
      <div className="flex min-w-0 flex-1 flex-col gap-10">
        <div className="flex items-start justify-between">
          <div>
            <div className="eyebrow text-[28px]">{t('rounds.decipher.title')}</div>
            <div className="mt-3 text-[34px] font-semibold text-white/70">{t('dashboard.decipher.code')}</div>
          </div>
          {state.phase === 'DECIPHER' && <TimerRing timer={state.timer} size={180} />}
        </div>

        {/* The code and the letter boxes, column by column */}
        <div className="flex flex-wrap justify-center gap-5">
          {(d.code ?? []).map((digit, i) => (
            <div key={i} className="flex flex-col items-center gap-4">
              <motion.div
                className="tabular flex h-[130px] w-[110px] items-center justify-center rounded-[26px] text-[96px] font-black"
                style={{ background: 'linear-gradient(180deg, #3be8ff33, #3be8ff11)', border: '3px solid #3be8ff', color: '#3be8ff', textShadow: '0 0 30px #3be8ff' }}
                initial={{ opacity: 0, y: -40, rotateX: 90 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                transition={{ delay: 0.1 * i, type: 'spring', stiffness: 200, damping: 16 }}
              >
                {digit}
              </motion.div>
              <motion.div
                className="flex h-[130px] w-[110px] items-center justify-center rounded-[26px] border-[3px] border-white/30 bg-white/5 text-[88px] font-black text-white"
                animate={letters[i] ? { scale: [0.6, 1.1, 1], borderColor: '#3bff8a' } : {}}
                transition={{ delay: 0.15 * i, duration: 0.5 }}
              >
                {letters[i]}
              </motion.div>
            </div>
          ))}
        </div>
        {hint && <div className="text-center text-[38px] font-semibold text-[#ffc93c]">{t('dashboard.decipher.hint', { hint })}</div>}

        {/* Keypad legend */}
        <div className="mt-auto grid grid-cols-4 gap-4">
          {keypad.map((k) => (
            <div key={k.digit} className="glass flex items-center gap-5 rounded-[22px] px-5 py-3">
              <span className="text-[60px] font-black text-[#3be8ff]">{k.digit}</span>
              <span className="text-[34px] font-bold tracking-wider text-white">{k.letters.join(' ')}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="w-[560px] flex-none">
        <SolverList state={state} />
      </div>
    </div>
  );
}
