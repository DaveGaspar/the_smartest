import type { PublicState } from '@smartest/shared';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { setLanguage } from '@/i18n';
import { connectSocket } from '@/lib/socket';
import { useLang } from '@/lib/hooks';
import { useConnection } from '@/store/connection';
import { setActiveSocket, useDashboardStore } from '@/store/surface';
import { SoundGate } from './SoundGate';
import { Stage } from './Stage';
import { LobbyScene } from './scenes/LobbyScene';
import { TitleScene } from './scenes/TitleScene';
import './dashboard.css';

/** Which scene to show; the key drives the animated transition. */
function sceneKey(state: PublicState | null): string {
  if (!state) return 'title';
  if (state.display.holding) return 'holding';
  return state.phase;
}

function Scene({ state }: { state: PublicState | null }) {
  const lang = useLang();
  if (!state || state.display.holding) {
    const title = state?.title[lang];
    const other = state?.title[lang === 'hy' ? 'en' : 'hy'];
    return <TitleScene title={title ?? ''} {...(other ? { subtitle: other } : {})} />;
  }
  switch (state.phase) {
    case 'LOBBY':
      return <LobbyScene state={state} />;
    default:
      return <TitleScene title={state.title[lang]} subtitle={state.title[lang === 'hy' ? 'en' : 'hy']} />;
  }
}

export default function Dashboard() {
  const state = useDashboardStore((s) => s.state);
  const setState = useDashboardStore((s) => s.setState);
  const setStatus = useConnection((s) => s.setStatus);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    const socket = connectSocket(() => ({ role: 'dashboard' }));
    setActiveSocket(socket);
    socket.on('connect', () => setStatus('connected'));
    socket.on('disconnect', () => setStatus('disconnected'));
    socket.on('state:dashboard', (s) => setState(s));
    return () => {
      socket.disconnect();
      setActiveSocket(null);
    };
  }, [setState, setStatus]);

  // The dashboard language follows the admin's choice.
  const language = state?.display.language ?? 'hy';
  useEffect(() => setLanguage(language), [language]);

  const key = sceneKey(state);
  const fallbackTitle = t('common.appTitle');

  return (
    <Stage>
      <AnimatePresence mode="wait">
        <motion.div
          key={key}
          className="absolute inset-0"
          initial={{ opacity: 0, scale: 1.04, filter: 'blur(10px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, scale: 0.97, filter: 'blur(10px)' }}
          transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {state ? <Scene state={state} /> : <TitleScene title={fallbackTitle} />}
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>{!soundEnabled && <SoundGate onEnable={() => setSoundEnabled(true)} />}</AnimatePresence>
    </Stage>
  );
}
