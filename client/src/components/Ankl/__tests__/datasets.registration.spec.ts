import * as XLSX from 'xlsx';
import { File as NodeFile } from 'node:buffer';
import { MAX_BYTES, datasetName, isTabular, registerDatasets, toSheets } from '../datasets';
import { AnklError } from '../api/anklClient';
import { ingest } from '../api/anklClient';

jest.mock('../api/anklClient', () => ({
  ...jest.requireActual('../api/anklClient'),
  ingest: jest.fn(),
}));

const post = ingest as jest.Mock;

/** jsdom's File has no text()/arrayBuffer(); browsers and Node's File do. */
const make = (parts: Array<string | Uint8Array>, name: string) =>
  new NodeFile(parts, name) as unknown as File;

function book(sheets: Record<string, unknown[][]>): File {
  const wb = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
  }
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return make([new Uint8Array(bytes)], 'Q3 sales.xlsx');
}

describe('dataset naming', () => {
  it('recognizes tabular files only', () => {
    expect(['a.csv', 'b.JSON', 'c.xlsx', 'd.xls', 'e.ods', 'f.xlsm'].every(isTabular)).toBe(true);
    expect(['a.pdf', 'b.docx', 'c.png', 'csv'].some(isTabular)).toBe(false);
  });

  it('names a dataset after the file without its extension', () => {
    expect(datasetName('Q3 sales.xlsx')).toBe('Q3 sales');
    expect(datasetName('a\u0007b.csv')).toBe('ab');
    expect(datasetName('.csv')).toBe('dataset');
    expect(datasetName(`${'x'.repeat(200)}.csv`)).toHaveLength(80);
  });
});

describe('toSheets', () => {
  it('passes CSV and JSON through as text', async () => {
    await expect(toSheets(make(['a,b\n1,2'], 'p.csv'))).resolves.toEqual([
      { name: 'p', format: 'csv', content: 'a,b\n1,2' },
    ]);
    await expect(toSheets(make(['[{"a":1}]'], 'q.json'))).resolves.toEqual([
      { name: 'q', format: 'json', content: '[{"a":1}]' },
    ]);
  });

  it('converts each non-empty workbook sheet to CSV', async () => {
    const sheets = await toSheets(
      book({
        East: [
          ['region', 'amount'],
          ['East', 5],
        ],
        West: [['region'], ['West']],
        Empty: [],
      }),
    );
    expect(sheets.map((s) => s.name)).toEqual(['Q3 sales - East', 'Q3 sales - West']);
    expect(sheets[0]).toMatchObject({ format: 'csv', content: 'region,amount\nEast,5' });
  });

  it('keeps the plain name for a single-sheet workbook', async () => {
    const [sheet] = await toSheets(book({ Data: [['a'], [1]] }));
    expect(sheet.name).toBe('Q3 sales');
  });

  it('skips non-tabular and oversized files', async () => {
    await expect(toSheets(make(['%PDF'], 'r.pdf'))).resolves.toEqual([]);
    const big = make(['x'], 'big.csv');
    Object.defineProperty(big, 'size', { value: MAX_BYTES + 1 });
    await expect(toSheets(big)).resolves.toEqual([]);
  });
});

describe('registerDatasets', () => {
  beforeEach(() => post.mockReset());

  it('registers each tabular file and reports BOS results', async () => {
    post.mockResolvedValueOnce({ name: 'p', entity: 'e', row_count: 1, columns: [] });
    post.mockRejectedValueOnce(new AnklError('/api/ankl/ingest', 403, 'forbidden'));
    const outcomes = await registerDatasets([
      make(['a\n1'], 'p.csv'),
      make(['x'], 'notes.pdf'),
      make(['[]'], 'q.json'),
    ]);
    expect(post).toHaveBeenCalledTimes(2);
    expect(outcomes).toEqual([
      { ok: true, result: { name: 'p', entity: 'e', row_count: 1, columns: [] } },
      { ok: false, name: 'q', status: 403, code: 'forbidden' },
    ]);
  });

  it('reports an unreadable workbook without calling BOS', async () => {
    const outcomes = await registerDatasets([make(['not a workbook'], 'bad.xlsx')]);
    expect(post).not.toHaveBeenCalled();
    expect(outcomes).toEqual([{ ok: false, name: 'bad', status: 0, code: 'unreadable' }]);
  });
});
