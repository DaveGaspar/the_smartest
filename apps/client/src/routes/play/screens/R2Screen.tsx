import type { PlayerState } from '@smartest/shared';
import { Mic } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tMessage } from '@/i18n';
import { vibrate } from '@/lib/device';
import { playerById } from '@/lib/game';
import { loc, useLang } from '@/lib/hooks';
import { sendIntent } from '@/store/surface';
import { Centered } from './common';

export function R2Screen({ state }: { state: PlayerState }) {
  const { t } = useTranslation();
  const lang = useLang();
  const r2 = state.r2!;
  const me = state.me!;
  const active = playerById(state, r2.activePlayer);
  const [error, setError] = useState<string | null>(null);
  const turn = r2.turn;
  const mine = me.r2.myTurn;
  const myScore = r2.turnScores[me.id]?.reduce((a, b) => a + b, 0) ?? 0;

  useEffect(() => {
    if (mine && turn?.stage === 'running') vibrate([100, 50, 100]);
  }, [mine, turn?.stage]);

  if (state.phase === 'R2_TOPIC_PICK') {
    if (!me.r2.canPick) return <Centered icon={active?.avatar ?? '🎯'} title={t('player.r2.choosing', { name: active?.name ?? '' })} hint={t('player.watching')} />;
    return (
      <div className="flex flex-1 flex-col gap-4">
        <div className="text-center text-2xl font-black">{t('player.r2.pickTopic')}</div>
        <div className="grid gap-3">
          {me.r2.availableTopics.map((id) => {
            const topic = state.topics[id];
            return (
              <motion.button
                key={id}
                type="button"
                whileTap={{ scale: 0.96 }}
                className="flex min-h-[72px] items-center gap-4 rounded-2xl bg-gradient-to-r from-violet-600/80 to-sky-600/70 px-5 text-left text-xl font-extrabold shadow-lg"
                onClick={async () => {
                  vibrate(40);
                  const res = await sendIntent({ type: 'pickTopic', topicId: id });
                  if (!res.ok) setError(tMessage(res.error));
                }}
              >
                <span className="text-4xl">{topic?.emoji}</span>
                {loc(topic, 'name', lang)}
              </motion.button>
            );
          })}
        </div>
        {error && <p className="text-center text-sm text-red-400">{error}</p>}
      </div>
    );
  }

  if (mine && turn) {
    const topic = state.topics[turn.topicId];
    if (state.phase === 'R2_TURN_END') {
      return <Centered icon="🏁" title={t('player.r2.turnOver')} hint={t('player.r2.yourScore', { count: turn.score })} />;
    }
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <div className="text-lg text-white/70">
          {topic?.emoji} {loc(topic, 'name', lang)}
        </div>
        {turn.stage === 'ready' ? (
          <div className="text-3xl font-black text-amber-300">{t('player.r2.waitStart')}</div>
        ) : (
          <>
            <motion.div
              className="flex size-40 items-center justify-center rounded-full bg-emerald-500/20"
              animate={{ scale: [1, 1.08, 1] }}
              transition={{ repeat: Infinity, duration: 1.4 }}
            >
              <Mic className="size-20 text-emerald-300" />
            </motion.div>
            <div className="text-4xl font-black">{t('player.r2.youreOn')}</div>
            <div className="text-xl text-white/80">{t('player.r2.answerAloud')}</div>
          </>
        )}
        <div className="tabular text-6xl font-black text-emerald-300">{turn.score}</div>
      </div>
    );
  }

  return (
    <Centered icon={active?.avatar ?? '🎤'} title={active ? t('player.r2.playing', { name: active.name }) : t(`rounds.${state.phase}`)} hint={t('player.watching')}>
      <div className="mt-4 rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold">{t('player.r2.yourScore', { count: myScore })}</div>
    </Centered>
  );
}
