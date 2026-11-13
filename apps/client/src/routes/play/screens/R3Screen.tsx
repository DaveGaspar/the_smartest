import type { PlayerState } from '@smartest/shared';
import { Mic } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tMessage } from '@/i18n';
import { vibrate } from '@/lib/device';
import { PLAYER_HEX, playerById } from '@/lib/game';
import { cn } from '@/lib/utils';
import { sendIntent } from '@/store/surface';
import { Centered } from './common';

/** Mini grid on the phone: tap an open cell on your turn. */
export function R3Screen({ state }: { state: PlayerState }) {
  const { t } = useTranslation();
  const r3 = state.r3!;
  const me = state.me!;
  const [error, setError] = useState<string | null>(null);
  const myColor = me.color ? PLAYER_HEX[me.color] : '#fff';
  const active = playerById(state, r3.activePlayer);

  useEffect(() => {
    if (me.r3.canPick) vibrate([80, 40, 80]);
  }, [me.r3.canPick]);

  const colorOf = (owner: string | null) => {
    const f = r3.finalists.find((x) => x.id === owner);
    return f ? PLAYER_HEX[f.color] : null;
  };

  const header = (
    <div className="flex items-center justify-center gap-3">
      <span className="size-5 rounded-full" style={{ background: myColor, boxShadow: `0 0 12px ${myColor}` }} />
      <span className="text-sm font-semibold text-white/70">{t('player.r3.yourColor')}</span>
      <span className="tabular rounded-full bg-white/10 px-3 py-1 text-sm font-black">{t('player.r3.points', { count: me.scores.r3 })}</span>
    </div>
  );

  if (state.phase === 'R3_QUESTION') {
    return me.r3.myTurn ? (
      <Centered title={t('player.r3.youreOn')}>
        <motion.div className="flex size-36 items-center justify-center rounded-full" style={{ background: `${myColor}33` }} animate={{ scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 1.4 }}>
          <Mic className="size-16" style={{ color: myColor }} />
        </motion.div>
        {header}
      </Centered>
    ) : (
      <Centered icon={active?.avatar ?? '🎤'} title={t('player.r3.answering', { name: active?.name ?? '' })} hint={t('player.watching')}>
        {header}
      </Centered>
    );
  }

  const canPick = me.r3.canPick;
  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="text-center text-2xl font-black">
        {canPick ? t('player.r3.pickCell') : active ? t('player.r3.picking', { name: active.name }) : t(`rounds.${state.phase}`)}
      </div>
      {header}
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${r3.size}, minmax(0, 1fr))` }}>
        {r3.cells.map((c, i) => {
          const color = colorOf(c.owner);
          return (
            <motion.button
              key={i}
              type="button"
              disabled={!canPick || !c.open}
              whileTap={{ scale: 0.9 }}
              onClick={async () => {
                vibrate(40);
                const res = await sendIntent({ type: 'pickCell', cell: i });
                if (!res.ok) setError(tMessage(res.error));
              }}
              className={cn(
                'flex aspect-square items-center justify-center rounded-lg text-lg font-black',
                !c.owner && !c.open && 'opacity-20',
                canPick && c.open && 'ring-2 ring-white/40',
              )}
              style={{ background: color ?? 'rgba(90,110,255,0.35)', color: color ? '#0a0b2a' : '#e6ebff' }}
            >
              {!c.owner && c.open ? c.points : ''}
            </motion.button>
          );
        })}
      </div>
      {error && <p className="text-center text-sm text-red-400">{error}</p>}
    </div>
  );
}
