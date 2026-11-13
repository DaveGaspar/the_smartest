import type { PublicState } from '@smartest/shared';
import confetti from 'canvas-confetti';
import { Trophy } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { PLAYER_HEX, playerById } from '@/lib/game';

function celebrate(): () => void {
  const colors = ['#FF3B3B', '#FFC93C', '#3BA7FF', '#3BFF8A', '#ffffff'];
  const end = Date.now() + 4500;
  let raf = 0;
  const frame = () => {
    void confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0, y: 0.75 }, colors });
    void confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1, y: 0.75 }, colors });
    if (Date.now() < end) raf = requestAnimationFrame(frame);
  };
  void confetti({ particleCount: 220, spread: 120, startVelocity: 55, origin: { y: 0.55 }, colors });
  frame();
  const again = setInterval(() => void confetti({ particleCount: 120, spread: 160, origin: { y: 0.4 }, colors }), 7000);
  return () => {
    cancelAnimationFrame(raf);
    clearInterval(again);
    confetti.reset();
  };
}

export function WinnerScene({ state }: { state: PublicState }) {
  const { t } = useTranslation();
  const standings = state.standings ?? [];
  const winner = playerById(state, standings[0]);
  const color = winner?.color ? PLAYER_HEX[winner.color] : '#ffc93c';

  useEffect(() => celebrate(), []);

  return (
    <div className="absolute inset-0 flex items-center gap-16 px-[110px]">
      <div className="flex flex-1 flex-col items-center text-center">
        <motion.div
          initial={{ scale: 0, rotate: -30, y: 100 }}
          animate={{ scale: 1, rotate: 0, y: 0 }}
          transition={{ type: 'spring', stiffness: 90, damping: 10, delay: 0.2 }}
          className="relative"
        >
          <div className="absolute inset-0 rounded-full blur-[70px]" style={{ background: 'radial-gradient(circle, #ffc93c 0%, transparent 70%)' }} />
          <Trophy className="relative size-[260px] text-[#ffc93c]" strokeWidth={1.2} style={{ filter: 'drop-shadow(0 0 40px #ffc93c)' }} />
        </motion.div>
        <motion.div className="eyebrow mt-8 text-[36px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
          {t('dashboard.winner.title')}
        </motion.div>
        <motion.div
          className="mt-4 flex items-center gap-6"
          initial={{ opacity: 0, scale: 1.6, filter: 'blur(20px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          transition={{ delay: 1.1, duration: 0.8 }}
        >
          <span className="text-[150px]">{winner?.avatar}</span>
          <span className="display-title text-[150px]" style={{ color, textShadow: `0 0 50px ${color}` }}>
            {winner?.name}
          </span>
        </motion.div>
        {winner && <div className="tabular mt-2 text-[56px] font-black text-white/85">{t('common.points', { count: winner.scores.r3 })}</div>}
      </div>
      <motion.div className="glass w-[620px] flex-none p-8" initial={{ opacity: 0, x: 120 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.6 }}>
        <div className="eyebrow mb-5 text-[24px]">{t('dashboard.winner.standings')}</div>
        <div className="space-y-3">
          {standings.slice(0, 8).map((id, i) => {
            const p = playerById(state, id);
            if (!p) return null;
            const hex = p.color ? PLAYER_HEX[p.color] : null;
            return (
              <motion.div
                key={id}
                className="flex h-[70px] items-center gap-4 rounded-2xl bg-white/6 px-5"
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 1.8 + i * 0.12 }}
                style={hex ? { boxShadow: `inset 6px 0 0 ${hex}` } : undefined}
              >
                <span className="tabular w-10 text-[34px] font-black text-white/60">{i + 1}</span>
                <span className="text-[38px]">{p.avatar}</span>
                <span className="min-w-0 flex-1 truncate text-[32px] font-extrabold">{p.name}</span>
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
