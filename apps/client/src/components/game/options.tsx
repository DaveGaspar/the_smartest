import { Circle, Diamond, Square, Triangle } from 'lucide-react';
import type { ComponentType } from 'react';

/** Answer options are colour-coded AND carry a letter and a shape, so colour-blind viewers can follow. */
export interface OptionStyle {
  letter: string;
  color: string;
  glow: string;
  Shape: ComponentType<{ className?: string; size?: number; strokeWidth?: number; fill?: string }>;
}

export const OPTION_STYLES: readonly OptionStyle[] = [
  { letter: 'A', color: '#E8455D', glow: 'rgba(232,69,93,0.55)', Shape: Triangle },
  { letter: 'B', color: '#2F8BEA', glow: 'rgba(47,139,234,0.55)', Shape: Diamond },
  { letter: 'C', color: '#E8A21C', glow: 'rgba(232,162,28,0.55)', Shape: Circle },
  { letter: 'D', color: '#1FAE6A', glow: 'rgba(31,174,106,0.55)', Shape: Square },
];

export function OptionBadge({ index, size = 40, className }: { index: number; size?: number; className?: string }) {
  const s = OPTION_STYLES[index]!;
  return (
    <span
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        background: 'rgba(0,0,0,0.28)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        flex: 'none',
        fontWeight: 900,
        fontSize: size * 0.5,
        color: '#fff',
      }}
    >
      <s.Shape size={size * 0.9} strokeWidth={1.5} className="absolute opacity-35" fill="currentColor" />
      <span className="relative">{s.letter}</span>
    </span>
  );
}
