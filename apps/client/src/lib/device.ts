/** Vibrate where supported (Android Chrome; iOS ignores it). */
export function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported */
  }
}

/** Screen Wake Lock only works in a secure context (not over plain-http LAN). */
export function wakeLockSupported(): boolean {
  return window.isSecureContext && 'wakeLock' in navigator;
}

type Sentinel = { release: () => Promise<void> };

/** Keep the screen on while the page is visible. Returns a cleanup function. */
export function keepScreenOn(): () => void {
  if (!wakeLockSupported()) return () => {};
  let sentinel: Sentinel | null = null;
  let disposed = false;
  const request = async () => {
    try {
      const wl = (navigator as unknown as { wakeLock: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock;
      sentinel = await wl.request('screen');
      if (disposed) void sentinel.release();
    } catch {
      /* denied */
    }
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') void request();
  };
  void request();
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    disposed = true;
    document.removeEventListener('visibilitychange', onVisible);
    void sentinel?.release();
  };
}
