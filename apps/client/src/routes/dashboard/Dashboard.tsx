import type { PublicState } from '@smartest/shared';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { setLanguage } from '@/i18n';
import { connectSocket } from '@/lib/socket';
import { useLang } from '@/lib/hooks';
import { useConnection } from '@/store/connection';
import { setActiveSocket, useDashboardStore } from '@/store/surface';
import { LeaderboardOverlay, QrOverlay } from './Overlays';
import { SoundGate } from './SoundGate';
import { Stage } from './Stage';
import { IntroScene } from './scenes/IntroScene';
import { LobbyScene } from './scenes/LobbyScene';
import { R1Scene } from './scenes/R1Scene';
import { R2Scene } from './scenes/R2Scene';
import { R3Scene } from './scenes/R3Scene';
import { DecipherScene } from './scenes/DecipherScene';
import { ResultsScene } from './scenes/ResultsScene';
import { TiebreakScene } from './scenes/TiebreakScene';
import { TitleScene } from './scenes/TitleScene';
import { WinnerScene } from './scenes/WinnerScene';
import { AudioDirector } from './AudioDirector';
import { sfx } from '@/lib/sfx';
import './dashboard.css';

/** Which scene to show; the key drives the animated transition between scenes. */
function sceneKey(state: PublicState | null): string {
  if (!state) return 'title';
  if (state.display.holding) return 'holding';
  switch (state.phase) {
    case 'R1_QUESTION':
    case 'R1_REVEAL':
      return `r1-${state.r1?.index}`;
    case 'TIEBREAK_QUESTION':
    case 'TIEBREAK_REVEAL':
      return `tb-${state.tiebreak?.question?.id}`;
    case 'R1_RESULTS':
    case 'R2_RESULTS':
    case 'R3_RESULTS':
      return `results-${state.results?.round}`;
    case 'DECIPHER':
    case 'DECIPHER_RESULTS':
      return 'decipher';
    case 'R2_TURN':
    case 'R2_TURN_END':
      return `r2-turn-${state.r2?.turn?.playerId}-${state.r2?.circle}`;
    case 'R3_PICK':
    case 'R3_QUESTION':
    case 'R3_RESULT':
      return 'r3-board';
    default:
      return state.phase;
  }
}

function Scene({ state }: { state: PublicState }) {
  const lang = useLang();
  const other = lang === 'hy' ? 'en' : 'hy';
  if (state.display.holding) return <TitleScene title={state.title[lang]} subtitle={state.title[other]} />;
  switch (state.phase) {
    case 'LOBBY':
      return <LobbyScene state={state} />;
    case 'R1_INTRO':
    case 'DECIPHER_INTRO':
    case 'R2_INTRO':
    case 'R3_INTRO':
      return <IntroScene state={state} />;
    case 'R1_QUESTION':
    case 'R1_REVEAL':
      return <R1Scene state={state} />;
    case 'R1_RESULTS':
    case 'R2_RESULTS':
    case 'R3_RESULTS':
      return <ResultsScene state={state} />;
    case 'DECIPHER':
    case 'DECIPHER_RESULTS':
      return <DecipherScene state={state} />;
    case 'R2_TOPIC_PICK':
    case 'R2_TURN':
    case 'R2_TURN_END':
      return <R2Scene state={state} />;
    case 'R3_PICK':
    case 'R3_QUESTION':
    case 'R3_RESULT':
    case 'R3_SCOREBOARD':
      return <R3Scene state={state} />;
    case 'WINNER':
      return <WinnerScene state={state} />;
    case 'TIEBREAK_INTRO':
    case 'TIEBREAK_QUESTION':
    case 'TIEBREAK_REVEAL':
      return <TiebreakScene state={state} />;
    default:
      return <TitleScene title={state.title[lang]} subtitle={state.title[other]} />;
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

  return (
    <Stage>
      <AnimatePresence mode="wait">
        <motion.div
          key={sceneKey(state)}
          className="absolute inset-0"
          initial={{ opacity: 0, scale: 1.04, filter: 'blur(10px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, scale: 0.97, filter: 'blur(10px)' }}
          transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {state ? <Scene state={state} /> : <TitleScene title={t('common.appTitle')} />}
        </motion.div>
      </AnimatePresence>
      {state && <QrOverlay state={state} />}
      {state && <LeaderboardOverlay state={state} />}
      <AudioDirector state={state} enabled={soundEnabled} />
      <AnimatePresence>{!soundEnabled && <SoundGate
            onEnable={() => {
              void sfx.unlock();
              setSoundEnabled(true);
            }}
          />}</AnimatePresence>
    </Stage>
  );
}
