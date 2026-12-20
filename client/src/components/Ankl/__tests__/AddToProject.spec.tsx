import { render } from '@testing-library/react';
import AddToProject from '../AddToProject';

type Item = { id: string; label: string; disabled?: boolean; onClick?: () => void };

const mockMutate = jest.fn();
const mockShowToast = jest.fn();
let mockQuery: { data?: unknown; isLoading: boolean; isError: boolean };
let mockItems: Item[] = [];

jest.mock('@ariakit/react', () => ({
  MenuButton: ({ children }: { children: React.ReactNode }) => <button>{children}</button>,
}));
jest.mock('@librechat/client', () => ({
  Button: () => null,
  DropdownPopup: ({ items, trigger }: { items: Item[]; trigger: React.ReactNode }) => {
    mockItems = items;
    return <>{trigger}</>;
  },
  useToastContext: () => ({ showToast: mockShowToast }),
}));
jest.mock('~/data-provider', () => ({
  useProjectsInfiniteQuery: () => mockQuery,
  useAddProjectSpaceMutation: () => ({ mutate: mockMutate, isLoading: false }),
}));
jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string, vars?: Record<string, string>) =>
    vars ? `${key}:${Object.values(vars).join(',')}` : key,
}));

const pages = (projects: unknown[]) => ({ pages: [{ projects }] });

describe('AddToProject', () => {
  beforeEach(() => {
    mockMutate.mockReset();
    mockShowToast.mockReset();
  });

  it('shows loading, error and empty as disabled items', () => {
    mockQuery = { isLoading: true, isError: false };
    render(<AddToProject spaceId="s1" name="Payroll" />);
    expect(mockItems).toEqual([expect.objectContaining({ id: 'loading', disabled: true })]);

    mockQuery = { isLoading: false, isError: true };
    render(<AddToProject spaceId="s1" name="Payroll" />);
    expect(mockItems).toEqual([expect.objectContaining({ id: 'error', disabled: true })]);

    mockQuery = { data: pages([]), isLoading: false, isError: false };
    render(<AddToProject spaceId="s1" name="Payroll" />);
    expect(mockItems).toEqual([expect.objectContaining({ id: 'empty', disabled: true })]);
  });

  it('adds the Space to a project and marks projects that already have it', () => {
    mockQuery = {
      data: pages([
        { _id: 'p1', name: 'Board', spaces: [] },
        { _id: 'p2', name: 'Ops', spaces: [{ space_id: 's1', name: 'Payroll', added_at: '' }] },
      ]),
      isLoading: false,
      isError: false,
    };
    render(<AddToProject spaceId="s1" name="Payroll" />);
    expect(mockItems[1]).toMatchObject({
      label: 'com_ankl_add_to_project_added:Ops',
      disabled: true,
    });

    mockItems[0].onClick?.();
    expect(mockMutate).toHaveBeenCalledWith(
      { projectId: 'p1', space_id: 's1', name: 'Payroll' },
      expect.any(Object),
    );
    mockMutate.mock.calls[0][1].onSuccess();
    expect(mockShowToast).toHaveBeenCalledWith({
      status: 'success',
      message: 'com_ankl_add_to_project_success:Board',
    });
  });
});
