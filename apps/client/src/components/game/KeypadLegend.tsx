import { type Lang, getKeypad } from '@smartest/shared';
import { cn } from '@/lib/utils';

/** Digit → letters legend, read from the single keypad config. */
export function KeypadLegend({ lang, className, keyClassName }: { lang: Lang; className?: string; keyClassName?: string }) {
  return (
    <div className={cn('grid grid-cols-4 gap-2', className)}>
      {getKeypad(lang).map((k) => (
        <div key={k.digit} className={cn('rounded-lg border bg-secondary/50 px-2 py-1.5 text-center', keyClassName)}>
          <div className="text-lg font-black">{k.digit}</div>
          <div className="text-xs tracking-wide text-muted-foreground">{k.letters.join(' ')}</div>
        </div>
      ))}
    </div>
  );
}
