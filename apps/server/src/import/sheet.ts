import ExcelJS from 'exceljs';
import Papa from 'papaparse';

export type SheetRow = Record<string, string>;

const BOM = String.fromCharCode(0xfeff);

export const TEMPLATE_COLUMNS = [
  'kind',
  'rounds',
  'topic_hy',
  'topic_en',
  'points',
  'text_hy',
  'text_en',
  'option1_hy',
  'option2_hy',
  'option3_hy',
  'option4_hy',
  'option1_en',
  'option2_en',
  'option3_en',
  'option4_en',
  'correct',
  'answer_hy',
  'answer_en',
  'host_note_hy',
  'host_note_en',
  'image_file',
  'audio_file',
  'audio_start',
  'audio_end',
  'timer_after_audio',
] as const;

const EXAMPLES: SheetRow[] = [
  {
    kind: 'mc',
    rounds: 'r1|tiebreak',
    topic_hy: 'Աշխարհագրություն',
    topic_en: 'Geography',
    points: '1',
    text_hy: 'Ո՞րն է Հայաստանի մայրաքաղաքը',
    text_en: 'What is the capital of Armenia?',
    option1_hy: 'Գյումրի',
    option2_hy: 'Երևան',
    option3_hy: 'Վանաձոր',
    option4_hy: 'Դիլիջան',
    option1_en: 'Gyumri',
    option2_en: 'Yerevan',
    option3_en: 'Vanadzor',
    option4_en: 'Dilijan',
    correct: '2',
  },
  {
    kind: 'open',
    rounds: 'r2|r3',
    topic_hy: 'Բնություն',
    topic_en: 'Nature',
    points: '2',
    text_hy: 'Ո՞ր մոլորակն է Արեգակին ամենամոտը',
    text_en: 'Which planet is closest to the Sun?',
    answer_hy: 'Մերկուրի',
    answer_en: 'Mercury',
    host_note_hy: 'Ընդունել նաև «Փայլածու»',
    host_note_en: 'Also accept the Armenian name "Paylatsu"',
  },
];

export function templateCsv(): Buffer {
  const csv = Papa.unparse({ fields: [...TEMPLATE_COLUMNS], data: EXAMPLES.map((r) => TEMPLATE_COLUMNS.map((c) => r[c] ?? '')) });
  // UTF-8 BOM so Excel shows Armenian correctly.
  return Buffer.from(`${BOM}${csv}`, 'utf8');
}

export async function templateXlsx(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('questions');
  ws.addRow([...TEMPLATE_COLUMNS]);
  ws.getRow(1).font = { bold: true };
  for (const r of EXAMPLES) ws.addRow(TEMPLATE_COLUMNS.map((c) => r[c] ?? ''));
  ws.columns.forEach((col) => {
    col.width = 18;
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const normHeader = (h: string) => h.replace(BOM, '').trim().toLowerCase();

export function parseCsv(buffer: Buffer): SheetRow[] {
  const text = buffer.toString('utf8').replace(BOM, '');
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: normHeader,
  });
  return parsed.data.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, String(v ?? '').trim()])));
}

export async function parseXlsx(buffer: Buffer): Promise<SheetRow[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  const ws = wb.worksheets[0];
  if (!ws) return [];
  const headers: string[] = [];
  ws.getRow(1).eachCell({ includeEmpty: true }, (cell, col) => {
    headers[col] = normHeader(cell.text ?? '');
  });
  const rows: SheetRow[] = [];
  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const out: SheetRow = {};
    let any = false;
    headers.forEach((h, col) => {
      if (!h) return;
      const v = (row.getCell(col).text ?? '').trim();
      if (v) any = true;
      out[h] = v;
    });
    if (any) rows.push(out);
  }
  return rows;
}

export async function parseSheet(buffer: Buffer, filename: string): Promise<SheetRow[]> {
  return /\.xlsx$/i.test(filename) ? parseXlsx(buffer) : parseCsv(buffer);
}
