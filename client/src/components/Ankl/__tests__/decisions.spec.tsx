import '@testing-library/jest-dom/extend-expect';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor, within } from '@testing-library/react';
import * as api from '../api/anklClient';
import View from '../Decisions/View';

jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string, vars?: Record<string, string>) =>
    vars ? `${key} ${Object.values(vars).join(' ')}` : key,
}));

jest.mock('../api/anklClient', () => ({
  ...jest.requireActual('../api/anklClient'),
  getDecisions: jest.fn(),
  logDecision: jest.fn(),
  getMemory: jest.fn(),
  addMemory: jest.fn(),
  deleteMemory: jest.fn(),
}));

const getDecisions = api.getDecisions as jest.Mock;
const logDecision = api.logDecision as jest.Mock;
const getMemory = api.getMemory as jest.Mock;
const addMemory = api.addMemory as jest.Mock;
const deleteMemory = api.deleteMemory as jest.Mock;

const decision = (id: string, title: string, created_at: string) => ({
  id,
  version: 1,
  title,
  what: `what ${id}`,
  why: `why ${id}`,
  alternatives: [`alt ${id}`],
  status: 'decided',
  decided_by: 'u1',
  decided_on: '2026-12-01',
  review_date: '2027-01-01',
  audience: ['all'],
  created_at,
});

const memory = (id: string, content: string) => ({
  id,
  kind: 'note',
  content,
  source: 'chat',
  title: null,
  created_at: '2026-12-01',
});

beforeEach(() => jest.resetAllMocks());

describe('Decisions', () => {
  it('shows loading, then decisions newest first', async () => {
    getDecisions.mockResolvedValue([
      decision('D-1', 'Older', '2026-11-01'),
      decision('D-2', 'Newer', '2026-12-01'),
    ]);
    render(<View />);
    expect(screen.getByRole('status')).toHaveTextContent('com_ui_loading');
    const items = await screen.findAllByRole('heading', { level: 3 });
    expect(items.map((h) => h.textContent)).toEqual(['Newer', 'Older']);
    expect(screen.getByText('what D-2')).toBeInTheDocument();
    expect(screen.getByText('alt D-2')).toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    getDecisions.mockResolvedValue([]);
    render(<View />);
    expect(await screen.findByText('com_ankl_decisions_empty')).toBeInTheDocument();
  });

  it('shows an error with retry', async () => {
    getDecisions.mockRejectedValueOnce(new Error('boom'));
    getDecisions.mockResolvedValueOnce([]);
    render(<View />);
    expect(await screen.findByRole('alert')).toHaveTextContent('com_ankl_decisions_load_failed');
    await userEvent.click(screen.getByRole('button', { name: 'com_ui_retry' }));
    expect(await screen.findByText('com_ankl_decisions_empty')).toBeInTheDocument();
  });

  async function fillAndSubmit() {
    await userEvent.click(await screen.findByRole('button', { name: 'com_ankl_decisions_log' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('com_ankl_decisions_title'), 'Hire');
    await userEvent.type(within(dialog).getByLabelText('com_ankl_decisions_what'), 'Hire one');
    await userEvent.type(within(dialog).getByLabelText('com_ankl_decisions_why'), 'Growth');
    await userEvent.type(
      within(dialog).getByLabelText('com_ankl_decisions_alternatives'),
      'Contract{enter}Wait',
    );
    await userEvent.type(
      within(dialog).getByLabelText('com_ankl_decisions_assumptions'),
      'Cash ok',
    );
    await userEvent.type(within(dialog).getByLabelText('com_ankl_decisions_review'), '2027-02-01');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'com_ankl_decisions_log_confirm' }),
    );
    return dialog;
  }

  it('logs a decision with the BOS body and refreshes the list', async () => {
    getDecisions.mockResolvedValueOnce([]);
    getDecisions.mockResolvedValueOnce([decision('D-1', 'Hire', '2026-12-02')]);
    logDecision.mockResolvedValue(decision('D-1', 'Hire', '2026-12-02'));
    render(<View />);
    await fillAndSubmit();
    await waitFor(() => expect(logDecision).toHaveBeenCalledTimes(1));
    expect(logDecision).toHaveBeenCalledWith({
      title: 'Hire',
      what: 'Hire one',
      why: 'Growth',
      alternatives: ['Contract', 'Wait'],
      evidence_snapshot: { frozen_at: expect.any(String) },
      assumptions: [{ id: 'A1', statement: 'Cash ok' }],
      review_date: '2027-02-01',
      audience: ['all'],
    });
    expect(await screen.findByRole('heading', { level: 3, name: 'Hire' })).toBeInTheDocument();
    expect(getDecisions).toHaveBeenCalledTimes(2);
  });

  it('shows the owner-only message on 403', async () => {
    getDecisions.mockResolvedValue([]);
    logDecision.mockRejectedValue(new api.AnklError('/api/ankl/decisions', 403, 'forbidden'));
    render(<View />);
    const dialog = await fillAndSubmit();
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'com_ankl_decisions_forbidden',
    );
  });
});

describe('Memory', () => {
  const openMemory = async () => {
    getDecisions.mockResolvedValue([]);
    render(<View />);
    await userEvent.click(screen.getByRole('tab', { name: 'com_ankl_memory_heading' }));
  };

  it('shows loading, then items with kind, content and source', async () => {
    let release: (items: ReturnType<typeof memory>[]) => void = () => undefined;
    getMemory.mockReturnValue(new Promise((resolve) => (release = resolve)));
    await openMemory();
    expect(screen.getByRole('status')).toHaveTextContent('com_ui_loading');
    release([memory('m1', 'Prefers weekly reports')]);
    expect(await screen.findByText('Prefers weekly reports')).toBeInTheDocument();
    expect(screen.getByText('com_ankl_memory_kind_note')).toBeInTheDocument();
    expect(screen.getByText('com_ankl_memory_source_line chat')).toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    getMemory.mockResolvedValue([]);
    await openMemory();
    expect(await screen.findByText('com_ankl_memory_empty')).toBeInTheDocument();
  });

  it('shows an error with retry', async () => {
    getMemory.mockRejectedValueOnce(new Error('boom'));
    getMemory.mockResolvedValueOnce([]);
    await openMemory();
    expect(await screen.findByRole('alert')).toHaveTextContent('com_ankl_memory_load_failed');
    await userEvent.click(screen.getByRole('button', { name: 'com_ui_retry' }));
    expect(await screen.findByText('com_ankl_memory_empty')).toBeInTheDocument();
  });

  it('adds a memory and refreshes', async () => {
    getMemory.mockResolvedValueOnce([]);
    getMemory.mockResolvedValueOnce([memory('m1', 'Fiscal year starts April')]);
    addMemory.mockResolvedValue(memory('m1', 'Fiscal year starts April'));
    await openMemory();
    await userEvent.click(await screen.findByRole('button', { name: 'com_ankl_memory_add' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.selectOptions(within(dialog).getByLabelText('com_ankl_memory_kind'), 'fact');
    await userEvent.type(
      within(dialog).getByLabelText('com_ankl_memory_content'),
      'Fiscal year starts April',
    );
    await userEvent.type(within(dialog).getByLabelText('com_ankl_memory_source'), 'chat');
    await userEvent.click(within(dialog).getByRole('button', { name: 'com_ui_save' }));
    await waitFor(() =>
      expect(addMemory).toHaveBeenCalledWith({
        kind: 'fact',
        content: 'Fiscal year starts April',
        source: 'chat',
      }),
    );
    expect(await screen.findByText('Fiscal year starts April')).toBeInTheDocument();
  });

  it('requires confirmation before deleting, then refreshes', async () => {
    getMemory.mockResolvedValueOnce([memory('m1', 'Old note')]);
    getMemory.mockResolvedValueOnce([]);
    deleteMemory.mockResolvedValue(undefined);
    await openMemory();
    await userEvent.click(
      await screen.findByRole('button', { name: /com_ankl_memory_delete_item/ }),
    );
    expect(deleteMemory).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'com_ui_delete' }));
    await waitFor(() => expect(deleteMemory).toHaveBeenCalledWith('m1'));
    expect(await screen.findByText('com_ankl_memory_empty')).toBeInTheDocument();
  });

  it('cancelling the confirmation keeps the item', async () => {
    getMemory.mockResolvedValue([memory('m1', 'Keep me')]);
    await openMemory();
    await userEvent.click(
      await screen.findByRole('button', { name: /com_ankl_memory_delete_item/ }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'com_ui_cancel' }));
    expect(deleteMemory).not.toHaveBeenCalled();
    expect(screen.getByText('Keep me')).toBeInTheDocument();
  });

  describe('evidence', () => {
    it('sends evidence links as BOS informed_by links and rejects non-http URLs', async () => {
      getDecisions.mockResolvedValue([]);
      logDecision.mockResolvedValue(decision('D-1', 'Hire', '2026-12-02'));
      render(<View />);
      await userEvent.click(await screen.findByRole('button', { name: 'com_ankl_decisions_log' }));
      const dialog = await screen.findByRole('dialog');
      const url = within(dialog).getByLabelText('com_ankl_decisions_evidence_url');
      await userEvent.type(url, 'javascript:alert(1)');
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'com_ankl_decisions_evidence_add' }),
      );
      expect(within(dialog).getByText('com_ankl_decisions_evidence_invalid')).toBeInTheDocument();
      await userEvent.clear(url);
      await userEvent.type(url, 'https://example.com/report');
      await userEvent.type(
        within(dialog).getByLabelText('com_ankl_decisions_evidence_label'),
        'Q4 report',
      );
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'com_ankl_decisions_evidence_add' }),
      );
      expect(within(dialog).getByText('Q4 report')).toBeInTheDocument();
      await userEvent.type(within(dialog).getByLabelText('com_ankl_decisions_title'), 'Hire');
      await userEvent.type(within(dialog).getByLabelText('com_ankl_decisions_what'), 'Hire one');
      await userEvent.type(within(dialog).getByLabelText('com_ankl_decisions_why'), 'Growth');
      await userEvent.type(
        within(dialog).getByLabelText('com_ankl_decisions_alternatives'),
        'Wait',
      );
      await userEvent.type(
        within(dialog).getByLabelText('com_ankl_decisions_assumptions'),
        'Cash ok',
      );
      await userEvent.type(
        within(dialog).getByLabelText('com_ankl_decisions_review'),
        '2027-02-01',
      );
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'com_ankl_decisions_log_confirm' }),
      );
      await waitFor(() => expect(logDecision).toHaveBeenCalledTimes(1));
      expect(logDecision.mock.calls[0][0].links).toEqual([
        {
          target_id: 'https://example.com/report',
          target_version: null,
          relationship: 'informed_by',
          notes: 'Q4 report',
        },
      ]);
    });

    it('renders evidence links on a decision and skips non-http targets', async () => {
      getDecisions.mockResolvedValue([
        {
          ...decision('D-1', 'Hire', '2026-12-02'),
          links: [
            {
              target_id: 'https://example.com/a',
              target_version: null,
              relationship: 'informed_by',
              notes: 'Report A',
            },
            { target_id: 'javascript:alert(1)', target_version: null, relationship: 'informed_by' },
            { target_id: 'D-0001', target_version: 1, relationship: 'supersedes' },
          ],
        },
      ]);
      render(<View />);
      const link = await screen.findByRole('link', { name: 'Report A' });
      expect(link).toHaveAttribute('href', 'https://example.com/a');
      expect(screen.getAllByRole('link')).toHaveLength(1);
    });
  });
});
