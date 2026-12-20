import { useState } from 'react';
import { useAsync, getDecisions } from '../api/anklClient';
import { Loading, Failure, Empty } from './Status';
import { evidenceLinks } from './evidence';
import { useLocalize } from '~/hooks';
import { errorKey } from './errors';
import Log from './Log';

/** Newest first; the server already orders by creation, this keeps the contract explicit. */
export default function Decisions() {
  const localize = useLocalize();
  const [version, setVersion] = useState(0);
  const { data, loading, error } = useAsync(getDecisions, [version]);
  const refresh = () => setVersion((v) => v + 1);

  let body;
  if (loading) {
    body = <Loading />;
  } else if (error) {
    body = (
      <Failure
        message={localize(errorKey(error, 'com_ankl_decisions_load_failed'))}
        onRetry={refresh}
      />
    );
  } else if (!data || data.length === 0) {
    body = <Empty message={localize('com_ankl_decisions_empty')} />;
  } else {
    const sorted = [...data].sort((a, b) => b.created_at.localeCompare(a.created_at));
    body = (
      <ul className="flex flex-col gap-3">
        {sorted.map((d) => {
          const evidence = evidenceLinks(d.links);
          return (
            <li
              key={d.id}
              className="border-border-medium bg-surface-secondary flex flex-col gap-2 rounded-xl border p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-text-primary text-sm font-semibold">{d.title}</h3>
                <time dateTime={d.decided_on} className="text-text-tertiary shrink-0 text-xs">
                  {d.decided_on}
                </time>
              </div>
              <dl className="text-sm">
                <dt className="text-text-tertiary text-xs">
                  {localize('com_ankl_decisions_what')}
                </dt>
                <dd className="text-text-primary mb-2">{d.what}</dd>
                <dt className="text-text-tertiary text-xs">{localize('com_ankl_decisions_why')}</dt>
                <dd className="text-text-primary mb-2">{d.why}</dd>
                <dt className="text-text-tertiary text-xs">
                  {localize('com_ankl_decisions_alternatives_label')}
                </dt>
                <dd>
                  <ul className="text-text-secondary list-disc pl-5">
                    {d.alternatives.map((alt) => (
                      <li key={alt}>{alt}</li>
                    ))}
                  </ul>
                </dd>
                {evidence.length > 0 && (
                  <>
                    <dt className="text-text-tertiary text-xs">
                      {localize('com_ankl_decisions_evidence')}
                    </dt>
                    <dd>
                      <ul className="text-text-secondary list-disc pl-5">
                        {evidence.map((link) => (
                          <li key={link.target_id}>
                            <a
                              href={link.target_id}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-text-primary underline"
                            >
                              {link.notes || link.target_id}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </>
                )}
              </dl>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <section aria-labelledby="ankl-decisions-heading" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="ankl-decisions-heading" className="text-text-primary text-lg font-semibold">
          {localize('com_ankl_decisions_heading')}
        </h2>
        <Log onLogged={refresh} />
      </div>
      {body}
    </section>
  );
}
