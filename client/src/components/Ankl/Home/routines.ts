/**
 * [ANKL] "My routines" — author + customize a scheduled prompt/agent, run it now.
 *
 * WHY THIS SHAPE: the ANKL BFF (`/api/ankl/*`) is strictly READ-ONLY. Persisting a
 * routine is a WRITE and must go through `save_space` (an MCP tool), which the
 * orchestrator calls on the user's behalf — never a direct HTTP POST from the shell
 * (Build Rule 4: no business logic in the shell; Build Rule 12: the BFF is read-only).
 *
 * So a routine here is authored client-side and persisted two ways:
 *   1. a local DRAFT (localStorage) so the small authoring UI survives reloads — this
 *      is UI state only, never the system of record, never numbers;
 *   2. the real save: we compose a plain-language instruction and launch it in chat
 *      with `submit=true`, so BOS calls `save_space(query_spec/chart_spec/steps,
 *      schedule=…)` under the viewer's auth. "Run now" launches the routine's prompt
 *      directly (no schedule write) so the user sees today's result immediately.
 *
 * Automatic daily EXECUTION is Phase-2 (the live scheduled runner, Build Rule 11). v1
 * only authors + customizes + runs-on-demand and shows the cadence label.
 */

/** Cadence options the authoring UI offers. `once` = no recurring schedule. */
export type RoutineCadence = 'daily' | 'weekly' | 'monthly' | 'once';

/** A user-authored routine draft (UI/local state only — not the system of record). */
export interface RoutineDraft {
  /** Local id for list keys + edit/remove. Not a server id. */
  id: string;
  /** Human label the user gives the routine. */
  title: string;
  /** The prompt/instruction BOS runs (e.g. "Summarize payroll changes this week"). */
  prompt: string;
  /** Optional acting specialist (brief id: payroll/hr/finance/recruiting/chief-of-staff). */
  agentId?: string;
  /** How often it should run once scheduling is enabled. */
  cadence: RoutineCadence;
  /** Author timestamp (UTC ISO), for display only. */
  createdAt: string;
}

const STORAGE_KEY = 'ankl.home.routines.v1';

/** Human cadence label, with the Phase-2 caveat for recurring cadences. */
export function cadenceLabel(cadence: RoutineCadence): string {
  switch (cadence) {
    case 'daily':
      return 'Daily — runs automatically once scheduling is enabled';
    case 'weekly':
      return 'Weekly — runs automatically once scheduling is enabled';
    case 'monthly':
      return 'Monthly — runs automatically once scheduling is enabled';
    case 'once':
    default:
      return 'Runs only when you choose Run now';
  }
}

/** Map a cadence to the `schedule` value save_space stores (null for one-off). */
export function cadenceToSchedule(cadence: RoutineCadence): string | null {
  return cadence === 'once' ? null : cadence;
}

/** Load the local routine drafts (safe against malformed/absent storage). */
export function loadRoutines(): RoutineDraft[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as RoutineDraft[]) : [];
  } catch {
    return [];
  }
}

/** Persist the local routine drafts (UI state only). */
export function saveRoutines(routines: RoutineDraft[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(routines));
  } catch {
    /* localStorage can be unavailable (private mode); the draft just won't persist. */
  }
}

/**
 * Compose the natural-language instruction that asks BOS to SAVE the routine as a
 * scheduled Space via `save_space`. The orchestrator authors the query_spec/chart_spec
 * (or steps) from the prompt and attaches the schedule; the shell never builds specs
 * or numbers itself.
 */
export function composeSaveInstruction(routine: RoutineDraft): string {
  const schedule = cadenceToSchedule(routine.cadence);
  const cadenceText = schedule
    ? `a ${schedule} schedule`
    : 'no recurring schedule (run on demand only)';
  return [
    `Save this as a reusable Space named "${routine.title}" with ${cadenceText}.`,
    `When it runs, do the following: ${routine.prompt}`,
    `Use save_space with the appropriate query_spec/chart_spec (or steps) and set its schedule accordingly.`,
    `Do not invent any numbers — compute them with the approved metrics when the Space is opened or run.`,
  ].join(' ');
}

/** The "Run now" prompt: just run the routine's instruction and show the result. */
export function composeRunNowPrompt(routine: RoutineDraft): string {
  return routine.prompt;
}
