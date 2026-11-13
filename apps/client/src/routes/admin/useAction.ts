import type { AdminAction } from '@smartest/shared';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { tMessage } from '@/i18n';
import { sendAdmin } from '@/store/surface';

/** Send an admin action; errors become toasts. */
export function useAdminAction() {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (action: AdminAction): Promise<boolean> => {
    setBusy(true);
    try {
      const res = await sendAdmin(action);
      if (!res.ok) toast.error(tMessage(res.error));
      return res.ok;
    } finally {
      setBusy(false);
    }
  }, []);
  return { run, busy };
}
