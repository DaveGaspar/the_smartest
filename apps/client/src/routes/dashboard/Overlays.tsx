import type { PublicState } from '@smartest/shared';
import { AnimatePresence, motion } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslation } from 'react-i18next';
import { joinUrlFor } from '@/lib/hooks';
import { roundOfPhase } from '@/lib/game';
import { Leaderboard } from './scenes/ResultsScene';

/** "Show QR on dashboard": a join card in the corner, over any scene. */
export function QrOverlay({ state }: { state: PublicState }) {
  const { t } = useTranslation();
  const show = state.display.showQr && state.phase !== 'LOBBY';
  const url = joinUrlFor(state.joinHost, state.publicUrl);
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="glass absolute right-[50px] bottom-[50px] z-30 flex flex-col items-center gap-4 p-7"
          initial={{ opacity: 0, scale: 0.6, y: 60 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.6, y: 60 }}
          transition={{ type: 'spring', stiffness: 200, damping: 18 }}
        >
          <div className="eyebrow text-[20px]">{t('dashboard.scanToJoin')}</div>
          <div className="rounded-2xl bg-white p-4">
            <QRCodeSVG value={url} size={260} fgColor="#060722" />
          </div>
          {!state.publicUrl && <div className="tabular text-[26px] font-bold">{url.replace(/^https?:\/\//, '')}</div>}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** "Show leaderboard": the current round's scores over any scene. */
export function LeaderboardOverlay({ state }: { state: PublicState }) {
  const { t } = useTranslation();
  const round = roundOfPhase(state);
  const players = state.players.filter((p) => p.status === 'active' || p.eliminatedAfter === round);
  return (
    <AnimatePresence>
      {state.display.leaderboard && (
        <motion.div
          className="absolute inset-0 z-20 flex flex-col bg-[#03040f]/85 px-[180px] py-[70px] backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <h2 className="display-title gradient-title mb-10 text-[96px]">{t('dashboard.leaderboard')}</h2>
          <Leaderboard players={players} round={round} columns={players.length > 6 ? 2 : 1} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
