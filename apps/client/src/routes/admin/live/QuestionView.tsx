import type { AdminState, GameQuestion } from '@smartest/shared';
import { Pause, Play, RotateCcw, StickyNote } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { OptionBadge, OPTION_STYLES } from '@/components/game/options';
import { Button } from '@/components/ui/button';
import { mediaUrl } from '@/lib/api';
import { loc, locArray, useLang } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useAdminAction } from '../useAction';

/** Question as the host sees it: correct answer highlighted, host note, media. */
export function QuestionView({
  question,
  counts,
  onOptionClick,
  large = true,
}: {
  question: GameQuestion;
  counts?: number[];
  onOptionClick?: (i: number) => void;
  large?: boolean;
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const options = locArray(question, lang);
  const note = loc(question, 'hostNote', lang);
  const img = mediaUrl(question.imagePath);
  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        <p className={cn('min-w-0 flex-1 font-bold', large ? 'text-2xl leading-snug' : 'text-lg')} lang={lang}>
          {loc(question, 'text', lang)}
        </p>
        {img && <img src={img} alt="" className="max-h-32 rounded-lg object-contain" />}
      </div>
      {question.kind === 'mc' ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((o, i) => {
            const correct = question.correctIndex === i;
            const Comp = onOptionClick ? 'button' : 'div';
            return (
              <Comp
                key={i}
                type={onOptionClick ? 'button' : undefined}
                onClick={onOptionClick ? () => onOptionClick(i) : undefined}
                className={cn(
                  'flex min-h-14 items-center gap-3 rounded-xl border-2 px-3 py-2 text-left text-lg font-semibold',
                  correct ? 'border-success bg-success/20' : 'border-transparent bg-secondary',
                  onOptionClick && !correct && 'hover:border-primary',
                )}
                style={{ boxShadow: `inset 6px 0 0 ${OPTION_STYLES[i]!.color}` }}
              >
                <OptionBadge index={i} size={34} />
                <span className="min-w-0 flex-1">{o}</span>
                {counts && <span className="tabular text-xl font-black">{counts[i] ?? 0}</span>}
              </Comp>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border-2 border-success bg-success/15 px-4 py-3">
          <div className="text-xs font-semibold tracking-wide text-success uppercase">{t('admin.live.correctAnswer')}</div>
          <div className="text-3xl font-black" lang={lang}>
            {loc(question, 'answer', lang)}
          </div>
        </div>
      )}
      {note && (
        <div className="flex gap-2 rounded-xl bg-warning/10 px-3 py-2 text-base text-warning">
          <StickyNote className="mt-1 size-4 flex-none" />
          <span>{note}</span>
        </div>
      )}
    </div>
  );
}

/** Play / pause / restart for the question audio on the dashboard. */
export function AudioControls({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const { run } = useAdminAction();
  const a = admin.game.audio;
  if (!a.questionId) return null;
  return (
    <div className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2">
      <span className="text-sm font-semibold">{t('admin.live.audio')}</span>
      {a.playing ? (
        <Button size="icon" variant="ghost" className="size-11" aria-label={t('admin.live.pause')} onClick={() => void run({ type: 'audio', op: 'pause' })}>
          <Pause />
        </Button>
      ) : (
        <Button size="icon" variant="ghost" className="size-11" aria-label={t('admin.live.play')} onClick={() => void run({ type: 'audio', op: 'play' })}>
          <Play />
        </Button>
      )}
      <Button size="icon" variant="ghost" className="size-11" aria-label={t('admin.live.restart')} onClick={() => void run({ type: 'audio', op: 'restart' })}>
        <RotateCcw />
      </Button>
    </div>
  );
}
