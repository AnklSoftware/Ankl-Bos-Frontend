import { MemoryRouter } from 'react-router-dom';
import { Constants } from 'librechat-data-provider';
import { render, screen } from '@testing-library/react';
import AnklQueryBadge from '../AnklQueryBadge';

jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string) => key,
}));
jest.mock('~/hooks/useLocalize', () => ({
  __esModule: true,
  default: () => (key: string) => key,
}));

const name = `query${Constants.mcp_delimiter}ankl-bos`;

describe('AnklQueryBadge', () => {
  it('shows the badge for an exploratory BOS result', () => {
    render(<AnklQueryBadge name={name} output={JSON.stringify({ validated: false, rows: [] })} />);
    expect(screen.getByText('com_ankl_unvalidated')).toBeInTheDocument();
  });

  it('shows nothing for an official result', () => {
    render(<AnklQueryBadge name={name} output={JSON.stringify({ validated: true })} />);
    expect(screen.queryByText('com_ankl_unvalidated')).not.toBeInTheDocument();
  });

  it('links a refused agent approval to the Agent Builder page', () => {
    const output =
      'Agent approval is a human action: the user approves the draft on the Agent Builder page.';
    render(
      <MemoryRouter>
        <AnklQueryBadge name={`run_agent${Constants.mcp_delimiter}ankl-bos`} output={output} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'com_ankl_agents_review_approve' })).toHaveAttribute(
      'href',
      '/build-agent',
    );
  });

  it('does not link a refused write approval or another server', () => {
    const { container } = render(
      <MemoryRouter>
        <AnklQueryBadge
          name={`propose_write${Constants.mcp_delimiter}ankl-bos`}
          output="approval_requires_human: approving a write is a human action"
        />
        <AnklQueryBadge
          name={`run_agent${Constants.mcp_delimiter}other`}
          output="Agent approval is a human action"
        />
      </MemoryRouter>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
