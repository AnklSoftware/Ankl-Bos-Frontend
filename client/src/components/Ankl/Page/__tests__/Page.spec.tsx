import { fireEvent, render, screen } from '@testing-library/react';
import List from '../List';
import Pane from '../Pane';

type Query = { data?: unknown; isLoading: boolean; isError: boolean; refetch?: () => void };

const mockUpdate = jest.fn();
const mockDelete = jest.fn();
const mockShowToast = jest.fn();
let mockPages: Query;
let mockPage: Query;

jest.mock('@librechat/client', () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
  Spinner: () => null,
  OGDialog: ({ children, open }: { children: React.ReactNode; open: boolean }) => (
    <div data-open={open}>{children}</div>
  ),
  OGDialogTemplate: ({
    selection,
  }: {
    selection: { selectHandler: () => void; selectText: React.ReactNode };
  }) => <button aria-label="confirm-delete" onClick={selection.selectHandler} />,
  useToastContext: () => ({ showToast: mockShowToast }),
}));
jest.mock('~/data-provider', () => ({
  usePagesQuery: () => mockPages,
  usePageQuery: () => mockPage,
  useUpdatePageMutation: () => ({ mutate: mockUpdate, isLoading: false }),
  useDeletePageMutation: () => ({ mutate: mockDelete, isLoading: false }),
}));
jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string) => key,
}));

const summary = {
  pageId: 'p1',
  title: 'Q4 Revenue',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-02T00:00:00Z',
};

describe('Page List', () => {
  beforeEach(() => {
    mockUpdate.mockReset();
    mockDelete.mockReset();
    mockShowToast.mockReset();
  });

  it('shows loading, error and empty states', () => {
    mockPages = { isLoading: true, isError: false };
    const { rerender } = render(
      <List selected={null} onSelect={jest.fn()} onDeleted={jest.fn()} />,
    );
    expect(screen.getByRole('status').textContent).toContain('com_ankl_page_loading');

    const refetch = jest.fn();
    mockPages = { isLoading: false, isError: true, refetch };
    rerender(<List selected={null} onSelect={jest.fn()} onDeleted={jest.fn()} />);
    expect(screen.getByRole('alert').textContent).toContain('com_ankl_page_load_error');
    fireEvent.click(screen.getByText('com_ui_retry'));
    expect(refetch).toHaveBeenCalled();

    mockPages = { data: { pages: [] }, isLoading: false, isError: false };
    rerender(<List selected={null} onSelect={jest.fn()} onDeleted={jest.fn()} />);
    expect(screen.getByText('com_ankl_page_empty_hint')).toBeTruthy();
  });

  it('selects, renames and deletes a page', () => {
    mockPages = { data: { pages: [summary] }, isLoading: false, isError: false };
    const onSelect = jest.fn();
    const onDeleted = jest.fn();
    render(<List selected="p1" onSelect={onSelect} onDeleted={onDeleted} />);

    const row = screen.getByText('Q4 Revenue').closest('button') as HTMLButtonElement;
    expect(row.getAttribute('aria-current')).toBe('page');
    fireEvent.click(row);
    expect(onSelect).toHaveBeenCalledWith('p1');

    fireEvent.click(screen.getByLabelText('com_ankl_page_rename'));
    const input = screen.getByLabelText('com_ankl_page_rename_label');
    fireEvent.change(input, { target: { value: '  Q4 Final ' } });
    fireEvent.submit(input.closest('form') as HTMLFormElement);
    expect(mockUpdate).toHaveBeenCalledWith(
      { pageId: 'p1', title: 'Q4 Final' },
      expect.any(Object),
    );

    mockDelete.mockImplementation((_id: string, opts: { onSuccess: () => void }) =>
      opts.onSuccess(),
    );
    fireEvent.click(screen.getByLabelText('confirm-delete'));
    expect(mockDelete).toHaveBeenCalledWith('p1', expect.any(Object));
    expect(onDeleted).toHaveBeenCalled();
  });

  it('cancels a rename on Escape without saving', () => {
    mockPages = { data: { pages: [summary] }, isLoading: false, isError: false };
    render(<List selected={null} onSelect={jest.fn()} onDeleted={jest.fn()} />);
    fireEvent.click(screen.getByLabelText('com_ankl_page_rename'));
    const input = screen.getByLabelText('com_ankl_page_rename_label');
    fireEvent.change(input, { target: { value: 'Other' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByLabelText('com_ankl_page_rename_label')).toBeNull();
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});

describe('Page Pane', () => {
  it('shows loading and error states', () => {
    mockPage = { isLoading: true, isError: false };
    const onClose = jest.fn();
    const { rerender } = render(<Pane pageId="p1" onClose={onClose} />);
    expect(screen.getByRole('status').textContent).toContain('com_ankl_page_opening');

    mockPage = { isLoading: false, isError: true, refetch: jest.fn() };
    rerender(<Pane pageId="p1" onClose={onClose} />);
    expect(screen.getByRole('alert').textContent).toContain('com_ankl_page_open_error');
    fireEvent.click(screen.getByText('com_ankl_page_close'));
    expect(onClose).toHaveBeenCalled();
  });

  it('renders the page in a sandboxed, network-blocked frame', () => {
    mockPage = {
      data: { ...summary, html: '<h1>Revenue</h1>' },
      isLoading: false,
      isError: false,
    };
    render(<Pane pageId="p1" onClose={jest.fn()} />);
    expect(screen.getByRole('heading', { name: 'Q4 Revenue' })).toBeTruthy();
    const frame = screen.getByTitle('Q4 Revenue') as HTMLIFrameElement;
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts');
    expect(frame.getAttribute('srcdoc')).toContain("default-src 'none'");
    expect(frame.getAttribute('srcdoc')).toContain('<h1>Revenue</h1>');
    expect(screen.getByLabelText('com_ankl_page_download_label')).toBeTruthy();
    expect(screen.getByLabelText('com_ankl_page_print_label')).toBeTruthy();
  });
});
