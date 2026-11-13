import type { FieldError, I18nMessage } from '@smartest/shared';
import { Download, FileCheck2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Confirm } from '@/components/admin/ConfirmButton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { tMessage } from '@/i18n';
import { api, downloadUrl } from '@/lib/api';
import { attempt } from './content/data';

interface RowResult {
  row: number;
  ok: boolean;
  errors: FieldError[];
  warnings: I18nMessage[];
  preview: { kind: string; rounds: string; topic: string; text_hy: string; text_en: string };
}
interface Report {
  rows: RowResult[];
  valid: number;
  invalid: number;
  imported: number;
}

function BackupCard() {
  const { t } = useTranslation();
  const file = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<File | null>(null);

  const restore = async () => {
    if (!pending) return;
    const form = new FormData();
    form.append('file', pending);
    const r = await attempt(() => api<{ questions: number; topics: number; words: number; media: number }>('/api/io/backup', { method: 'POST', body: form }));
    if (r) toast.success(t('admin.import.importBackupDone', r));
    setPending(null);
    if (file.current) file.current.value = '';
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('admin.import.backupTitle')}</CardTitle>
        <CardDescription>{t('admin.import.backupHint')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-3">
        <Button asChild className="min-h-11">
          <a href={downloadUrl('/api/io/backup')} download>
            <Download />
            {t('admin.import.exportBackup')}
          </a>
        </Button>
        <input ref={file} type="file" accept=".zip,application/zip" hidden onChange={(e) => setPending(e.target.files?.[0] ?? null)} />
        <Button variant="outline" className="min-h-11" onClick={() => file.current?.click()}>
          <Upload />
          {t('admin.import.importBackup')}
        </Button>
        {pending && (
          <Confirm title={t('admin.import.importBackupConfirm')} description={pending.name} onConfirm={restore}>
            <Button variant="destructive" className="min-h-11">
              {t('common.confirm')}
            </Button>
          </Confirm>
        )}
      </CardContent>
    </Card>
  );
}

function SheetCard() {
  const { t } = useTranslation();
  const [sheet, setSheet] = useState<File | null>(null);
  const [media, setMedia] = useState<File | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async (commit: boolean) => {
    if (!sheet) return;
    const form = new FormData();
    form.append('sheet', sheet);
    if (media) form.append('media', media);
    setBusy(true);
    const r = await attempt(() => api<Report>(`/api/io/questions${commit ? '?commit=1' : ''}`, { method: 'POST', body: form }));
    setBusy(false);
    if (!r) return;
    if (commit) {
      toast.success(t('admin.import.imported', { count: r.imported }));
      setReport(null);
    } else {
      setReport(r);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('admin.import.sheetTitle')}</CardTitle>
        <CardDescription>{t('admin.import.sheetHint')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline" className="min-h-11">
            <a href={downloadUrl('/api/io/template.xlsx')} download>
              <Download />
              {t('admin.import.templateXlsx')}
            </a>
          </Button>
          <Button asChild variant="outline" className="min-h-11">
            <a href={downloadUrl('/api/io/template.csv')} download>
              <Download />
              {t('admin.import.templateCsv')}
            </a>
          </Button>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="sheet">{t('admin.import.sheetFile')}</Label>
            <Input
              id="sheet"
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="h-11"
              onChange={(e) => {
                setSheet(e.target.files?.[0] ?? null);
                setReport(null);
              }}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="media">{t('admin.import.mediaZip')}</Label>
            <Input
              id="media"
              type="file"
              accept=".zip,application/zip"
              className="h-11"
              onChange={(e) => {
                setMedia(e.target.files?.[0] ?? null);
                setReport(null);
              }}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button className="min-h-11" disabled={!sheet || busy} onClick={() => void send(false)}>
            <FileCheck2 />
            {t('admin.import.check')}
          </Button>
          {report && report.valid > 0 && (
            <Button className="min-h-11" variant="secondary" disabled={busy} onClick={() => void send(true)}>
              <Upload />
              {t('admin.import.commit', { count: report.valid })}
            </Button>
          )}
          {report && <span className="text-sm text-muted-foreground">{t('admin.import.summary', { valid: report.valid, invalid: report.invalid })}</span>}
        </div>
        {report && (
          <div className="max-h-[50dvh] overflow-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">{t('admin.import.row')}</TableHead>
                  <TableHead>{t('admin.bank.col.text')}</TableHead>
                  <TableHead>{t('admin.import.problems')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.rows.map((r) => (
                  <TableRow key={r.row} className={r.ok ? '' : 'bg-destructive/10'}>
                    <TableCell>{r.row}</TableCell>
                    <TableCell className="max-w-sm">
                      <div className="truncate">{r.preview.text_hy || r.preview.text_en}</div>
                      <div className="text-xs text-muted-foreground">
                        {r.preview.kind} · {r.preview.rounds} {r.preview.topic && `· ${r.preview.topic}`}
                      </div>
                    </TableCell>
                    <TableCell>
                      {r.errors.length === 0 && r.warnings.length === 0 && <Badge variant="secondary">{t('admin.import.ok')}</Badge>}
                      <ul className="space-y-0.5 text-xs">
                        {r.errors.map((e, i) => (
                          <li key={`e${i}`} className="text-destructive">
                            <span className="font-mono">{e.path}</span>: {tMessage(e)}
                          </li>
                        ))}
                        {r.warnings.map((w, i) => (
                          <li key={`w${i}`} className="text-warning">
                            {tMessage(w)}
                          </li>
                        ))}
                      </ul>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ImportExportPage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('admin.import.title')}</h1>
      <SheetCard />
      <BackupCard />
    </div>
  );
}
