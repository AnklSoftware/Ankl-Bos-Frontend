import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '@testing-library/react';
import { AnklError, getDatasets, browserIngest } from '../api/anklClient';
import DatasetsSection from '../DatasetsSection';
import en from '~/locales/en/translation.json';

jest.mock('../api/anklClient', () => ({
  ...jest.requireActual('../api/anklClient'),
  getDatasets: jest.fn(),
  browserIngest: jest.fn(),
}));

jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string, vars?: Record<string, string>) => {
    const text =
      (jest.requireActual('~/locales/en/translation.json') as Record<string, string>)[key] ?? key;
    return text.replace(/\{\{(\w+)\}\}/g, (_m, k: string) => vars?.[k] ?? '');
  },
}));

const list = getDatasets as jest.Mock;
const ingest = browserIngest as jest.Mock;

async function openDialog(url = 'https://example.com/data.csv', name = 'Payroll') {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Import from URL' }));
  await user.type(screen.getByLabelText('URL'), url);
  await user.type(screen.getByLabelText('Dataset name'), name);
  return user;
}

beforeEach(() => {
  jest.clearAllMocks();
  list.mockResolvedValue([]);
});

describe('datasets list', () => {
  it('shows loading, then the datasets', async () => {
    list.mockResolvedValue([{ name: 'Payroll', entity: 'employee' }]);
    render(<DatasetsSection />);
    expect(screen.getByText('Loading your datasets…')).toBeInTheDocument();
    expect(await screen.findByText('Payroll')).toBeInTheDocument();
    expect(screen.getByText('employee')).toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    render(<DatasetsSection />);
    expect(await screen.findByText(en.com_ankl_datasets_empty)).toBeInTheDocument();
  });

  it('shows an error state', async () => {
    list.mockRejectedValue(new AnklError('/api/ankl/datasets', 500, ''));
    render(<DatasetsSection />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your datasets.');
  });
});

describe('import from URL', () => {
  it('imports, shows the server assessment, and refreshes the list', async () => {
    ingest.mockResolvedValue({
      name: 'Payroll',
      entity: 'employee',
      row_count: 12,
      columns: [{ name: 'pay', type: 'number', present: 10, missing: 2 }],
    });
    render(<DatasetsSection />);
    const user = await openDialog();
    list.mockResolvedValue([{ name: 'Payroll', entity: 'employee' }]);
    await user.click(screen.getByRole('button', { name: 'Import' }));
    expect(ingest).toHaveBeenCalledWith({
      url: 'https://example.com/data.csv',
      name: 'Payroll',
      format: 'csv',
    });
    expect(await screen.findByText('Imported Payroll: 12 rows')).toBeInTheDocument();
    expect(screen.getByText('pay (number): 10 present, 2 missing')).toBeInTheDocument();
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
  });

  it('explains a 403', async () => {
    ingest.mockRejectedValue(new AnklError('/api/ankl/browser-ingest', 403, 'forbidden'));
    render(<DatasetsSection />);
    const user = await openDialog();
    await user.click(screen.getByRole('button', { name: 'Import' }));
    expect(await screen.findByText('Only admins and analysts can import')).toBeInTheDocument();
  });

  it('maps a BOS error code, and falls back for unknown ones', async () => {
    ingest.mockRejectedValueOnce(new AnklError('/p', 400, 'blocked'));
    render(<DatasetsSection />);
    const user = await openDialog();
    await user.click(screen.getByRole('button', { name: 'Import' }));
    expect(await screen.findByText(en.com_ankl_import_err_blocked)).toBeInTheDocument();
    ingest.mockRejectedValueOnce(new AnklError('/p', 400, 'weird'));
    await user.click(screen.getByRole('button', { name: 'Import' }));
    expect(await screen.findByText(en.com_ankl_import_err_generic)).toBeInTheDocument();
  });

  it('blocks a non-http URL client-side', async () => {
    render(<DatasetsSection />);
    const user = await openDialog('ftp://example.com/x.csv');
    expect(screen.getByText(en.com_ankl_import_url_invalid)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled();
    await user.keyboard('{Enter}');
    expect(ingest).not.toHaveBeenCalled();
  });

  it('disables submit while pending', async () => {
    ingest.mockReturnValue(new Promise(() => {}));
    render(<DatasetsSection />);
    const user = await openDialog();
    await user.click(screen.getByRole('button', { name: 'Import' }));
    await waitFor(() =>
      expect(document.querySelector('button[form="ankl-import-form"]')).toBeDisabled(),
    );
    expect(ingest).toHaveBeenCalledTimes(1);
  });
});
