import { Constants } from 'librechat-data-provider';
import { render, screen } from '@testing-library/react';
import AnklQueryBadge from '../AnklQueryBadge';

jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string) => key,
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
});
