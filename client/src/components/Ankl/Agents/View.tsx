/**
 * [ANKL] Agent Builder: list the caller's visible agents (drafts included), draft/edit,
 * and approve. Approval is ONLY ever sent from the Approve button's click, naming the
 * version shown; it is never wired to a card intent.
 */
import { useState } from 'react';
import { Button } from '@librechat/client';
import { Plus, Workflow } from 'lucide-react';
import type { AnklAgent, RunResult } from '../api/anklClient';
import { useAsync, getBuilderAgents, approveAgent, runAgents } from '../api/anklClient';
import { Loading, Failure, Empty } from '../Decisions/Status';
import { useLocalize } from '~/hooks';
import { errorKey } from './errors';
import Results from './Results';
import Form from './Form';

const STATUS_KEYS = {
  draft: 'com_ankl_agents_status_draft',
  approved: 'com_ankl_agents_status_approved',
  retired: 'com_ankl_agents_status_retired',
} as const;

function statusKey(status?: string | null) {
  return status === 'approved' || status === 'retired' ? STATUS_KEYS[status] : STATUS_KEYS.draft;
}

export default function View() {
  const localize = useLocalize();
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState<AnklAgent | 'new' | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const { data, loading, error } = useAsync(getBuilderAgents, [version]);
  const refresh = () => setVersion((v) => v + 1);
  const [picked, setPicked] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const run = async () => {
    setFailed(null);
    setRunning(true);
    try {
      setResult(await runAgents(picked));
    } catch (err) {
      setFailed(localize(errorKey(err, 'com_ankl_agents_run_failed')));
    }
    setRunning(false);
  };

  const approve = async (id: string, shown: number) => {
    setFailed(null);
    try {
      await approveAgent(id, shown);
    } catch (err) {
      setFailed(localize(errorKey(err, 'com_ankl_agents_approve_failed')));
    }
    refresh();
  };

  let body;
  if (loading) {
    body = <Loading />;
  } else if (error) {
    body = (
      <Failure
        message={localize(errorKey(error, 'com_ankl_agents_load_failed'))}
        onRetry={refresh}
      />
    );
  } else if (!data || data.length === 0) {
    body = <Empty message={localize('com_ankl_agents_empty')} />;
  } else {
    body = (
      <ul className="flex flex-col gap-3">
        {data.map((a) => {
          const draft = a.latest_status === 'draft';
          const shown = a.latest_version ?? Number(a.version);
          return (
            <li
              key={a.id}
              className="border-border-medium bg-surface-secondary flex flex-col gap-2 rounded-xl border p-4"
            >
              <div className="flex items-start justify-between gap-3">
                {a.status === 'approved' && (
                  <input
                    type="checkbox"
                    checked={picked.includes(a.id)}
                    onChange={() => toggle(a.id)}
                    aria-label={localize('com_ankl_agents_run_select', { name: a.name })}
                  />
                )}
                <h3 className="text-text-primary flex-1 text-sm font-semibold">{a.name}</h3>
                <span className="text-text-tertiary border-border-medium shrink-0 rounded-full border px-2 py-0.5 text-xs">
                  {localize(statusKey(a.status))} ·{' '}
                  {localize('com_ankl_agents_version', { version: a.version })}
                </span>
              </div>
              {a.purpose && <p className="text-text-secondary text-sm">{a.purpose}</p>}
              {a.body_withheld ? (
                <p className="text-text-tertiary text-sm italic">
                  {localize('com_ankl_agents_withheld')}
                </p>
              ) : (
                a.body && <p className="text-text-primary text-sm whitespace-pre-wrap">{a.body}</p>
              )}
              {draft && a.status !== 'draft' && (
                <p className="text-text-tertiary text-xs">
                  {localize('com_ankl_agents_pending_draft', { version: shown })}
                </p>
              )}
              <div className="flex justify-end gap-2">
                {!a.body_withheld && a.status !== 'retired' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditing(a)}
                    aria-label={localize('com_ankl_agents_edit_item', { name: a.name })}
                  >
                    {localize('com_ankl_agents_edit')}
                  </Button>
                )}
                {draft && (
                  <Button
                    type="button"
                    variant="submit"
                    size="sm"
                    onClick={() => approve(a.id, shown)}
                  >
                    {localize('com_ankl_agents_approve', { version: shown })}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="bg-surface-primary text-text-primary flex h-full w-full min-w-0 flex-col overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <header className="flex items-center gap-4">
          <div className="text-brand-purple bg-surface-secondary border-border-medium flex size-12 shrink-0 items-center justify-center rounded-xl border">
            <Workflow className="size-6" aria-hidden="true" />
          </div>
          <h1 className="flex-1 text-2xl font-semibold">{localize('com_ankl_agents_heading')}</h1>
          <Button type="button" variant="submit" onClick={() => setEditing('new')}>
            <Plus className="size-4" aria-hidden="true" />
            {localize('com_ankl_agents_new')}
          </Button>
        </header>
        {picked.length > 0 && (
          <div className="flex justify-end">
            <Button type="button" variant="submit" disabled={running} onClick={run}>
              {running
                ? localize('com_ankl_agents_run_running')
                : localize('com_ankl_agents_run_together', { count: picked.length })}
            </Button>
          </div>
        )}
        {result && <Results result={result} />}
        {editing && (
          <Form
            key={editing === 'new' ? 'new' : editing.id}
            agent={editing === 'new' ? undefined : editing}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              refresh();
            }}
          />
        )}
        {failed && (
          <p role="alert" className="text-text-destructive text-sm">
            {failed}
          </p>
        )}
        {body}
      </div>
    </div>
  );
}
