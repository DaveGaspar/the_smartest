import { type ReactNode, useEffect, useState } from 'react';

const W = 1920;
const H = 1080;

function fitScale(): number {
  return Math.min(window.innerWidth / W, window.innerHeight / H);
}

/** A fixed 1920×1080 stage scaled to fit any screen, letterboxed. */
export function Stage({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState(fitScale);
  useEffect(() => {
    const onResize = () => setScale(fitScale());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <div className="dash-viewport">
      <div className="dash-stage" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
        <div className="dash-beams" aria-hidden>
          <div className="dash-beam b1" />
          <div className="dash-beam b2" />
          <div className="dash-beam b3" />
          <div className="dash-beam b4" />
        </div>
        <div className="dash-floor" aria-hidden />
        <div className="dash-vignette" aria-hidden />
        <div className="dash-grain" aria-hidden />
        {children}
      </div>
    </div>
  );
}
