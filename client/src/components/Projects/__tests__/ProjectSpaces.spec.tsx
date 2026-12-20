import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import type { TChatProject } from 'librechat-data-provider';
import ProjectSpaces from '../ProjectSpaces';

const mockMutate = jest.fn();
const mockShowToast = jest.fn();

jest.mock('@librechat/client', () => ({
  Button: ({ children, ...props }: React.ComponentProps<'button'>) => (
    <button {...props}>{children}</button>
  ),
  EmptyState: ({ description }: { description: string }) => <p>{description}</p>,
  useToastContext: () => ({ showToast: mockShowToast }),
}));
jest.mock('~/data-provider', () => ({
  useRemoveProjectSpaceMutation: () => ({ mutate: mockMutate, isLoading: false }),
}));
jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string, vars?: Record<string, string>) =>
    vars ? `${key}:${vars.name}` : key,
}));

const project = (spaces: TChatProject['spaces']) =>
  ({ _id: 'p1', name: 'Board', spaces }) as TChatProject;

const renderSpaces = (spaces: TChatProject['spaces']) =>
  render(
    <MemoryRouter>
      <ProjectSpaces project={project(spaces)} />
    </MemoryRouter>,
  );

describe('ProjectSpaces', () => {
  beforeEach(() => {
    mockMutate.mockReset();
    mockShowToast.mockReset();
  });

  it('shows the empty state without Spaces', () => {
    renderSpaces([]);
    expect(screen.getByText('com_ankl_project_spaces_empty')).toBeInTheDocument();
  });

  it('links each Space to the Spaces page by id', () => {
    renderSpaces([{ space_id: 'a b', name: 'Payroll', added_at: '' }]);
    expect(screen.getByRole('link', { name: 'Payroll' })).toHaveAttribute(
      'href',
      '/spaces?space=a%20b',
    );
  });

  it('removes a Space and reports a failure', () => {
    renderSpaces([{ space_id: 's1', name: 'Payroll', added_at: '' }]);
    fireEvent.click(screen.getByRole('button', { name: 'com_ankl_project_space_remove:Payroll' }));
    expect(mockMutate).toHaveBeenCalledWith(
      { projectId: 'p1', space_id: 's1' },
      expect.objectContaining({ onError: expect.any(Function) }),
    );
    mockMutate.mock.calls[0][1].onError();
    expect(mockShowToast).toHaveBeenCalledWith(expect.objectContaining({ status: 'error' }));
  });
});
