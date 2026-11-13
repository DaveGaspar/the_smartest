import type { PublicQuestion } from '@smartest/shared';
import { motion } from 'motion/react';
import { OPTION_STYLES, OptionBadge } from '@/components/game/options';
import { mediaUrl } from '@/lib/api';
import { loc, locArray, useLang } from '@/lib/hooks';
import { cn } from '@/lib/utils';

/** Question text (+ image) in a glass panel. Sized for reading from the back of a room. */
export function QuestionCard({ question, compact = false }: { question: PublicQuestion; compact?: boolean }) {
  const lang = useLang();
  const text = loc(question, 'text', lang);
  const img = mediaUrl(question.imagePath);
  const size = text.length > 140 ? 52 : text.length > 80 ? 60 : 72;
  return (
    <motion.div
      key={question.id}
      className="glass flex items-center gap-10 px-14 py-10"
      initial={{ opacity: 0, y: 30, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45 }}
    >
      <div
        className="min-w-0 flex-1 font-extrabold text-white"
        style={{ fontSize: compact ? Math.max(48, size - 12) : size, lineHeight: 1.18, textWrap: 'balance' }}
        lang={lang}
      >
        {text}
      </div>
      {img && <img src={img} alt="" className="max-h-[360px] max-w-[560px] flex-none rounded-3xl object-contain shadow-2xl" />}
    </motion.div>
  );
}

/** The four options, colour + letter + shape. With `reveal`, the correct one lights up and bars show the spread. */
export function OptionsGrid({
  question,
  reveal,
  height = 150,
}: {
  question: PublicQuestion;
  reveal: { correctIndex: number; counts?: number[] } | null;
  height?: number;
}) {
  const lang = useLang();
  const options = locArray(question, lang);
  const total = reveal?.counts?.reduce((a, b) => a + b, 0) ?? 0;
  return (
    <div className="grid grid-cols-2 gap-6">
      {options.map((text, i) => {
        const s = OPTION_STYLES[i]!;
        const correct = reveal?.correctIndex === i;
        const dim = reveal && !correct;
        const count = reveal?.counts?.[i] ?? 0;
        return (
          <motion.div
            key={i}
            className={cn('relative flex items-center gap-6 overflow-hidden rounded-[30px] px-7')}
            style={{
              height,
              background: `linear-gradient(135deg, ${s.color} 0%, ${s.color}cc 60%, ${s.color}99 100%)`,
              boxShadow: correct ? `0 0 0 6px #fff, 0 0 70px ${s.glow}` : `0 10px 30px rgba(0,0,0,0.35)`,
            }}
            initial={{ opacity: 0, x: i % 2 === 0 ? -40 : 40 }}
            animate={{ opacity: dim ? 0.28 : 1, x: 0, scale: correct ? 1.03 : 1 }}
            transition={{ delay: reveal ? 0 : 0.15 + i * 0.08, duration: 0.4 }}
          >
            {reveal?.counts && total > 0 && (
              <motion.div
                className="absolute inset-y-0 left-0 bg-white/22"
                initial={{ width: 0 }}
                animate={{ width: `${(count / total) * 100}%` }}
                transition={{ duration: 0.9, ease: 'easeOut' }}
              />
            )}
            <OptionBadge index={i} size={84} className="relative" />
            <div className="relative min-w-0 flex-1 text-[44px] leading-tight font-extrabold text-white" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.35)' }} lang={lang}>
              {text}
            </div>
            {reveal?.counts && (
              <div className="tabular relative text-[56px] font-black text-white" style={{ fontStretch: '80%' }}>
                {count}
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}
