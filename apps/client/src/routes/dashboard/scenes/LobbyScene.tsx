import type { PublicState } from '@smartest/shared';
import { AnimatePresence, motion } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslation } from 'react-i18next';
import { joinUrlFor, useLang } from '@/lib/hooks';

export function JoinPanel({ state, size = 380 }: { state: PublicState; size?: number }) {
  const { t } = useTranslation();
  const lang = useLang();
  const url = joinUrlFor(state.joinHost, state.publicUrl);
  const wifi = state.wifiHint[lang] || state.wifiHint[lang === 'hy' ? 'en' : 'hy'];
  return (
    <div className="glass flex flex-col items-center gap-7 px-14 py-12">
      <div className="eyebrow text-[26px]">{t('dashboard.scanQr')}</div>
      <motion.div
        className="rounded-[28px] bg-white p-6"
        style={{ boxShadow: '0 0 0 6px rgba(59,232,255,0.55), 0 0 70px rgba(59,232,255,0.45)' }}
        initial={{ scale: 0.6, opacity: 0, rotate: -6 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 160, damping: 14, delay: 0.15 }}
      >
        <QRCodeSVG value={url} size={size} level="M" bgColor="#ffffff" fgColor="#060722" />
      </motion.div>
      {/* A tunnel address is long and random: show the QR code only. */}
      {!state.publicUrl && (
        <div className="text-center">
          <div className="text-[26px] text-white/60">{t('dashboard.orOpen')}</div>
          <div className="tabular text-[40px] font-bold tracking-wide text-white">{url.replace(/^https?:\/\//, '')}</div>
        </div>
      )}
      {wifi && <div className="rounded-full bg-white/10 px-7 py-2 text-[30px] font-semibold">{t('dashboard.wifi', { name: wifi })}</div>}
    </div>
  );
}

export function PlayerTile({ name, avatar, dim = false }: { name: string; avatar: string; dim?: boolean }) {
  return (
    <motion.div
      layout
      initial={{ scale: 0.3, opacity: 0, y: 40 }}
      animate={{ scale: 1, opacity: dim ? 0.35 : 1, y: 0 }}
      exit={{ scale: 0.5, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 18 }}
      className="glass flex h-[150px] items-center gap-5 rounded-[28px] px-7"
    >
      <div className="flex h-[96px] w-[96px] flex-none items-center justify-center rounded-full bg-white/10 text-[64px]">{avatar}</div>
      <div className="min-w-0 truncate text-[44px] font-extrabold" style={{ fontStretch: '85%' }}>
        {name}
      </div>
    </motion.div>
  );
}

export function LobbyScene({ state }: { state: PublicState }) {
  const { t } = useTranslation();
  const lang = useLang();
  const players = state.players;
  return (
    <div className="absolute inset-0 flex flex-col px-[90px] pt-[70px] pb-[80px]">
      <div className="mb-12 flex items-end justify-between">
        <div>
          <div className="eyebrow mb-3 text-[28px]">{t('dashboard.joinTitle')}</div>
          <h1 className="display-title gradient-title text-[120px]">{state.title[lang]}</h1>
        </div>
        <div className="tabular pb-4 text-[44px] font-bold text-white/80">
          {t('dashboard.joined', { count: players.length })}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 gap-14">
        <JoinPanel state={state} />
        <div className="min-w-0 flex-1">
          {players.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-8 text-white/70">
              <div className="flex gap-4">
                <span className="pulse-dot" />
                <span className="pulse-dot" />
                <span className="pulse-dot" />
              </div>
              <div className="text-[52px] font-bold">{t('dashboard.waitingForPlayers')}</div>
            </div>
          ) : (
            <div className="grid grid-cols-2 content-start gap-6 xl:grid-cols-3" style={{ gridTemplateColumns: players.length > 8 ? 'repeat(3, minmax(0, 1fr))' : 'repeat(2, minmax(0, 1fr))' }}>
              <AnimatePresence>
                {players.map((p) => (
                  <PlayerTile key={p.id} name={p.name} avatar={p.avatar} />
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
