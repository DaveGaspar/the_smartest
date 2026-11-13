import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { useConnection } from '@/store/connection';

export function ConnectionDot({ className }: { className?: string }) {
  const { t } = useTranslation();
  const status = useConnection((s) => s.status);
  const label =
    status === 'connected' ? t('common.connected') : status === 'connecting' ? t('common.reconnecting') : t('common.disconnected');
  return (
    <span className={cn('inline-flex items-center gap-2 text-xs text-white/60', className)} title={label}>
      <span
        className={cn(
          'size-2.5 rounded-full',
          status === 'connected' && 'bg-emerald-400 shadow-[0_0_8px] shadow-emerald-400',
          status === 'connecting' && 'animate-pulse bg-amber-400',
          status === 'disconnected' && 'animate-pulse bg-red-500',
        )}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}
