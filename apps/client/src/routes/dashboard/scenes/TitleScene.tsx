import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';

/** Title / holding card. */
export function TitleScene({ title, subtitle }: { title: string; subtitle?: string }) {
  const { t } = useTranslation();
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center">
      <motion.div
        className="ring-spin absolute h-[860px] w-[860px] rounded-full"
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0 20%, rgba(59,232,255,0.5) 25%, transparent 30% 55%, rgba(255,59,212,0.45) 60%, transparent 65% 100%)',
          maskImage: 'radial-gradient(circle, transparent 60%, #000 61%, #000 63%, transparent 64%)',
          WebkitMaskImage: 'radial-gradient(circle, transparent 60%, #000 61%, #000 63%, transparent 64%)',
        }}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.2 }}
      />
      <motion.div
        className="absolute h-[620px] w-[620px] rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(90,120,255,0.35), transparent 70%)' }}
        animate={{ scale: [1, 1.08, 1] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="eyebrow relative mb-8 text-[34px]"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        {subtitle ?? t('common.appTitle')}
      </motion.div>
      <motion.h1
        className="display-title gradient-title relative text-center text-[200px]"
        initial={{ opacity: 0, scale: 1.15, filter: 'blur(12px)' }}
        animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
        transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
      >
        {title}
      </motion.h1>
    </div>
  );
}
