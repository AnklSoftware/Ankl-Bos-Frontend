import { fireEvent, render, screen } from '@testing-library/react';
import type { Artifact } from '~/common';
import SaveAsSpace from '../SaveAsSpace';

const mockMutate = jest.fn();
const mockNavigate = jest.fn();
const mockShowToast = jest.fn();
const mockDownload = jest.fn();
let mockLoading = false;

jest.mock('@librechat/client', () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
  Spinner: () => <span data-testid="spinner" />,
  useToastContext: () => ({ showToast: mockShowToast }),
}));
jest.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate }));
jest.mock('~/data-provider', () => ({
  useCreatePageMutation: () => ({ mutate: mockMutate, isLoading: mockLoading }),
}));
jest.mock('~/Providers/EditorContext', () => ({ useArtifactCode: () => undefined }));
jest.mock('~/components/Ankl/Page/document', () => ({
  downloadPage: (...args: unknown[]) => mockDownload(...args),
}));
jest.mock('~/hooks', () => ({ useLocalize: () => (key: string) => key }));

const artifact: Artifact = {
  id: 'a1',
  type: 'text/html',
  title: 'Q4 Revenue',
  content: '<h1>Q4</h1>',
  messageId: 'm1',
  lastUpdateTime: 1,
};

describe('SaveAsSpace', () => {
  beforeEach(() => {
    mockMutate.mockReset();
    mockNavigate.mockReset();
    mockShowToast.mockReset();
    mockDownload.mockReset();
    mockLoading = false;
  });

  it('saves the artifact as a page and then opens it in Spaces', () => {
    mockMutate.mockImplementation(
      (_payload, opts: { onSuccess: (p: { pageId: string }) => void }) =>
        opts.onSuccess({ pageId: 'p 1' }),
    );
    render(<SaveAsSpace artifact={artifact} conversationId="c1" />);

    fireEvent.click(screen.getByLabelText('com_ankl_dashboard_save_label'));
    expect(mockMutate).toHaveBeenCalledWith(
      { title: 'Q4 Revenue', html: '<h1>Q4</h1>', conversationId: 'c1', messageId: 'm1' },
      expect.any(Object),
    );
    expect(mockShowToast).toHaveBeenCalledWith(expect.objectContaining({ status: 'success' }));

    fireEvent.click(screen.getByText('com_ankl_page_open'));
    expect(mockNavigate).toHaveBeenCalledWith('/spaces?page=p%201');
  });

  it('omits the placeholder id of an unsaved conversation and reports failure', () => {
    mockMutate.mockImplementation((_payload, opts: { onError: () => void }) => opts.onError());
    render(<SaveAsSpace artifact={artifact} conversationId="new" />);
    fireEvent.click(screen.getByLabelText('com_ankl_dashboard_save_label'));
    expect(mockMutate.mock.calls[0][0]).not.toHaveProperty('conversationId');
    expect(mockShowToast).toHaveBeenCalledWith(expect.objectContaining({ status: 'error' }));
    expect(screen.queryByText('com_ankl_page_open')).toBeNull();
  });

  it('shows progress while saving', () => {
    mockLoading = true;
    render(<SaveAsSpace artifact={artifact} />);
    const button = screen.getByLabelText('com_ankl_dashboard_save_label') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.getByTestId('spinner')).toBeTruthy();
  });

  it('downloads the artifact as a page', () => {
    render(<SaveAsSpace artifact={artifact} />);
    fireEvent.click(screen.getByLabelText('com_ankl_page_download_label'));
    expect(mockDownload).toHaveBeenCalledWith('Q4 Revenue', '<h1>Q4</h1>');
  });
});
