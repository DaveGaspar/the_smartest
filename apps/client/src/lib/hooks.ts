import type { Lang, TimerState } from '@smartest/shared';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { serverNow } from './clock';

/** Remaining ms of a server timer, updated ~10× per second while running. */
export function useCountdown(timer: TimerState | null | undefined): number {
  const compute = () => {
    if (!timer) return 0;
    if (!timer.running || timer.deadline === null) return timer.remainingMs;
    return Math.max(0, timer.deadline - serverNow());
  };
  const [ms, setMs] = useState(compute);
  useEffect(() => {
    setMs(compute());
    if (!timer?.running) return;
    const id = setInterval(() => setMs(compute()), 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timer?.id, timer?.running, timer?.deadline, timer?.remainingMs]);
  return ms;
}

/** The current UI language as a `Lang`. */
export function useLang(): Lang {
  const { i18n } = useTranslation();
  return i18n.language === 'en' ? 'en' : 'hy';
}

/** Pick the `_hy` / `_en` field of bilingual content. */
export function loc<T extends string>(
  obj: { [K in `${T}_hy` | `${T}_en`]?: string | null } | null | undefined,
  field: T,
  lang: Lang,
): string {
  if (!obj) return '';
  const o = obj as Record<string, string | null | undefined>;
  return o[`${field}_${lang}`] || o[`${field}_${lang === 'hy' ? 'en' : 'hy'}`] || '';
}

export function locArray(
  obj: { options_hy: string[] | null; options_en: string[] | null } | null | undefined,
  lang: Lang,
): string[] {
  if (!obj) return [];
  return (lang === 'hy' ? obj.options_hy : obj.options_en) ?? [];
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const fn = () => setReduced(mq.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);
  return reduced;
}

/** Player join URL: PUBLIC_URL when set, else the advertised LAN host with this page's port. */
export function joinUrlFor(host: string, publicUrl: string | null): string {
  if (publicUrl) return `${publicUrl}/play`;
  const port = window.location.port ? `:${window.location.port}` : '';
  return `${window.location.protocol}//${host}${port}/play`;
}
