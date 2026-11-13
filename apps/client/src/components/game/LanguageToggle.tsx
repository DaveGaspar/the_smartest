import type { Lang } from '@smartest/shared';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

export function LanguageToggle({ value, onChange, className }: { value: Lang; onChange: (l: Lang) => void; className?: string }) {
  const { t } = useTranslation();
  return (
    <div role="group" aria-label={t('common.language')} className={cn('inline-flex rounded-full bg-white/10 p-1', className)}>
      {(['hy', 'en'] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => onChange(l)}
          aria-pressed={value === l}
          className={cn(
            'min-h-9 rounded-full px-3 text-sm font-semibold transition-colors',
            value === l ? 'bg-white text-black' : 'text-white/70 hover:text-white',
          )}
        >
          {l === 'hy' ? t('common.langHy') : t('common.langEn')}
        </button>
      ))}
    </div>
  );
}
