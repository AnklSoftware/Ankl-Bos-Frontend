/**
 * [ANKL overlay] Mock fixtures for the Agents roster (Home surface).
 *
 * Presentational fixture data only — NO live calls, NO business logic, NO numbers.
 * The shapes mirror the founder-approved roster the server returns from
 * `GET /api/ankl/agents` (source of record: ankl_bos/data/agents/*.md, approved
 * briefs only). The `body` here is a short, synthetic one-liner — the real briefs
 * are loaded server-side into the orchestrator context; the Home never needs the
 * full operating instructions, only enough to label a tile.
 *
 * Role-scoping note: the real endpoint is self-scoped from the caller's token; this
 * fixture simply lists the full approved roster so the unauthenticated dev gallery
 * can render the roster faithfully.
 */
import type { AnklAgent } from '../api/anklClient';

/** The approved specialist roster, matching the seeded briefs in the core repo. */
export const MOCK_AGENTS: AnklAgent[] = [
  {
    id: 'chief-of-staff',
    name: 'Chief of Staff',
    role: 'orchestrator',
    version: '2',
    scope: {
      tools: ['query', 'lookup_reference', 'render_dashboard', 'save_space', 'list_spaces'],
      metrics: [],
      references: [],
    },
    body: 'Coordinates the specialists and composes cross-domain answers for you.',
  },
  {
    id: 'payroll',
    name: 'Payroll Specialist',
    role: 'specialist',
    version: '2',
    scope: { tools: ['query', 'render_dashboard'], metrics: ['payroll_gross_total', 'payroll_variance'], references: [] },
    body: 'Payroll totals, period-over-period variance, and pre-approval review.',
  },
  {
    id: 'finance',
    name: 'Finance Specialist',
    role: 'specialist',
    version: '2',
    scope: { tools: ['query', 'render_dashboard'], metrics: ['payroll_gross_total'], references: [] },
    body: 'Spend trends and finance-side views over approved metrics.',
  },
  {
    id: 'hr',
    name: 'HR Specialist',
    role: 'specialist',
    version: '2',
    scope: { tools: ['query', 'render_dashboard'], metrics: ['time_off_taken', 'pto_requests_summary'], references: [] },
    body: 'Time off taken vs. requested, PTO balances, and people views.',
  },
  {
    id: 'recruiting',
    name: 'Recruiting Specialist',
    role: 'specialist',
    version: '2',
    scope: { tools: ['query', 'lookup_reference'], metrics: [], references: [] },
    body: 'Hiring pipeline questions and recruiting policy lookups.',
  },
];
