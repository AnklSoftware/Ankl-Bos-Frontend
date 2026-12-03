/**
 * [ANKL] Predefined shortcuts / wizards for the Home.
 *
 * v1 ships a few predefined guided flows; the "build your own wizard" authoring
 * surface is Phase-2 (see docs/superpowers/specs home-page-design → non-goals).
 * Each shortcut launches chat with the named specialist + a starter composition.
 * No business logic, no numbers — just a starter prompt handed to the orchestrator.
 */

/** One predefined, launchable shortcut. */
export interface HomeShortcut {
  id: string;
  /** Tile label. */
  title: string;
  /** One-line description of the guided flow. */
  description: string;
  /** Acting specialist (brief id) — see useHomeLaunch agentId TODO. */
  agentId?: string;
  /** Starter composition handed to the orchestrator. */
  prompt: string;
}

export const HOME_SHORTCUTS: HomeShortcut[] = [
  {
    id: 'hr-wizard',
    title: 'HR wizard',
    description: "Walk through your team's time off — taken, requested, and pending.",
    agentId: 'hr',
    prompt:
      "Act as the HR Specialist. Walk me through my team's time off this year: what's been taken, what's requested, and what's pending approval. Ask me anything you need to scope it to my team.",
  },
  {
    id: 'recruiting-wizard',
    title: 'Recruiting wizard',
    description: 'Review the hiring pipeline and open roles, step by step.',
    agentId: 'recruiting',
    prompt:
      'Act as the Recruiting Specialist. Help me review our hiring pipeline and open roles step by step. Start by asking which roles or teams I want to focus on.',
  },
  {
    id: 'payroll-preapproval',
    title: 'Payroll pre-approval',
    description: 'Check a pending payroll run before you approve it.',
    agentId: 'payroll',
    prompt:
      'Act as the Payroll Specialist. Help me pre-approve a pending payroll run: compare it to recent periods, flag anything unusual, and explain the drivers before I approve.',
  },
  {
    id: 'monthly-review',
    title: 'Monthly review',
    description: 'Pull together your key metrics for a monthly check-in.',
    agentId: 'chief-of-staff',
    prompt:
      'Act as my Chief of Staff. Pull together a monthly review of our key metrics (payroll, headcount, time off) and highlight what changed and why. Numbers come from approved metrics only.',
  },
];
