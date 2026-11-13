import type { AdminState } from '@smartest/shared';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useAdminAction } from '../useAction';

/** The contextual "Next ▶" button: large, always in the same place. */
export function PrimaryButton({ admin }: { admin: AdminState }) {
  const { t } = useTranslation();
  const { run, busy } = useAdminAction();
  const primary = admin.primary;
  if (!primary) return null;
  return (
    <div className="sticky bottom-0 z-20 -mx-4 border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
      <Button
        size="lg"
        className="h-16 w-full text-xl font-bold md:ml-auto md:flex md:w-auto md:min-w-96"
        disabled={!primary.enabled || busy}
        onClick={() => void run({ type: 'next', phase: admin.game.phase })}
      >
        {t(primary.key)}
        <ChevronRight className="size-6" />
      </Button>
    </div>
  );
}
