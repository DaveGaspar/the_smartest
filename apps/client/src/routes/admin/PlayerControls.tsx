import type { Player } from '@smartest/shared';
import { Pencil, UserX } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useAdminAction } from './useAction';

export function RenameButton({ player }: { player: Player }) {
  const { t } = useTranslation();
  const { run, busy } = useAdminAction();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(player.name);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setName(player.name);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11" aria-label={t('admin.rename')} title={t('admin.rename')}>
          <Pencil />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('admin.rename')}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run({ type: 'rename', playerId: player.id, name })) setOpen(false);
          }}
          className="space-y-4"
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-label={t('admin.newName')} className="h-11" autoFocus />
          <DialogFooter>
            <Button type="submit" disabled={busy || !name.trim()}>
              {t('common.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function KickButton({ player }: { player: Player }) {
  const { t } = useTranslation();
  const { run } = useAdminAction();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11 text-destructive" aria-label={t('admin.kick')} title={t('admin.kick')}>
          <UserX />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('admin.kickConfirm', { name: player.name })}</AlertDialogTitle>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction onClick={() => void run({ type: 'kick', playerId: player.id })}>{t('admin.kick')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
