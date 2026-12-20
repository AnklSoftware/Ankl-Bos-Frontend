import { renderHook, waitFor } from '@testing-library/react';
import useDatasetRegistration from '../useDatasetRegistration';
import { registerDatasets } from '../datasets';

const mockShowToast = jest.fn();
jest.mock('@librechat/client', () => ({
  useToastContext: () => ({ showToast: mockShowToast }),
}));
jest.mock('~/hooks/useLocalize', () => ({
  __esModule: true,
  default: () => (key: string, vars?: Record<string, unknown>) =>
    vars ? `${key}:${JSON.stringify(vars)}` : key,
}));
jest.mock('../api/anklClient', () => ({ ANKL_LIVE: true }));
jest.mock('../datasets', () => ({
  ...jest.requireActual('../datasets'),
  registerDatasets: jest.fn(),
}));

const register = registerDatasets as jest.Mock;
const csv = new File(['a\n1'], 'p.csv');

describe('useDatasetRegistration', () => {
  beforeEach(() => {
    register.mockReset();
    mockShowToast.mockReset();
  });

  it('skips files that are not tabular', () => {
    const { result } = renderHook(() => useDatasetRegistration());
    result.current([new File(['%PDF'], 'r.pdf')]);
    expect(register).not.toHaveBeenCalled();
  });

  it('toasts each outcome: registered, role refused, failed', async () => {
    register.mockResolvedValue([
      { ok: true, result: { name: 'p', entity: 'e', row_count: 3, columns: [] } },
      { ok: false, name: 'q', status: 403, code: 'forbidden' },
      { ok: false, name: 'r', status: 400, code: 'invalid_content' },
    ]);
    const { result } = renderHook(() => useDatasetRegistration());
    result.current([csv]);
    await waitFor(() => expect(mockShowToast).toHaveBeenCalledTimes(3));
    expect(mockShowToast.mock.calls.map(([t]) => [t.status, t.message])).toEqual([
      ['success', 'com_ankl_dataset_registered:{"name":"p","rows":3}'],
      ['info', 'com_ankl_dataset_forbidden:{"name":"q"}'],
      ['warning', 'com_ankl_dataset_failed:{"name":"r"}'],
    ]);
  });
});
