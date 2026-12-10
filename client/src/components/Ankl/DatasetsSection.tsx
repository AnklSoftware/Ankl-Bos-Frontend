/**
 * [ANKL overlay] "Your datasets" — the caller's ingested datasets
 * (`GET /api/ankl/datasets`) plus the entry point to import one from a URL.
 */
import { useState } from 'react';
import { Button } from '@librechat/client';
import { Database, Link2, Loader2, AlertTriangle } from 'lucide-react';
import type { ReactNode } from 'react';
import { getDatasets, useAsync } from './api/anklClient';
import ImportDialog from './ImportDialog';
import { useLocalize } from '~/hooks';

export default function DatasetsSection() {
  const localize = useLocalize();
  const [nonce, setNonce] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const { data, loading, error } = useAsync(getDatasets, [nonce]);

  let body: ReactNode;
  if (loading) {
    body = (
      <div role="status" className="text-text-tertiary flex items-center gap-2 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>{localize('com_ankl_datasets_loading')}</span>
      </div>
    );
  } else if (error) {
    body = (
      <div role="alert" className="text-text-tertiary flex items-center gap-2 text-sm">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        <span>{localize('com_ankl_datasets_error')}</span>
      </div>
    );
  } else if (!data || data.length === 0) {
    body = <p className="text-text-tertiary text-sm">{localize('com_ankl_datasets_empty')}</p>;
  } else {
    body = (
      <ul className="flex flex-col gap-2">
        {data.map((set) => (
          <li
            key={`${set.entity}:${set.name}`}
            className="border-border-medium bg-surface-secondary flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
          >
            <span className="text-text-primary text-sm font-medium">{set.name}</span>
            <span className="text-text-tertiary text-xs">{set.entity}</span>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section aria-labelledby="ankl-datasets-title" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2
          id="ankl-datasets-title"
          className="text-text-primary flex items-center gap-2 text-lg font-semibold"
        >
          <Database className="h-4 w-4" aria-hidden="true" />
          {localize('com_ankl_datasets_title')}
        </h2>
        <Button variant="outline" onClick={() => setImportOpen(true)}>
          <Link2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
          {localize('com_ankl_import_open')}
        </Button>
      </div>
      {body}
      <ImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={() => setNonce((n) => n + 1)}
      />
    </section>
  );
}
