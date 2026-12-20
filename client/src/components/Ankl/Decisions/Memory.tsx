import { useState } from 'react';
import { Button } from '@librechat/client';
import { useAsync, getMemory, deleteMemory } from '../api/anklClient';
import { Loading, Failure, Empty } from './Status';
import { useLocalize } from '~/hooks';
import { errorKey } from './errors';
import { kindKey } from './kinds';
import Add from './Add';

/** The caller's own memory. State is keyed to the load, never cached across users. */
export default function Memory() {
  const localize = useLocalize();
  const [version, setVersion] = useState(0);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const { data, loading, error } = useAsync(getMemory, [version]);
  const refresh = () => setVersion((v) => v + 1);

  const remove = async (id: string) => {
    setFailed(null);
    try {
      await deleteMemory(id);
      setConfirming(null);
      refresh();
    } catch (err) {
      setFailed(localize(errorKey(err, 'com_ankl_memory_delete_failed')));
    }
  };

  let body;
  if (loading) {
    body = <Loading />;
  } else if (error) {
    body = (
      <Failure
        message={localize(errorKey(error, 'com_ankl_memory_load_failed'))}
        onRetry={refresh}
      />
    );
  } else if (!data || data.length === 0) {
    body = <Empty message={localize('com_ankl_memory_empty')} />;
  } else {
    body = (
      <ul className="flex flex-col gap-3">
        {data.map((m) => (
          <li
            key={m.id}
            className="border-border-medium bg-surface-secondary flex flex-col gap-2 rounded-xl border p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-text-tertiary border-border-medium rounded-full border px-2 py-0.5 text-xs">
                {localize(kindKey(m.kind))}
              </span>
              {confirming === m.id ? (
                <div className="flex items-center gap-2">
                  <span className="text-text-primary text-sm">
                    {localize('com_ankl_memory_delete_confirm')}
                  </span>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => remove(m.id)}
                  >
                    {localize('com_ui_delete')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirming(null)}
                  >
                    {localize('com_ui_cancel')}
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirming(m.id)}
                  aria-label={localize('com_ankl_memory_delete_item', { title: m.content })}
                >
                  {localize('com_ui_delete')}
                </Button>
              )}
            </div>
            <p className="text-text-primary text-sm whitespace-pre-wrap">{m.content}</p>
            <p className="text-text-tertiary text-xs">
              {localize('com_ankl_memory_source_line', { source: m.source })}
            </p>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section aria-labelledby="ankl-memory-heading" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="ankl-memory-heading" className="text-text-primary text-lg font-semibold">
          {localize('com_ankl_memory_heading')}
        </h2>
        <Add onAdded={refresh} />
      </div>
      {failed && (
        <p role="alert" className="text-text-destructive text-sm">
          {failed}
        </p>
      )}
      {body}
    </section>
  );
}
