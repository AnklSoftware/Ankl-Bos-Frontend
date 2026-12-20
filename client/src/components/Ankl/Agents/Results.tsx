/** [ANKL] Fan-out results: one row per requested agent by state, plus write proposals (never run). */
import { Link } from 'react-router-dom';
import type { RunResult } from '../api/anklClient';
import { useLocalize } from '~/hooks';

const STATE_KEYS = {
  ran: 'com_ankl_agents_run_state_ran',
  refused: 'com_ankl_agents_run_state_refused',
  failed: 'com_ankl_agents_run_state_failed',
  timed_out: 'com_ankl_agents_run_state_timed_out',
} as const;

export default function Results({ result }: { result: RunResult }) {
  const localize = useLocalize();
  return (
    <section
      aria-label={localize('com_ankl_agents_run_results')}
      className="border-border-medium bg-surface-secondary flex flex-col gap-3 rounded-xl border p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">{localize('com_ankl_agents_run_results')}</h2>
        <Link
          to={`/activity?trace=${encodeURIComponent(result.trace_id)}`}
          className="text-brand-purple text-sm underline"
        >
          {localize('com_ankl_agents_run_activity')}
        </Link>
      </div>
      <ul className="flex flex-col gap-2">
        {result.agents.map((a) => (
          <li key={a.agent_id} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">{a.agent_id}</span>
            {a.agent_version != null && (
              <span className="text-text-tertiary">{`v${a.agent_version}`}</span>
            )}
            <span className="border-border-medium rounded-full border px-2 py-0.5 text-xs">
              {localize(STATE_KEYS[a.state] ?? STATE_KEYS.failed)}
            </span>
            {a.error_code && <code className="text-text-secondary text-xs">{a.error_code}</code>}
            <span className="text-text-tertiary text-xs">
              {localize(
                a.data_state === 'present'
                  ? 'com_ankl_agents_run_data_present'
                  : 'com_ankl_agents_run_data_missing',
              )}
            </span>
          </li>
        ))}
      </ul>
      {result.proposals.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="text-text-secondary text-xs font-semibold uppercase">
            {localize('com_ankl_agents_run_proposals')}
          </h3>
          <ul className="flex flex-col gap-1">
            {result.proposals.map((p, i) => (
              <li key={`${p.agent_id}-${p.step_id ?? i}`} className="text-sm">
                {localize('com_ankl_agents_run_proposal', {
                  agent: p.agent_id,
                  step: p.primitive ?? p.step_id ?? '',
                })}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
