/**
 * [ANKL overlay] Mock fixtures for the Activity ("How BOS got this") surface.
 *
 * Presentational fixture data only — there are NO live calls, NO business logic,
 * and NO real numbers here. The shapes below match the founder-approved Audit
 * Event Contract, "## Activity record" section (ankl_bos/contracts/audit-event.md,
 * decision D1, approved 2026-11-29).
 *
 * An ActivityRecord is a per-request, read-only PROJECTION of the audit events of
 * a single request (one trace_id). It is self-scoped (a user sees only their own
 * activity) and never holds numbers passed from the model. Accordingly, every
 * `summary` below is already scrubbed prose: NO raw payroll values, NO PII, NO
 * secrets. A value that the caller may not see surfaces only as the data state
 * "restricted", never as a number — and "missing" is a state, never a zero.
 */

/**
 * The six possible states for any value the engine touches. These are states, not
 * numbers: `missing` is never `zero`, and `restricted` is a masked value the
 * caller is not authorized to see — never the value itself.
 */
export const DATA_STATES = [
  'present',
  'zero',
  'missing',
  'stale',
  'partial',
  'restricted',
] as const;

export type DataState = (typeof DATA_STATES)[number];

/**
 * One step in the trail, projected from a single audit event (in trace_id order
 * by timestamp, following parent_event_id for nesting). No field carries a number
 * passed from the model.
 */
export interface ActivityStep {
  /** 1-based order within the trace. */
  sequence: number;
  /** The tool / event type, e.g. "query", "lookup_reference", "sync". */
  step_type: string;
  /** Already scrubbed of raw payroll data, PII, and secrets. */
  summary: string;
  /** States encountered; present/zero/missing/stale/partial/restricted. */
  data_states: DataState[];
  /** Versioned metric contract used, if any. */
  metric_version?: string | null;
  /** Reference version used, if any. */
  reference_version?: string | null;
  /** Source sync time for data touched in this step, if any. */
  sync_time?: string | null;
  /** Per-step result. */
  outcome: string;
  /** When the step was recorded (UTC ISO). */
  timestamp: string;
  /** For nested/delegated steps: the parent step's sequence. */
  parent_sequence?: number | null;
  /**
   * [ANKL] The specialist that acted on this step — provenance from the audit
   * trail (`GET /api/ankl/activity/{trace_id}`). The server may return either
   * `agent_id` (the brief id, e.g. "payroll") or a richer `acting_agent` object;
   * we accept both so the Activity view can show a "who did this" chip per step.
   * Presentational only — never a number, never a source of authorization.
   */
  agent_id?: string | null;
  agent_version?: string | null;
  acting_agent?: {
    id?: string | null;
    name?: string | null;
    role?: string | null;
  } | null;
}

/**
 * A per-request, read-only view assembled on demand from the audit events of a
 * single request. Not stored as a new object; a pure projection, so the trail and
 * the admin audit log agree by construction.
 */
export interface ActivityRecord {
  /** The request this record describes; the assembly key. */
  trace_id: string;
  /** The requesting caller's own user_id (never taken from an argument). */
  user_id: string;
  /** Start of the request (earliest event timestamp), UTC ISO. */
  requested_at: string;
  /** End of the request (latest event timestamp), UTC ISO. */
  completed_at: string;
  /** completed_at − requested_at, in milliseconds. */
  duration_ms: number;
  /** Final outcome: "success", "partial", or "error" + code. */
  result: string;
  /** Ordered step list, one per contributing audit event. */
  steps: ActivityStep[];
}

/**
 * A realistic self-scoped trail for the request "how did payroll change?" — the
 * engine computed a trend, pulled the approved reference, synced one source, and
 * rendered a dashboard. Summaries are scrubbed prose; the only numbers that ever
 * reach the user come from the server by reference, never from this record.
 */
export const MOCK_ACTIVITY: ActivityRecord = {
  trace_id: 'trace-9c41e7b0-payroll-change',
  user_id: 'user-owner-ava',
  requested_at: '2026-11-21T09:40:12.000Z',
  completed_at: '2026-11-21T09:40:13.240Z',
  duration_ms: 1240,
  result: 'success',
  steps: [
    {
      sequence: 1,
      step_type: 'query',
      summary: 'Computed payroll_total for the last 3 pay periods, by department.',
      data_states: ['present', 'partial'],
      metric_version: 'payroll_total@2.1',
      reference_version: null,
      sync_time: null,
      outcome: 'success',
      timestamp: '2026-11-21T09:40:12.180Z',
      parent_sequence: null,
      agent_id: 'payroll',
      acting_agent: { id: 'payroll', name: 'Payroll Specialist', role: 'specialist' },
    },
    {
      sequence: 2,
      step_type: 'sync',
      summary: 'Refreshed the BambooHR connector before reading department assignments.',
      data_states: ['present', 'stale'],
      metric_version: null,
      reference_version: null,
      sync_time: '2026-11-21T06:00:00.000Z',
      outcome: 'success',
      timestamp: '2026-11-21T09:40:12.420Z',
      parent_sequence: 1,
      agent_id: 'hr',
      acting_agent: { id: 'hr', name: 'HR Specialist', role: 'specialist' },
    },
    {
      sequence: 3,
      step_type: 'query',
      summary:
        'Checked bonus accruals for the period; some employees have no bonus on file, and one department is pay-restricted for your role.',
      data_states: ['missing', 'restricted'],
      metric_version: 'payroll_total@2.1',
      reference_version: null,
      sync_time: null,
      outcome: 'partial',
      timestamp: '2026-11-21T09:40:12.680Z',
      parent_sequence: 1,
      agent_id: 'payroll',
      acting_agent: { id: 'payroll', name: 'Payroll Specialist', role: 'specialist' },
    },
    {
      sequence: 4,
      step_type: 'lookup_reference',
      summary: 'Pulled the approved pay-cycle policy to explain the period-over-period shift.',
      data_states: ['present'],
      metric_version: null,
      reference_version: 'pay_cycle_policy@2026-11-01',
      sync_time: null,
      outcome: 'success',
      timestamp: '2026-11-21T09:40:12.930Z',
      parent_sequence: null,
      agent_id: 'finance',
      acting_agent: { id: 'finance', name: 'Finance Specialist', role: 'specialist' },
    },
    {
      sequence: 5,
      step_type: 'render_dashboard',
      summary: 'Rendered the payroll-change trend; figures come from the server by reference.',
      data_states: ['present', 'partial'],
      metric_version: null,
      reference_version: null,
      sync_time: null,
      outcome: 'success',
      timestamp: '2026-11-21T09:40:13.200Z',
      parent_sequence: null,
      agent_id: 'chief-of-staff',
      acting_agent: { id: 'chief-of-staff', name: 'Chief of Staff', role: 'orchestrator' },
    },
  ],
};
