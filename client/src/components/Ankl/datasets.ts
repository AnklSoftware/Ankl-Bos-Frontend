/**
 * [ANKL] Registers attached spreadsheets with BOS as datasets.
 *
 * LibreChat's upload already gives BOS the file's text. Registering it as well lets BOS's
 * `query` tool compute over it (exploratory results, `validated:false`, badged in chat).
 * The dataset is named after the file (`Q3 sales.xlsx` → `Q3 sales`), and a workbook
 * with several sheets registers one dataset per sheet (`Book - Sheet2`).
 *
 * BOS ingest takes CSV or JSON, so Excel/ODS workbooks are converted here with SheetJS.
 */
import type { IngestResult } from './api/anklClient';
import { importWithRecovery } from '~/lib/assets/lazy';
import { AnklError, ingest } from './api/anklClient';

const TEXT = /\.(csv|json)$/i;
const BOOK = /\.(xlsx|xlsm|xls|ods)$/i;
/** Larger uploads still reach BOS as text; they just aren't registered for `query`. */
export const MAX_BYTES = 10 * 1024 * 1024;

type Format = 'csv' | 'json';

export interface Sheet {
  name: string;
  format: Format;
  content: string;
}

export type Outcome =
  | { ok: true; result: IngestResult }
  | { ok: false; name: string; status: number; code: string };

export function isTabular(name: string): boolean {
  return TEXT.test(name) || BOOK.test(name);
}

/** The file name without its extension, with control characters dropped, capped at 80. */
export function datasetName(file: string): string {
  const stem = file.replace(/\.[^.]+$/, '');
  const clean = Array.from(stem)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 0x20 && code !== 0x7f;
    })
    .join('')
    .trim();
  return (clean || 'dataset').slice(0, 80);
}

/** xlsx/xlsm/ods are ZIP containers (`PK`); legacy xls is an OLE file (`D0 CF 11 E0`). */
function isWorkbook(bytes: Uint8Array): boolean {
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  const ole = bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
  return zip || ole;
}

async function readBook(file: File, name: string): Promise<Sheet[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  /* SheetJS reads any text as a one-column sheet, so a corrupt workbook would register as junk. */
  if (!isWorkbook(bytes)) {
    throw new Error('not a workbook');
  }
  const XLSX = await importWithRecovery(() => import('xlsx'));
  const book = XLSX.read(bytes, { type: 'array' });
  const many = book.SheetNames.length > 1;
  return book.SheetNames.map((sheet) => ({
    name: many ? `${name} - ${sheet}`.slice(0, 80) : name,
    format: 'csv' as const,
    content: XLSX.utils.sheet_to_csv(book.Sheets[sheet]),
  })).filter((entry) => entry.content.trim().length > 0);
}

/** The CSV/JSON payloads BOS ingest accepts for one file; empty when it isn't tabular. */
export async function toSheets(file: File): Promise<Sheet[]> {
  if (file.size > MAX_BYTES || !isTabular(file.name)) {
    return [];
  }
  const name = datasetName(file.name);
  if (BOOK.test(file.name)) {
    return readBook(file, name);
  }
  const format: Format = /\.json$/i.test(file.name) ? 'json' : 'csv';
  return [{ name, format, content: await file.text() }];
}

async function register(sheet: Sheet): Promise<Outcome> {
  try {
    return { ok: true, result: await ingest(sheet) };
  } catch (err) {
    if (err instanceof AnklError) {
      return { ok: false, name: sheet.name, status: err.status, code: err.code };
    }
    return { ok: false, name: sheet.name, status: 0, code: 'unreadable' };
  }
}

/** Registers every tabular file in `files`; one outcome per dataset, in order. */
export async function registerDatasets(files: File[]): Promise<Outcome[]> {
  const outcomes: Outcome[] = [];
  for (const file of files) {
    let sheets: Sheet[];
    try {
      sheets = await toSheets(file);
    } catch {
      outcomes.push({ ok: false, name: datasetName(file.name), status: 0, code: 'unreadable' });
      continue;
    }
    for (const sheet of sheets) {
      outcomes.push(await register(sheet));
    }
  }
  return outcomes;
}
