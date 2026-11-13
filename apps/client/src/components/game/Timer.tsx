import type { TimerState } from '@smartest/shared';
import { Hourglass } from 'lucide-react';
import { useCountdown } from '@/lib/hooks';
import { cn } from '@/lib/utils';

export function secondsLeft(ms: number): number {
  return Math.ceil(ms / 1000);
}

/** Big circular countdown for the dashboard. */
export function TimerRing({ timer, size = 220 }: { timer: TimerState | null; size?: number }) {
  const ms = useCountdown(timer);
  if (!timer) return null;
  const frac = timer.durationMs > 0 ? Math.min(1, ms / timer.durationMs) : 0;
  const r = size / 2 - 14;
  const c = 2 * Math.PI * r;
  const sec = secondsLeft(ms);
  const urgent = timer.running && sec <= 5;
  const color = urgent ? '#ff4d6d' : sec <= 10 ? '#ffc93c' : '#3be8ff';
  return (
    <div className="relative flex-none" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.12)" strokeWidth={14} fill="rgba(5,8,30,0.55)" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={14}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: 'stroke-dashoffset 0.12s linear, stroke 0.3s', filter: `drop-shadow(0 0 12px ${color})` }}
        />
      </svg>
      <div
        className={cn('tabular absolute inset-0 flex items-center justify-center font-black', urgent && 'animate-pulse')}
        style={{ fontSize: size * 0.4, color, fontStretch: '80%', textShadow: `0 0 24px ${color}` }}
      >
        {timer.waitingForAudio ? <Hourglass size={size * 0.32} /> : sec}
      </div>
    </div>
  );
}

/** Compact countdown for phones and the admin. */
export function TimerPill({ timer, className }: { timer: TimerState | null; className?: string }) {
  const ms = useCountdown(timer);
  if (!timer) return null;
  const sec = secondsLeft(ms);
  const frac = timer.durationMs > 0 ? Math.min(1, ms / timer.durationMs) : 0;
  return (
    <div className={cn('relative overflow-hidden rounded-full bg-white/10 px-4 py-1.5', className)}>
      <div
        className={cn('absolute inset-y-0 left-0', sec <= 5 && timer.running ? 'bg-red-500/40' : 'bg-sky-400/30')}
        style={{ width: `${frac * 100}%`, transition: 'width 0.12s linear' }}
      />
      <span className="tabular relative flex items-center gap-1.5 font-black">
        {timer.waitingForAudio && <Hourglass className="size-4" />}
        {sec}
      </span>
    </div>
  );
}
