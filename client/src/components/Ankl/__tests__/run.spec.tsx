import '@testing-library/jest-dom/extend-expect';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { render, screen, within } from '@testing-library/react';
import * as api from '../api/anklClient';
import Results from '../Agents/Results';
import { nest } from '../ActivityView';
import View from '../Agents/View';

jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string, vars?: Record<string, string>) =>
    vars ? `${key} ${Object.values(vars).join(' ')}` : key,
}));

jest.mock('librechat-data-provider', () => ({
  ...jest.requireActual('librechat-data-provider'),
  request: { post: jest.fn() },
}));

jest.mock('../api/anklClient', () => ({
  ...jest.requireActual('../api/anklClient'),
  getBuilderAgents: jest.fn(),
  runAgents: jest.fn(),
}));

const base = { agent_version: 1, trace_id: 't', data_state: 'present', error_code: null };
const result: api.RunResult = {
  status: 'partial',
  trace_id: 'parent 1',
  agents: [
    { ...base, agent_id: 'a1', state: 'ran' },
    {
      ...base,
      agent_id: 'a2',
      state: 'refused',
      data_state: 'missing',
      error_code: 'agent_no_steps',
    },
    { ...base, agent_id: 'a3', state: 'failed', data_state: 'missing', error_code: 'QueryError' },
    {
      ...base,
      agent_id: 'a4',
      state: 'timed_out',
      data_state: 'missing',
      error_code: 'agent_timeout',
    },
  ],
  proposals: [
    {
      agent_id: 'a1',
      agent_version: 1,
      step_id: 's9',
      primitive: 'create_write',
      status: 'proposed',
      executed: false,
    },
  ],
};

describe('Results', () => {
  it('renders each state with its error_code, missing data, and pending proposals', () => {
    render(<Results result={result} />, { wrapper: MemoryRouter });
    const rows = screen.getAllByRole('listitem');
    expect(within(rows[0]).getByText('com_ankl_agents_run_state_ran')).toBeInTheDocument();
    expect(within(rows[1]).getByText('com_ankl_agents_run_state_refused')).toBeInTheDocument();
    expect(within(rows[1]).getByText('agent_no_steps')).toBeInTheDocument();
    expect(within(rows[2]).getByText('com_ankl_agents_run_state_failed')).toBeInTheDocument();
    expect(within(rows[3]).getByText('com_ankl_agents_run_state_timed_out')).toBeInTheDocument();
    expect(within(rows[3]).getByText('agent_timeout')).toBeInTheDocument();
    // missing is labelled missing, never a zero
    expect(within(rows[1]).getByText('com_ankl_agents_run_data_missing')).toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
    expect(screen.getByText('com_ankl_agents_run_proposals')).toBeInTheDocument();
    expect(screen.getByText(/com_ankl_agents_run_proposal a1 create_write/)).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/activity?trace=parent%201');
  });
});

describe('Run together', () => {
  it('runs only approved agents, posting the selected ids', async () => {
    (api.getBuilderAgents as jest.Mock).mockResolvedValue([
      {
        id: 'a1',
        name: 'One',
        role: 'specialist',
        version: '1',
        source: 'tenant',
        status: 'approved',
      },
      {
        id: 'a2',
        name: 'Two',
        role: 'specialist',
        version: '1',
        source: 'tenant',
        status: 'draft',
      },
    ]);
    (api.runAgents as jest.Mock).mockResolvedValue(result);
    render(<View />, { wrapper: MemoryRouter });
    await screen.findByText('One');
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByText(/com_ankl_agents_run_together/));
    expect(api.runAgents).toHaveBeenCalledWith(['a1']);
    expect(await screen.findByText('agent_timeout')).toBeInTheDocument();
  });

  it('posts {agent_ids} to the run endpoint', async () => {
    const post = jest.requireMock('librechat-data-provider').request.post as jest.Mock;
    post.mockResolvedValue(result);
    await jest.requireActual('../api/anklClient').runAgents(['a1', 'a2']);
    expect(post).toHaveBeenCalledWith('/api/ankl/agents/run', { agent_ids: ['a1', 'a2'] });
  });
});

describe('Activity nesting', () => {
  it('nests by parent_sequence', () => {
    const step = (sequence: number, parent_sequence: number | null) =>
      ({ sequence, parent_sequence }) as never;
    const out = nest([step(3, 2), step(1, null), step(2, 1), step(4, null)]);
    expect(out.map((o) => [o.step.sequence, o.depth])).toEqual([
      [1, 0],
      [2, 1],
      [3, 2],
      [4, 0],
    ]);
  });
});
