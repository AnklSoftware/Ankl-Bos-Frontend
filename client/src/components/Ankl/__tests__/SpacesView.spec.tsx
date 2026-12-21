import { render, screen } from '@testing-library/react';
import type { Space } from '../fixtures/spaces';
import { displayWidgets } from '../fixtures/steps';
import SpacesView from '../SpacesView';

const base = {
  version: 1,
  owner_id: 'o',
  firm_id: 'f',
  company_id: 'c',
  sharing: 'owner_only',
  created_at: '2026-01-01',
  updated_at: '2026-01-01',
} as const;

const mockGetSpaces = jest.fn();
const mockRender = jest.fn();

jest.mock('../api/anklClient', () => ({
  ...jest.requireActual('../api/anklClient'),
  ANKL_LIVE: true,
  getSpaces: () => mockGetSpaces(),
  renderSpace: (...args: unknown[]) => mockRender(...args),
}));
let mockParams = new URLSearchParams();
let mockPages: { data?: unknown; isLoading: boolean } = {
  data: { pages: [] },
  isLoading: false,
};

jest.mock('../AddToProject', () => () => null);
jest.mock('../Page/List', () => () => null);
jest.mock('../Page/Pane', () => ({ pageId }: { pageId: string }) => (
  <div data-testid="page-pane">{pageId}</div>
));
jest.mock('~/data-provider', () => ({
  usePagesQuery: () => mockPages,
}));
jest.mock('react-router-dom', () => ({
  useSearchParams: () => [mockParams, jest.fn()],
}));
jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string) => key,
}));

const composed: Space = {
  ...base,
  id: 's1',
  name: 'Composed',
  widgets: [],
  steps: [
    { step_id: 'q', primitive: 'query', params: { metric_id: 'revenue', dimensions: ['region'] } },
    { step_id: 'r', primitive: 'render', params: { chart_type: 'line' } },
  ],
};

describe('displayWidgets', () => {
  it('derives a chart widget from the render step when widgets is empty', () => {
    const [w] = displayWidgets(composed);
    expect(w.chart_type).toBe('line');
    expect(w.query_spec?.metric_id).toBe('revenue');
  });

  it('is empty with neither widgets nor steps', () => {
    expect(displayWidgets({ ...composed, steps: [] })).toEqual([]);
  });
});

describe('SpacesView (live)', () => {
  beforeEach(() => {
    mockParams = new URLSearchParams();
    mockPages = { data: { pages: [] }, isLoading: false };
    mockRender.mockReset().mockResolvedValue({ html: '<b>chart</b>' });
  });

  it('renders a composed Space with the step chart type', async () => {
    mockGetSpaces.mockResolvedValue([composed]);
    render(<SpacesView />);
    expect(await screen.findByTitle('com_ankl_spaces_chart_title')).toBeTruthy();
    expect(mockRender).toHaveBeenCalledWith('s1', 'line');
  });

  it('shows the empty state when a Space has no widgets or steps', async () => {
    mockGetSpaces.mockResolvedValue([{ ...composed, steps: undefined }]);
    render(<SpacesView />);
    expect(await screen.findByText('com_ankl_spaces_no_content')).toBeTruthy();
    expect(mockRender).not.toHaveBeenCalled();
  });

  it('renders a ?space id missing from the viewer list instead of the first Space', async () => {
    mockParams = new URLSearchParams('space=shared-1');
    mockGetSpaces.mockResolvedValue([composed]);
    render(<SpacesView />);
    expect(await screen.findByTitle('com_ankl_spaces_chart_title')).toBeTruthy();
    expect(mockRender).toHaveBeenCalledWith('shared-1', '');
    expect(mockRender).not.toHaveBeenCalledWith('s1', expect.anything());
  });

  it('opens the ?page deep link in the pane', async () => {
    mockParams = new URLSearchParams('page=p9');
    mockGetSpaces.mockResolvedValue([composed]);
    render(<SpacesView />);
    expect((await screen.findByTestId('page-pane')).textContent).toBe('p9');
    expect(mockRender).not.toHaveBeenCalled();
  });

  it('opens the first saved page when nothing is selected', async () => {
    mockPages = {
      data: { pages: [{ pageId: 'p1', title: 'A', createdAt: '', updatedAt: '' }] },
      isLoading: false,
    };
    mockGetSpaces.mockResolvedValue([composed]);
    render(<SpacesView />);
    expect((await screen.findByTestId('page-pane')).textContent).toBe('p1');
  });
});
