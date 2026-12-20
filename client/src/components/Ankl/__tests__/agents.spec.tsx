import '@testing-library/jest-dom/extend-expect';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '@testing-library/react';
import * as api from '../api/anklClient';
import View from '../Agents/View';

jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string, vars?: Record<string, string>) =>
    vars ? `${key} ${Object.values(vars).join(' ')}` : key,
}));

jest.mock('../api/anklClient', () => ({
  ...jest.requireActual('../api/anklClient'),
  getBuilderAgents: jest.fn(),
  createAgent: jest.fn(),
  editAgent: jest.fn(),
  approveAgent: jest.fn(),
  runAgents: jest.fn(),
}));

const getBuilderAgents = api.getBuilderAgents as jest.Mock;
const createAgent = api.createAgent as jest.Mock;
const approveAgent = api.approveAgent as jest.Mock;

const agent = (over: Record<string, unknown> = {}) => ({
  id: 'a1',
  name: 'Cash helper',
  role: 'specialist',
  version: '2',
  source: 'tenant',
  status: 'draft',
  purpose: 'Watch cash',
  body: 'Be careful',
  body_withheld: false,
  latest_version: 2,
  latest_status: 'draft',
  scope: { tools: ['query'] },
  ...over,
});

beforeEach(() => jest.resetAllMocks());

describe('Agent Builder', () => {
  it('shows loading, then agents with status and version', async () => {
    getBuilderAgents.mockResolvedValue([agent()]);
    render(<View />, { wrapper: MemoryRouter });
    expect(screen.getByRole('status')).toHaveTextContent('com_ui_loading');
    expect(await screen.findByText('Cash helper')).toBeInTheDocument();
    expect(screen.getByText(/com_ankl_agents_status_draft/)).toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    getBuilderAgents.mockResolvedValue([]);
    render(<View />, { wrapper: MemoryRouter });
    expect(await screen.findByText('com_ankl_agents_empty')).toBeInTheDocument();
  });

  it('maps a 403 load failure to the localized message', async () => {
    getBuilderAgents.mockRejectedValue(new api.AnklError('/x', 403, 'forbidden'));
    render(<View />, { wrapper: MemoryRouter });
    expect(await screen.findByRole('alert')).toHaveTextContent('com_ankl_agents_forbidden');
  });

  it('renders withheld instructions and hides edit', async () => {
    getBuilderAgents.mockResolvedValue([agent({ body: null, body_withheld: true })]);
    render(<View />, { wrapper: MemoryRouter });
    expect(await screen.findByText('com_ankl_agents_withheld')).toBeInTheDocument();
    expect(screen.queryByText('com_ankl_agents_edit')).not.toBeInTheDocument();
  });

  it('approve sends the shown version from the click', async () => {
    getBuilderAgents.mockResolvedValue([agent()]);
    approveAgent.mockResolvedValue({});
    render(<View />, { wrapper: MemoryRouter });
    await userEvent.click(await screen.findByText('com_ankl_agents_approve 2'));
    await waitFor(() => expect(approveAgent).toHaveBeenCalledWith('a1', 2));
    expect(approveAgent).toHaveBeenCalledTimes(1);
  });

  it('maps a 409 approve failure', async () => {
    getBuilderAgents.mockResolvedValue([agent()]);
    approveAgent.mockRejectedValue(new api.AnklError('/x', 409, ''));
    render(<View />, { wrapper: MemoryRouter });
    await userEvent.click(await screen.findByText('com_ankl_agents_approve 2'));
    expect(await screen.findByRole('alert')).toHaveTextContent('com_ankl_agents_conflict');
  });

  it('creates a draft and reloads', async () => {
    getBuilderAgents.mockResolvedValue([]);
    createAgent.mockResolvedValue({});
    render(<View />, { wrapper: MemoryRouter });
    await userEvent.click(await screen.findByText('com_ankl_agents_new'));
    await userEvent.type(screen.getByLabelText('com_ankl_agents_name'), 'New one');
    await userEvent.type(screen.getByLabelText('com_ankl_agents_tools'), 'query, render');
    await userEvent.click(screen.getByText('com_ankl_agents_save'));
    await waitFor(() =>
      expect(createAgent).toHaveBeenCalledWith({
        name: 'New one',
        purpose: '',
        instructions: '',
        tools: ['query', 'render'],
      }),
    );
    await waitFor(() => expect(getBuilderAgents).toHaveBeenCalledTimes(2));
  });
});
