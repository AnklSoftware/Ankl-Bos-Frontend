import { render, screen, waitFor } from '@testing-library/react';
import type { Space } from '../fixtures/spaces';
import KpiSection, { isKpi } from '../Home/KpiTiles';
import { renderSpace } from '../api/anklClient';

jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string, vars?: Record<string, string>) =>
    vars ? `${key}:${vars.name}` : key,
}));
jest.mock('../api/anklClient', () => ({
  renderSpace: jest.fn(),
  useAsync: jest.requireActual('../api/anklClient').useAsync,
}));

const render_ = renderSpace as jest.Mock;

function space(id: string, chart: string, name = id): Space {
  return {
    id,
    name,
    version: 1,
    owner_id: 'u',
    firm_id: 'f',
    company_id: 'c',
    sharing: 'owner_only',
    created_at: '',
    updated_at: '',
    widgets: [
      {
        widget_id: `w-${id}`,
        type: 'query_chart',
        chart_type: chart,
        refresh: 'on_open',
        authorization: 'viewer',
      },
    ],
  };
}

describe('KpiSection', () => {
  beforeEach(() => render_.mockReset());

  it('renders nothing without KPI spaces', () => {
    const { container } = render(<KpiSection spaces={[space('a', 'bar')]} />);
    expect(container).toBeEmptyDOMElement();
    expect(render_).not.toHaveBeenCalled();
  });

  it('renders only kpi_card spaces, passing server HTML to a sandboxed iframe', async () => {
    render_.mockResolvedValue({ html: '<div class="kpi">42 ▲ 3</div>' });
    render(<KpiSection spaces={[space('k1', 'kpi_card', 'Revenue'), space('b1', 'bar')]} />);
    const frame = await screen.findByTitle('com_ankl_kpi_title:Revenue');
    expect(frame).toHaveAttribute('sandbox', '');
    expect(frame).toHaveAttribute('srcdoc', '<div class="kpi">42 ▲ 3</div>');
    expect(render_).toHaveBeenCalledTimes(1);
    expect(render_).toHaveBeenCalledWith('k1', 'kpi_card');
    expect(screen.getByText('com_ankl_kpi_heading')).toBeInTheDocument();
  });

  it('shows loading while the render is pending', () => {
    render_.mockReturnValue(new Promise(() => undefined));
    render(<KpiSection spaces={[space('k1', 'kpi_card')]} />);
    expect(screen.getByRole('status')).toHaveTextContent('com_ankl_kpi_loading');
  });

  it('shows an error on the failing tile only', async () => {
    render_.mockImplementation((id: string) =>
      id === 'bad' ? Promise.reject(new Error('boom')) : Promise.resolve({ html: '<b>1</b>' }),
    );
    render(<KpiSection spaces={[space('bad', 'kpi_card'), space('ok', 'kpi_card', 'Okay')]} />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('com_ankl_kpi_error'));
    expect(await screen.findByTitle('com_ankl_kpi_title:Okay')).toBeInTheDocument();
  });

  it('detects composed KPI Spaces by their render step', () => {
    const composed: Space = {
      ...space('k3', 'bar'),
      widgets: [],
      steps: [
        { step_id: 'kpi_q', primitive: 'query', params: { metric_id: 'm' } },
        { step_id: 'kpi_r', primitive: 'render', params: { chart_type: 'kpi_card' } },
      ],
    };
    expect(isKpi(composed)).toBe(true);
    expect(isKpi({ ...composed, steps: [] })).toBe(false);
  });
});
