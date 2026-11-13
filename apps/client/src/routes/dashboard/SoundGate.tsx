import { Volume2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';

/** First-load overlay: a click unlocks audio playback (browser autoplay policy). */
export function SoundGate({ onEnable }: { onEnable: () => void }) {
  const { t } = useTranslation();
  return (
    <motion.button
      type="button"
      onClick={onEnable}
      className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-black/70 backdrop-blur-md"
      style={{ cursor: 'pointer' }}
      exit={{ opacity: 0 }}
    >
      <div className="glass flex h-56 w-56 items-center justify-center rounded-full">
        <Volume2 size={120} strokeWidth={1.6} />
      </div>
      <div className="display-title neon-text text-[88px]">{t('dashboard.enableSound')}</div>
      <div className="text-[34px] text-white/70">{t('dashboard.enableSoundHint')}</div>
    </motion.button>
  );
}
