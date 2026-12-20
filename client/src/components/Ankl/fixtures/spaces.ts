/**
 * [ANKL overlay] Mock fixtures for the Spaces surface.
 *
 * Presentational fixture data only — there are NO live calls, NO business logic,
 * and NO real numbers here. Every value below is clearly synthetic, matching the
 * founder-approved Space Object Contract (ankl_bos/contracts/space-object.md,
 * v1.x). The shapes mirror what the server would return so the view can render a
 * faithful placeholder without inventing its own schema.
 *
 * V1 runtime constraints honoured by every fixture below:
 *   - exactly one widget per Space
 *   - sharing === 'owner_only'
 *   - refresh === 'on_open'
 *   - authorization === 'viewer' (the widget re-runs as whoever opens the Space)
 *
 * `mockSeries` is an ANKL-side fixture only: it stands in for a server-shaped
 * result series so the placeholder chart has something to draw. It is NOT part of
 * the Space schema — a real Space never stores numbers (Build Rule: numbers flow
 * by reference, never inside a Space).
 */

/** One panel in a Space. V1 Spaces contain exactly one Widget. */
export interface Widget {
  widget_id: string;
  type: 'query_chart' | 'reference_panel';
  /** For query_chart: the declarative query that re-runs as the viewer. */
  query_spec?: {
    metric_id: string;
    dimensions: string[];
    filters: Record<string, unknown>;
    period: string;
  };
  /** For reference_panel: the Company Knowledge topic to surface. */
  reference_spec?: {
    topic: string;
    as_of: string;
  };
  /** For query_chart: one of the approved chart types. */
  chart_type?: string;
  /** V1: always 're-runs query when Space is opened'. */
  refresh: 'on_open';
  /** V1: the widget re-runs as whoever opens the Space. */
  authorization: 'viewer';
}

/** One step of a composed Space (BOS `save_composition`), e.g. query → render. */
export interface SpaceStep {
  step_id: string;
  primitive: string;
  params: Record<string, unknown>;
}

/** A persistent, declarative composition that re-runs for whoever opens it. */
export interface Space {
  id: string;
  version: number;
  owner_id: string;
  firm_id: string;
  company_id: string;
  widgets: Widget[];
  /** Composed Spaces carry steps and an empty `widgets` list. */
  steps?: SpaceStep[];
  sharing: 'owner_only';
  created_at: string;
  updated_at: string;
  /** Display label for the Spaces list (not a server field used for logic). */
  name: string;
}

/** A single point in a fixture-only, server-shaped result series. */
export interface MockSeriesPoint {
  label: string;
  value: number;
}

/**
 * Fixture-only, server-shaped result series for the Spaces whose widget is a
 * `query_chart`. Keyed by widget_id. These numbers are synthetic placeholders so
 * the view can draw a chart; a real Space never carries numbers.
 */
export const mockSeries: Record<string, MockSeriesPoint[]> = {
  'wdg-payroll-total-by-dept': [
    { label: 'Investment Banking', value: 1_842_500 },
    { label: 'Wealth Management', value: 1_310_200 },
    { label: 'Trading & Markets', value: 1_087_900 },
    { label: 'Compliance & Risk', value: 642_300 },
    { label: 'Operations', value: 518_750 },
    { label: 'Corporate / G&A', value: 471_400 },
  ],
  'wdg-headcount-by-quarter': [
    { label: 'Q1', value: 88 },
    { label: 'Q2', value: 92 },
    { label: 'Q3', value: 97 },
    { label: 'Q4', value: 100 },
  ],
};

/**
 * ~3 mock Spaces for the financial-services synthetic company. Each honours the
 * V1 constraints: exactly one widget, owner_only sharing, on_open refresh.
 */
export const MOCK_SPACES: Space[] = [
  {
    id: 'space-7f3a1c9e',
    version: 3,
    owner_id: 'user-owner-ava',
    firm_id: 'firm-ankl-demo',
    company_id: 'company-northgate-financial',
    name: 'Payroll by Department',
    sharing: 'owner_only',
    created_at: '2026-10-02T15:12:00Z',
    updated_at: '2026-11-21T09:40:00Z',
    widgets: [
      {
        widget_id: 'wdg-payroll-total-by-dept',
        type: 'query_chart',
        query_spec: {
          metric_id: 'payroll_total',
          dimensions: ['department'],
          filters: { pay_period: 'latest', employment_status: 'active' },
          period: '2026-11',
        },
        chart_type: 'bar',
        refresh: 'on_open',
        authorization: 'viewer',
      },
    ],
  },
  {
    id: 'space-2b84d05a',
    version: 1,
    owner_id: 'user-owner-ava',
    firm_id: 'firm-ankl-demo',
    company_id: 'company-northgate-financial',
    name: 'Headcount Trend',
    sharing: 'owner_only',
    created_at: '2026-11-05T18:30:00Z',
    updated_at: '2026-11-18T14:05:00Z',
    widgets: [
      {
        widget_id: 'wdg-headcount-by-quarter',
        type: 'query_chart',
        query_spec: {
          metric_id: 'active_headcount',
          dimensions: ['quarter'],
          filters: { fiscal_year: 2026 },
          period: '2026',
        },
        chart_type: 'bar',
        refresh: 'on_open',
        authorization: 'viewer',
      },
    ],
  },
  {
    id: 'space-c91e67b2',
    version: 2,
    owner_id: 'user-owner-ava',
    firm_id: 'firm-ankl-demo',
    company_id: 'company-northgate-financial',
    name: 'PTO Policy Reference',
    sharing: 'owner_only',
    created_at: '2026-09-28T11:00:00Z',
    updated_at: '2026-11-12T16:22:00Z',
    widgets: [
      {
        widget_id: 'wdg-pto-policy-panel',
        type: 'reference_panel',
        reference_spec: {
          topic: 'pto_policy',
          as_of: '2026-11-01',
        },
        refresh: 'on_open',
        authorization: 'viewer',
      },
    ],
  },
];
