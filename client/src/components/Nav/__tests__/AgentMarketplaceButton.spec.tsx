import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, cleanup } from '@testing-library/react';

// [ANKL] This button is repurposed into the ANKL Home entry (routes to /home).
jest.mock('@librechat/client', () => ({
  Button: ({
    children,
    asChild: _asChild,
    ...props
  }: React.ComponentProps<'button'> & { asChild?: boolean }) => (
    <button {...props}>{children}</button>
  ),
  TooltipAnchor: ({ render: trigger }: { render: React.ReactNode }) => trigger,
}));

import AgentMarketplaceButton from '../AgentMarketplaceButton';

const renderButton = (layout?: 'icon' | 'row') =>
  render(<AgentMarketplaceButton layout={layout} />, { wrapper: MemoryRouter });

describe('AgentMarketplaceButton (ANKL Home)', () => {
  afterEach(() => {
    cleanup();
  });

  it('routes to the ANKL Home', () => {
    renderButton();
    expect(screen.getByTestId('nav-ankl-home-button')).toHaveAttribute('href', '/home');
  });

  /** The drawer is the only sidebar surface on small screens, so this row is the
   *  one route to /home there; the icon rail leans on the tooltip instead. */
  it('shows its own label as a row, and leans on the tooltip as an icon', () => {
    renderButton('row');
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByTestId('nav-ankl-home-button')).not.toHaveAttribute('aria-label');

    cleanup();

    renderButton('icon');
    expect(screen.queryByText('Home')).not.toBeInTheDocument();
    expect(screen.getByTestId('nav-ankl-home-button')).toHaveAttribute('aria-label', 'Home');
  });
});
