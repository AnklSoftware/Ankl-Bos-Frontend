/**
 * [ANKL overlay] Ideas surface for the ANKL_BOS shell.
 *
 * A *presentational* view of role-aware starter questions (ANKL_BOS Master Plan
 * §2.3). It renders MOCK fixture data only: no fetch, no business logic, no
 * numbers, no tool calls. The content mirrors the founder-approved source of
 * record (core/data/suggested_questions.json) so each role sees only its own set.
 *
 * Role-scoping is a hard rule: manager and employee sets contain NO payroll and
 * NO company-wide items (see the fixture). In the real shell the viewer's role
 * comes from the signed token; here the "Preview as" toggle is a dev-only way to
 * look at each role's set and is NOT an authorization mechanism.
 *
 * Strictly static and self-contained — it imports only from within this fork and
 * honours the plan's "never present the unbuilt as real / never treat missing as
 * zero" rules.
 */
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Lightbulb, Wrench, ArrowUpRight, Loader2, AlertTriangle } from 'lucide-react';
import { MOCK_IDEAS } from './fixtures/ideas';
import type { SuggestedQuestion } from './fixtures/ideas';
import { ANKL_LIVE, getIdeas, useAsync } from './api/anklClient';

/** Roles previewable here, in display order. Keys match MOCK_IDEAS.roles. */
const ROLE_OPTIONS: { key: string; label: string }[] = [
  { key: 'admin', label: 'Admin' },
  { key: 'analyst', label: 'Analyst' },
  { key: 'manager', label: 'Manager' },
  { key: 'employee', label: 'Employee' },
];

/**
 * Dev-build click handler. In the real shell this would start a chat with the
 * question prefilled (send-to-chat). Wiring that to the conversation surface is a
 * later step; here it is intentionally a no-op placeholder.
 */
function handleAsk(question: SuggestedQuestion): void {
  // TODO(ankl): real wiring — send `question.question` to the chat composer.
  // eslint-disable-next-line no-console
  console.log('[ANKL overlay] Ideas: ask (placeholder)', question.question);
}

function QuestionCard({ item }: { item: SuggestedQuestion }) {
  return (
    <button
      type="button"
      onClick={() => handleAsk(item)}
      className="group border-border-medium bg-surface-secondary hover:border-brand-purple/50 flex w-full flex-col gap-3 rounded-xl border p-4 text-left transition-colors"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-text-primary text-sm font-semibold leading-snug">{item.question}</span>
        <ArrowUpRight
          className="text-text-tertiary group-hover:text-brand-purple mt-0.5 h-4 w-4 shrink-0 transition-colors"
          aria-hidden="true"
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Wrench className="text-text-tertiary h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {item.tools.length > 0 ? (
          item.tools.map((tool) => (
            <span
              key={tool}
              className="text-text-secondary bg-surface-tertiary border-border-light rounded-full border px-2 py-0.5 text-[11px] font-medium"
            >
              {tool}
            </span>
          ))
        ) : (
          <span className="text-text-tertiary text-[11px]">no tools</span>
        )}
      </div>

      <span className="text-text-tertiary text-xs leading-relaxed">{item.scope}</span>
    </button>
  );
}

/** Shared page chrome; `controls` holds the dev-only role toggle in fixture mode. */
function IdeasShell({
  controls,
  body,
  footer,
}: {
  controls?: ReactNode;
  body: ReactNode;
  footer: string;
}) {
  return (
    <div className="bg-surface-primary text-text-primary flex h-full w-full min-w-0 flex-col overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <header className="flex items-start gap-4">
          <div className="text-brand-purple bg-surface-secondary border-border-medium flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border">
            <Lightbulb className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold">Ideas</h1>
            <p className="text-text-secondary text-sm leading-relaxed">
              Suggested questions, tailored to your role.
            </p>
          </div>
        </header>

        {controls}
        {body}

        <p className="text-text-tertiary text-xs">{footer}</p>
      </div>
    </div>
  );
}

/** Grid of question cards, or an empty state. */
function QuestionGrid({ questions }: { questions: SuggestedQuestion[] }) {
  if (questions.length === 0) {
    return (
      <div className="border-border-medium bg-surface-secondary text-text-tertiary flex min-h-[12rem] items-center justify-center rounded-2xl border border-dashed p-6 text-sm">
        No suggested questions for this role yet.
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {questions.map((item) => (
        <QuestionCard key={item.question} item={item} />
      ))}
    </div>
  );
}

/** Fixture-backed Ideas view — dev-only role toggle over the bundled sets. */
function IdeasViewFixture() {
  const [role, setRole] = useState<string>('admin');
  const questions = MOCK_IDEAS.roles[role] ?? [];

  return (
    <IdeasShell
      footer="ANKL_BOS · preview · role from token in the real shell"
      controls={
        <div className="flex flex-col gap-2">
          <span className="text-text-tertiary text-xs font-medium tracking-wide uppercase">
            Preview as
          </span>
          <div
            className="border-border-medium bg-surface-secondary inline-flex w-fit flex-wrap gap-1 rounded-xl border p-1"
            role="group"
            aria-label="Preview role"
          >
            {ROLE_OPTIONS.map((option) => {
              const active = option.key === role;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => setRole(option.key)}
                  aria-pressed={active}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-brand-purple/15 text-brand-purple'
                      : 'text-text-secondary hover:text-text-primary hover:bg-surface-tertiary'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      }
      body={<QuestionGrid questions={questions} />}
    />
  );
}

/**
 * Live Ideas view — loads the caller's own role-scoped set from the BFF. The server
 * returns only the caller's role, so there is no "Preview as" toggle in live mode.
 */
function IdeasViewLive() {
  const { data, loading, error } = useAsync(getIdeas, []);

  let body: ReactNode;
  if (loading) {
    body = (
      <div className="text-text-tertiary flex min-h-[12rem] flex-col items-center justify-center gap-2 text-sm">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        <span>Loading your suggested questions…</span>
      </div>
    );
  } else if (error) {
    body = (
      <div className="border-border-medium bg-surface-secondary text-text-tertiary flex min-h-[12rem] flex-col items-center justify-center gap-2 rounded-2xl border p-6 text-sm">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        <span>Could not load suggested questions. {error.message}</span>
      </div>
    );
  } else {
    body = <QuestionGrid questions={data ?? []} />;
  }

  return <IdeasShell footer="ANKL_BOS · live · role from your signed token" body={body} />;
}

export default function IdeasView() {
  return ANKL_LIVE ? <IdeasViewLive /> : <IdeasViewFixture />;
}
