/**
 * [ANKL overlay] Mock fixtures for the Ideas surface.
 *
 * Presentational fixture data only — there are NO live calls, NO business logic,
 * and NO numbers here. The shape mirrors the founder-approved content source of
 * record (ankl_bos/src/ankl_bos/core/data/suggested_questions.json, keyed by role;
 * source doc: docs/suggested-questions.md), so the view can render a faithful
 * placeholder without inventing its own schema.
 *
 * Role-scoping rule honoured below (hard rule from the source): each role sees
 * ONLY its own set, and every question stays within that role's authorization.
 * In particular, manager and employee sets contain NO payroll and NO company-wide
 * items — their scope is limited to the manager's own team, or the employee's own
 * data and published policy.
 *
 * In the real shell the role comes from the signed token, never from a tool
 * argument. Here all roles are bundled so the preview toggle can show each set.
 */

/** One founder-approved starter question for a role. */
export interface SuggestedQuestion {
  /** The question text, shown to the user as a starter. */
  question: string;
  /** Golden question IDs this maps to (e.g. "1".."5", "W" for the workflow). */
  golden_questions: string[];
  /** Tools the answer would use (query, lookup_reference, render_dashboard, …). */
  tools: string[];
  /** Human-readable authorization scope for this question. */
  scope: string;
}

/** The full content set, keyed by role. Each role sees only roles[role]. */
export interface SuggestedQuestions {
  /** Content version (matches the source JSON). */
  version: string;
  /** role -> that role's starter questions. */
  roles: Record<string, SuggestedQuestion[]>;
}

/**
 * MOCK content, copied faithfully from the founder-approved source JSON (v1.0).
 * Covers admin, analyst, manager, employee. Manager/employee carry no payroll or
 * company-wide items by design.
 */
export const MOCK_IDEAS: SuggestedQuestions = {
  version: '1.0',
  roles: {
    admin: [
      {
        question: 'How much has our payroll changed in the last three months?',
        golden_questions: ['1'],
        tools: ['query', 'render_dashboard'],
        scope: 'Company-wide aggregates by pay period or month',
      },
      {
        question: 'Show me the differences in our payroll this week—what changed and why?',
        golden_questions: ['W'],
        tools: ['file_upload', 'query', 'render_dashboard'],
        scope: 'Exceptions and driver analysis on pending payroll',
      },
      {
        question:
          "What is our time-off picture this year—how much have people taken and what's being requested?",
        golden_questions: ['2', '3'],
        tools: ['query', 'render_dashboard'],
        scope: 'Company-wide; can see identifiers, aggregate amounts, and request details',
      },
      {
        question: 'What policies are we running on—PTO, carryover, everything approved?',
        golden_questions: ['4'],
        tools: ['lookup_reference'],
        scope: 'All approved company knowledge, with effective dates and audience',
      },
      {
        question: 'Let me save a dashboard of our key metrics so I can re-run it each month.',
        golden_questions: [],
        tools: ['save_space'],
        scope: 'Can create shared Spaces for the tenant',
      },
    ],
    analyst: [
      {
        question: 'Walk me through payroll for the last quarter—what has changed month to month?',
        golden_questions: ['1'],
        tools: ['query', 'render_dashboard'],
        scope: 'Company-wide; identifiers masked; pay data unmasked',
      },
      {
        question: 'I have a pending payroll file—what should I check before I approve it?',
        golden_questions: ['W'],
        tools: ['file_upload', 'query'],
        scope: 'Compare to recent periods; flag unusual items for approval',
      },
      {
        question: 'Show me how time off has trended—taken vs. requested.',
        golden_questions: ['2'],
        tools: ['query', 'render_dashboard'],
        scope: 'Company-wide aggregates by time-off type and month; mask identifiers unless granted',
      },
      {
        question: 'What PTO requests are pending across the company?',
        golden_questions: ['3'],
        tools: ['query'],
        scope: 'Pending requests (count, type, distribution); identifiers masked by default',
      },
      {
        question: 'Save a dashboard I can open each pay cycle to review our payroll trends.',
        golden_questions: [],
        tools: ['save_space'],
        scope: "Personal Spaces scoped to analyst's work flow",
      },
    ],
    // Manager set: scoped to the manager's own team. No payroll, no company-wide items.
    manager: [
      {
        question: 'Who on my team has time off coming up, and what have they already taken this year?',
        golden_questions: ['2'],
        tools: ['query'],
        scope: 'Team members only; identifiers visible; approved time off',
      },
      {
        question: 'What PTO requests from my team are still pending?',
        golden_questions: ['3'],
        tools: ['query'],
        scope: "Team members' pending requests; dates, type, reason if provided",
      },
      {
        question: 'Save a view of my team’s time off so I can check it regularly.',
        golden_questions: [],
        tools: ['save_space'],
        scope: "Personal Space scoped to manager's team",
      },
    ],
    // Employee set: scoped to the employee's own data + published policy. No payroll, no company-wide items.
    employee: [
      {
        question: "How many PTO days do I have left this year, and what's our carryover policy?",
        golden_questions: ['4', '5'],
        tools: ['query', 'lookup_reference'],
        scope: 'Own balance and published policy; effective date cited',
      },
      {
        question: 'How many days can I carry over into next year?',
        golden_questions: ['5'],
        tools: ['query', 'lookup_reference'],
        scope: 'Own balance + approved cap; policy version and effective date cited',
      },
      {
        question: 'What is our company PTO policy?',
        golden_questions: ['4'],
        tools: ['lookup_reference'],
        scope: "Approved policy versions applicable to employee's audience; effective dates cited",
      },
    ],
  },
};
