import { ImageIcon, Music, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { mediaUrl } from '@/lib/api';
import { attempt, uploadFile } from './data';

export function ImageField({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    const res = await attempt(() => uploadFile(file, 'image'));
    setBusy(false);
    if (res) onChange(res.file);
  };
  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-2">
        <ImageIcon className="size-4" />
        {t('admin.question.image')}
      </Label>
      {value && <img src={mediaUrl(value) ?? undefined} alt="" className="max-h-48 rounded-lg border object-contain" />}
      <div className="flex gap-2">
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => void pick(e.target.files?.[0])} />
        <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => input.current?.click()}>
          <Upload />
          {busy ? t('admin.question.uploading') : t('common.upload')}
        </Button>
        {value && (
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => onChange(null)}>
            <Trash2 />
            {t('common.remove')}
          </Button>
        )}
      </div>
    </div>
  );
}

interface AudioValue {
  audioPath: string | null;
  audioStartSec: number | null;
  audioEndSec: number | null;
  timerStartsAfterAudio: boolean;
}

export function AudioField({ value, onChange }: { value: AudioValue; onChange: (patch: Partial<AudioValue>) => void }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    const res = await attempt(() => uploadFile(file, 'audio'));
    setBusy(false);
    if (res) onChange({ audioPath: res.file, audioStartSec: null, audioEndSec: null });
  };

  // Preview honours the trim: start at audioStartSec, stop at audioEndSec.
  const onPlay = () => {
    const el = audio.current;
    if (el && value.audioStartSec !== null && el.currentTime < value.audioStartSec) el.currentTime = value.audioStartSec;
  };
  const onTime = () => {
    const el = audio.current;
    if (el && value.audioEndSec !== null && el.currentTime >= value.audioEndSec) el.pause();
  };
  const current = () => Math.round((audio.current?.currentTime ?? 0) * 10) / 10;
  const num = (s: string) => (s.trim() === '' ? null : Number(s));

  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-2">
        <Music className="size-4" />
        {t('admin.question.audio')}
      </Label>
      {value.audioPath && (
        <audio ref={audio} src={mediaUrl(value.audioPath) ?? undefined} controls className="w-full" onPlay={onPlay} onTimeUpdate={onTime} />
      )}
      <div className="flex flex-wrap gap-2">
        <input ref={input} type="file" accept="audio/*" hidden onChange={(e) => void pick(e.target.files?.[0])} />
        <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => input.current?.click()}>
          <Upload />
          {busy ? t('admin.question.uploading') : t('common.upload')}
        </Button>
        {value.audioPath && (
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => onChange({ audioPath: null, audioStartSec: null, audioEndSec: null, timerStartsAfterAudio: false })}>
            <Trash2 />
            {t('common.remove')}
          </Button>
        )}
      </div>
      {value.audioPath && (
        <div className="grid grid-cols-2 gap-3">
          {(['audioStartSec', 'audioEndSec'] as const).map((field) => (
            <div key={field} className="space-y-1">
              <Label className="text-xs text-muted-foreground">
                {field === 'audioStartSec' ? t('admin.question.audioStart') : t('admin.question.audioEnd')}
              </Label>
              <div className="flex gap-1">
                <Input
                  type="number"
                  min={0}
                  step={0.1}
                  value={value[field] ?? ''}
                  onChange={(e) => onChange({ [field]: num(e.target.value) })}
                  className="h-11"
                />
                <Button type="button" variant="secondary" className="h-11 px-2 text-xs" onClick={() => onChange({ [field]: current() })}>
                  {t('admin.question.useCurrent')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
