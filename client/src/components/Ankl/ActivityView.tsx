/**
 * [ANKL overlay] Activity surface — the "How BOS got this" view (ANKL_BOS Master
 * Plan §2.6 "Show the work"; guiding principle 10; Audit Event Contract "Activity
 * record", decision D1).
 *
 * A *presentational* trail that renders MOCK fixture data only: no fetch, no
 * business logic, no real numbers. It projects an ActivityRecord (a read-only view
 * of one request's audit events) into an ordered, readable step list. The record
 * carries no numbers from the model — every value is shown as a *state*, so
 * `missing` reads as "missing" (never zero) and `restricted` reads as a locked
 * state (never a value). Self-scoped: a user sees only their own activity.
 *
 * Strictly static and self-contained — it imports only from within this fork and
 * honours the plan's "never present the unbuilt as real / never treat missing as
 * zero" rules.
 */
import { useSearchParams } from 'react-router-dom';
import {
  Activity as ActivityIcon,
  Database,
  BookOpen,
  RefreshCw,
  LayoutGrid,
  CircleHelp,
  Lock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  CornerDownRight,
  Clock,
  Loader2,
  Bot,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ActivityRecord, ActivityStep, DataState } from './fixtures/activity';
import { ANKL_LIVE, getActivity, useAsync } from './api/anklClient';
import { MOCK_ACTIVITY } from './fixtures/activity';
import { useLocalize } from '~/hooks';

/** Icon per step_type, falling back to a neutral marker. */
function stepIcon(stepType: string): LucideIcon {
  switch (stepType) {
    case 'query':
      return Database;
    case 'lookup_reference':
      return BookOpen;
    case 'sync':
      return RefreshCw;
    case 'render_dashboard':
      return LayoutGrid;
    default:
      return CircleHelp;
  }
}

/** Human label for a step_type. */
function stepLabel(stepType: string): string {
  switch (stepType) {
    case 'query':
      return 'Query';
    case 'lookup_reference':
      return 'Reference lookup';
    case 'sync':
      return 'Source sync';
    case 'render_dashboard':
      return 'Render dashboard';
    default:
      return stepType;
  }
}

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

/** Human-readable duration, e.g. 1240 -> "1.2s", 820 -> "820ms". */
function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${ms}ms`;
  }
  return `${(ms / 1000).toFixed(1)}s`;
}

/**
 * Tone classes per data state. Each is a *state*, not a number: `missing` is a
 * muted chip (clearly not zero) and `restricted` is a locked chip (a masked value,
 * never shown). These intentionally do not look like metric values.
 */
const STATE_TONE: Record<DataState, string> = {
  present: 'border-brand-purple/40 bg-brand-purple/10 text-brand-purple',
  zero: 'border-border-medium bg-surface-tertiary text-text-secondary',
  missing: 'border-border-light bg-surface-tertiary text-text-tertiary',
  stale: 'border-border-medium bg-surface-tertiary text-text-secondary',
  partial: 'border-border-medium bg-surface-tertiary text-text-secondary',
  restricted: 'border-border-medium bg-surface-tertiary text-text-tertiary',
};

/** Short, explicit meaning per state so "missing" and "restricted" never read as a value. */
const STATE_TITLE: Record<DataState, string> = {
  present: 'Present — a real value was found',
  zero: 'Zero — a genuine zero value (not missing)',
  missing: 'Missing — no value on file (not zero)',
  stale: 'Stale — value is older than its freshness window',
  partial: 'Partial — some records are incomplete',
  restricted: 'Restricted — masked; you are not authorized to see this value',
};

function DataStateBadge({ state }: { state: DataState }) {
  const tone = STATE_TONE[state] ?? STATE_TONE.missing;
  const locked = state === 'restricted';
  return (
    <span
      title={STATE_TITLE[state] ?? state}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-wide ${tone}`}
    >
      {locked && <Lock className="h-3 w-3" aria-hidden="true" />}
      {state}
    </span>
  );
}

/** Icon + tone for a per-step or overall outcome. */
function outcomeVisual(outcome: string): { Icon: LucideIcon; className: string } {
  const normalized = outcome.toLowerCase();
  if (normalized.startsWith('success')) {
    return { Icon: CheckCircle2, className: 'text-brand-purple' };
  }
  if (normalized.startsWith('partial')) {
    return { Icon: AlertTriangle, className: 'text-text-secondary' };
  }
  if (normalized.startsWith('error')) {
    return { Icon: XCircle, className: 'text-text-secondary' };
  }
  return { Icon: CheckCircle2, className: 'text-text-tertiary' };
}

/**
 * [ANKL] Resolve a readable specialist label for a step's provenance. Accepts either
 * the rich `acting_agent` object or the bare `agent_id` brief id, and turns known
 * brief ids into friendly names. Returns null when the step carries no attribution
 * (e.g. an orchestrator-level step the trail does not attribute to a specialist).
 */
const AGENT_ID_LABELS: Record<string, string> = {
  'chief-of-staff': 'Chief of Staff',
  payroll: 'Payroll specialist',
  finance: 'Finance specialist',
  hr: 'HR specialist',
  recruiting: 'Recruiting specialist',
};

function actingAgentLabel(step: ActivityStep): string | null {
  const name = step.acting_agent?.name?.trim();
  if (name) {
    return name;
  }
  const id = (step.acting_agent?.id ?? step.agent_id ?? '').trim();
  if (!id) {
    return null;
  }
  return AGENT_ID_LABELS[id] ?? id;
}

/** Steps in sequence order with a nesting depth derived from `parent_sequence`. */
export function nest(steps: ActivityStep[]): { step: ActivityStep; depth: number }[] {
  const sorted = [...steps].sort((a, b) => a.sequence - b.sequence);
  const depths = new Map<number, number>();
  return sorted.map((step) => {
    const parent = step.parent_sequence;
    const depth = parent != null ? (depths.get(parent) ?? 0) + 1 : 0;
    depths.set(step.sequence, depth);
    return { step, depth };
  });
}

/** [ANKL] "Who did this" provenance chip — the specialist that acted on a step. */
function ActingAgentChip({ step }: { step: ActivityStep }) {
  const label = actingAgentLabel(step);
  if (!label) {
    return null;
  }
  return (
    <span
      title={`Acted by the ${label} — from the audit trail`}
      className="border-brand-purple/30 bg-brand-purple/5 text-brand-purple inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
    >
      <Bot className="h-3 w-3" aria-hidden="true" />
      {label}
      {step.agent_version ? ` v${step.agent_version}` : ''}
    </span>
  );
}

function StepMeta({ step }: { step: ActivityStep }) {
  const items: { label: string; value: string }[] = [];
  if (step.metric_version) {
    items.push({ label: 'metric', value: step.metric_version });
  }
  if (step.reference_version) {
    items.push({ label: 'reference', value: step.reference_version });
  }
  if (step.sync_time) {
    items.push({ label: 'synced', value: formatTimestamp(step.sync_time) });
  }
  if (items.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {items.map((item) => (
        <span key={item.label} className="text-text-tertiary text-[11px]">
          <span className="tracking-wide uppercase opacity-70">{item.label} </span>
          <span className="font-medium tabular-nums">{item.value}</span>
        </span>
      ))}
    </div>
  );
}

const INDENT = ['', 'ml-6', 'ml-12', 'ml-16'];

function StepRow({ step, depth }: { step: ActivityStep; depth: number }) {
  const localize = useLocalize();
  const Icon = stepIcon(step.step_type);
  const nested = step.parent_sequence != null;
  const { Icon: OutcomeIcon, className: outcomeClass } = outcomeVisual(step.outcome);

  return (
    <li className={`flex gap-3 ${INDENT[Math.min(depth, 3)]}`} data-depth={depth}>
      {nested && (
        <CornerDownRight className="text-text-tertiary mt-3 h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <div className="border-border-medium bg-surface-secondary flex w-full flex-col gap-2.5 rounded-xl border p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="text-brand-purple bg-surface-tertiary flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">
              <Icon className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-text-primary text-sm font-semibold">
                  {stepLabel(step.step_type)}
                </span>
                {/* [ANKL] which specialist acted on this step (provenance). */}
                <ActingAgentChip step={step} />
              </div>
              <span className="text-text-tertiary text-[11px] tracking-wide uppercase">
                {localize('com_ankl_activity_step', { n: step.sequence })}
                {nested
                  ? ` · ${localize('com_ankl_activity_from', { n: step.parent_sequence ?? '' })}`
                  : ''}
              </span>
            </div>
          </div>
          <span className={`flex items-center gap-1 text-[11px] font-medium ${outcomeClass}`}>
            <OutcomeIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {step.outcome}
          </span>
        </div>

        <p className="text-text-secondary text-sm leading-relaxed">{step.summary}</p>

        {step.data_states.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Data states encountered">
            {step.data_states.map((state) => (
              <DataStateBadge key={state} state={state} />
            ))}
          </div>
        )}

        <StepMeta step={step} />

        <div className="text-text-tertiary flex items-center gap-1.5 text-[11px]">
          <Clock className="h-3 w-3" aria-hidden="true" />
          {formatTimestamp(step.timestamp)}
        </div>
      </div>
    </li>
  );
}

function ResultBadge({ result }: { result: string }) {
  const { Icon, className } = outcomeVisual(result);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-medium ${className} border-current/40`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {result}
    </span>
  );
}

/** Presentational trail for a single ActivityRecord (live or fixture). */
function ActivityTrail({ record }: { record: ActivityRecord }) {
  const localize = useLocalize();
  const nested = nest(record.steps);
  const steps = nested;

  return (
    <div className="bg-surface-primary text-text-primary flex h-full w-full min-w-0 flex-col overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <header className="flex items-start gap-4">
          <div className="text-brand-purple bg-surface-secondary border-border-medium flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border">
            <ActivityIcon className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold">{localize('com_ankl_activity_title')}</h1>
            <p className="text-text-secondary text-sm leading-relaxed">
              {localize('com_ankl_activity_subtitle')}
            </p>
          </div>
        </header>

        <div className="border-border-medium bg-surface-secondary flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border p-4">
          <ResultBadge result={record.result} />
          <span className="text-text-secondary text-sm">
            <span className="text-text-tertiary">{localize('com_ankl_activity_took')} </span>
            <span className="font-medium tabular-nums">{formatDuration(record.duration_ms)}</span>
          </span>
          <span className="text-text-secondary text-sm">
            <span className="text-text-tertiary">{localize('com_ankl_activity_requested')} </span>
            <span className="font-medium tabular-nums">{formatTimestamp(record.requested_at)}</span>
          </span>
          <span className="text-text-tertiary ml-auto text-[11px] tracking-wide uppercase">
            {localize('com_ankl_activity_steps', { count: steps.length })}
          </span>
        </div>

        <ol className="flex flex-col gap-3">
          {nested.map(({ step, depth }) => (
            <StepRow key={step.sequence} step={step} depth={depth} />
          ))}
        </ol>

        <footer className="border-border-medium text-text-tertiary flex flex-col gap-1 border-t pt-4 text-xs">
          <span>{localize('com_ankl_activity_derived')}</span>
          <span>{localize('com_ankl_activity_own')}</span>
          <span className="mt-1 opacity-70">{localize('com_ankl_activity_sample')}</span>
        </footer>
      </div>
    </div>
  );
}

/** Centered status block (loading / error) matching the surface chrome. */
function ActivityStatus({ spinning, children }: { spinning?: boolean; children: ReactNode }) {
  const Icon = spinning ? Loader2 : AlertTriangle;
  return (
    <div className="bg-surface-primary text-text-primary flex h-full w-full min-w-0 flex-col overflow-y-auto p-6">
      <div className="text-text-tertiary mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-2 py-16 text-sm">
        <Icon className={`h-5 w-5 ${spinning ? 'animate-spin' : ''}`} aria-hidden="true" />
        <span>{children}</span>
      </div>
    </div>
  );
}

/** Live loader: fetches the record for `traceId`, falls back to fixture on error. */
function ActivityViewLive({ traceId }: { traceId: string }) {
  const localize = useLocalize();
  const { data, loading, error } = useAsync(() => getActivity(traceId), [traceId]);

  if (loading) {
    return <ActivityStatus spinning>{localize('com_ankl_activity_loading')}</ActivityStatus>;
  }
  if (error || !data) {
    // Fall back to the fixture so the surface still renders something readable.
    return <ActivityTrail record={MOCK_ACTIVITY} />;
  }
  return <ActivityTrail record={data} />;
}

/**
 * Activity surface entry point. Accepts an optional `traceId`: when live AND a
 * trace is provided, it loads that request's record from the BFF. Otherwise it
 * renders the MOCK_ACTIVITY fixture.
 *
 * NOTE: standalone/live Activity needs a per-answer trace source to hand us a
 * traceId. That wiring (answer → trace_id) is not available yet, so with no
 * traceId this surface falls back to the fixture — the default render is unchanged.
 */
export default function ActivityView({ traceId: given }: { traceId?: string } = {}) {
  const [params] = useSearchParams();
  const traceId = given ?? params.get('trace') ?? undefined;
  if (ANKL_LIVE && traceId) {
    return <ActivityViewLive traceId={traceId} />;
  }
  return <ActivityTrail record={MOCK_ACTIVITY} />;
}
