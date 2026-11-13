import type { JoinResult, Lang, PlayerState } from '@smartest/shared';
import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConnectionDot } from '@/components/game/ConnectionDot';
import { LanguageToggle } from '@/components/game/LanguageToggle';
import { setLanguage, storedLanguage, storeLanguage } from '@/i18n';
import { keepScreenOn, vibrate, wakeLockSupported } from '@/lib/device';
import { connectSocket } from '@/lib/socket';
import { useConnection } from '@/store/connection';
import { setActiveSocket, usePlayerStore } from '@/store/surface';
import { JoinScreen } from './JoinScreen';
import { TimerPill } from '@/components/game/Timer';
import { DecipherScreen } from './screens/DecipherScreen';
import { R1Screen } from './screens/R1Screen';
import { R2Screen } from './screens/R2Screen';
import { R3Screen } from './screens/R3Screen';
import { TiebreakScreen } from './screens/TiebreakScreen';
import { MiniLeaderboard, ResultsScreen, SpectatorScreen, WatchScreen } from './screens/WatchScreens';

const TOKEN_KEY = 'smartest.player.token';

function readToken(): string | undefined {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

function writeToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* private mode */
  }
}

function Centered({ icon, title, hint }: { icon: string; title: string; hint?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <div className="text-7xl">{icon}</div>
      <h2 className="text-3xl font-black" style={{ fontStretch: '80%' }}>
        {title}
      </h2>
      {hint && <p className="max-w-xs text-lg text-white/70">{hint}</p>}
    </div>
  );
}

function LobbyWait({ state }: { state: PlayerState }) {
  const { t } = useTranslation();
  const me = state.me!;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
      <div className="flex size-36 items-center justify-center rounded-full bg-white/10 text-8xl shadow-[0_0_60px] shadow-sky-500/30">
        {me.avatar}
      </div>
      <div className="text-3xl font-black" style={{ fontStretch: '80%' }}>
        {me.name}
      </div>
      <div>
        <div className="text-2xl font-bold text-emerald-400">{t('player.youreIn')}</div>
        <div className="text-lg text-white/70">{t('player.lookAtScreen')}</div>
      </div>
      {!wakeLockSupported() && <p className="mt-6 rounded-2xl bg-white/5 px-4 py-3 text-sm text-white/60">{t('player.keepScreenOn')}</p>}
    </div>
  );
}

function Screen({ state, onJoined }: { state: PlayerState | null; onJoined: (r: JoinResult) => void }) {
  const { t } = useTranslation();
  if (!state) return <Centered icon="⏳" title={t('player.noGame')} hint={t('player.noGameHint')} />;
  if (!state.me) {
    if (state.phase === 'LOBBY') return <JoinScreen onJoined={onJoined} />;
    return <Centered icon="📺" title={t('player.joinClosed')} hint={t('player.joinClosedHint')} />;
  }
  const me = state.me;
  if (state.phase === 'LOBBY') return <LobbyWait state={state} />;
  if (state.phase === 'WINNER' || state.phase === 'ABORTED') return <FinalScreen state={state} />;
  if (state.phase.startsWith('TIEBREAK') && state.tiebreak) return <TiebreakScreen state={state} />;
  if (state.results && state.phase.endsWith('_RESULTS')) return <ResultsScreen state={state} />;
  // Eliminated players watch the live leaderboard.
  if (me.status !== 'active') return <SpectatorScreen state={state} />;
  switch (state.phase) {
    case 'R1_QUESTION':
    case 'R1_REVEAL':
      return state.r1?.question ? <R1Screen state={state} /> : <WatchScreen state={state} />;
    case 'DECIPHER_INTRO':
    case 'DECIPHER':
    case 'DECIPHER_RESULTS':
      return state.decipher ? <DecipherScreen state={state} /> : <WatchScreen state={state} />;
    case 'R2_TOPIC_PICK':
    case 'R2_TURN':
    case 'R2_TURN_END':
      return state.r2 ? <R2Screen state={state} /> : <WatchScreen state={state} />;
    case 'R3_PICK':
    case 'R3_QUESTION':
    case 'R3_RESULT':
    case 'R3_SCOREBOARD':
      return state.r3 ? <R3Screen state={state} /> : <WatchScreen state={state} />;
    default:
      return <WatchScreen state={state} />;
  }
}

function FinalScreen({ state }: { state: PlayerState }) {
  const { t } = useTranslation();
  const place = state.me?.place;
  return (
    <div className="flex flex-1 flex-col gap-5">
      <Centered icon={place === 1 ? '🏆' : '🎉'} title={place ? t('player.yourRank', { place }) : t(`rounds.${state.phase}`)} />
      <MiniLeaderboard state={state} />
    </div>
  );
}

export default function PlayerApp() {
  const { t } = useTranslation();
  const [lang, setLang] = useState<Lang>(() => storedLanguage('player'));
  const state = usePlayerStore((s) => s.state);
  const ready = usePlayerStore((s) => s.ready);
  const setState = usePlayerStore((s) => s.setState);
  const setStatus = useConnection((s) => s.setStatus);
  const tokenRef = useRef<string | undefined>(readToken());

  useEffect(() => {
    setLanguage(lang);
    storeLanguage('player', lang);
  }, [lang]);

  useEffect(() => {
    const socket = connectSocket(() => ({ role: 'player', ...(tokenRef.current ? { token: tokenRef.current } : {}) }));
    setActiveSocket(socket);
    socket.on('connect', () => setStatus('connected'));
    socket.on('disconnect', () => setStatus('disconnected'));
    socket.io.on('reconnect_attempt', () => setStatus('connecting'));
    socket.on('state:player', (s) => setState(s));
    socket.on('session:invalid', () => {
      tokenRef.current = undefined;
      writeToken(null);
    });
    return () => {
      socket.disconnect();
      setActiveSocket(null);
    };
  }, [setState, setStatus]);

  useEffect(() => keepScreenOn(), []);

  const onJoined = useCallback((r: JoinResult) => {
    tokenRef.current = r.token;
    writeToken(r.token);
    vibrate(60);
  }, []);

  const title = state ? state.title[lang] : t('common.appTitle');

  return (
    <MotionConfig reducedMotion="user">
    <div className="reduce-motion-scope mx-auto flex min-h-dvh max-w-md flex-col bg-[radial-gradient(ellipse_at_top,#1b1f5e_0%,#0b0d2a_45%,#05060f_100%)] px-5 pt-4 pb-6 text-white">
      <header className="mb-6 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <ConnectionDot />
          <span className="truncate text-lg font-black uppercase" style={{ fontStretch: '75%' }}>
            {title}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {state?.timer && state.me && !state.timer.expired && <TimerPill timer={state.timer} className="text-sm" />}
          <LanguageToggle value={lang} onChange={setLang} />
        </div>
      </header>
      <main className="flex flex-1 flex-col">
        {ready ? <Screen state={state} onJoined={onJoined} /> : <Centered icon="⏳" title={t('common.loading')} />}
      </main>
    </div>
    </MotionConfig>
  );
}
