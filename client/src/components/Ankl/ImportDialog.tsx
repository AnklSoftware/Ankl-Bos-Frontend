/**
 * [ANKL overlay] "Import from URL" dialog — `POST /api/ankl/browser-ingest`.
 *
 * Public/synthetic URLs only (the server enforces this and the admin/analyst role).
 * The assessment is the server's: row and per-column present/missing counts render
 * as-is, never recomputed here.
 */
import { useState } from 'react';
import { Button, Input, Label, Spinner, OGDialog, OGDialogTemplate } from '@librechat/client';
import type { FormEvent } from 'react';
import type { IngestResult } from './api/anklClient';
import { AnklError, browserIngest } from './api/anklClient';
import { useLocalize } from '~/hooks';

type Format = 'csv' | 'json';
type Key = Parameters<ReturnType<typeof useLocalize>>[0];

/** BOS error codes (`read_api.py` browser_ingest) mapped to localized copy. */
const ERRORS: Record<string, Key> = {
  forbidden: 'com_ankl_import_err_forbidden',
  blocked: 'com_ankl_import_err_blocked',
  capability_gated: 'com_ankl_import_err_gated',
  unavailable: 'com_ankl_import_err_unavailable',
  invalid_body: 'com_ankl_import_err_body',
  invalid_content: 'com_ankl_import_err_content',
  ingest_error: 'com_ankl_import_err_columns',
};

export function isWebUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value.trim());
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

export default function ImportDialog({
  open,
  onOpenChange,
  onImported,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: (result: IngestResult) => void;
}) {
  const localize = useLocalize();
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [format, setFormat] = useState<Format>('csv');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const [result, setResult] = useState<IngestResult | null>(null);

  const urlInvalid = url.trim() !== '' && !isWebUrl(url);
  const ready = isWebUrl(url) && name.trim() !== '';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready || pending) {
      return;
    }
    setPending(true);
    setError(null);
    setResult(null);
    try {
      const ingested = await browserIngest({ url: url.trim(), name: name.trim(), format });
      setResult(ingested);
      onImported(ingested);
    } catch (err) {
      const code = err instanceof AnklError ? err.code : '';
      const status = err instanceof AnklError ? err.status : 0;
      setError(ERRORS[code] ?? (status === 403 ? ERRORS.forbidden : 'com_ankl_import_err_generic'));
    } finally {
      setPending(false);
    }
  };

  const main = (
    <form id="ankl-import-form" onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <p className="text-text-secondary text-sm">{localize('com_ankl_import_hint')}</p>
      <div className="flex flex-col gap-1">
        <Label htmlFor="ankl-import-url">{localize('com_ankl_import_url')}</Label>
        <Input
          id="ankl-import-url"
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://"
          aria-invalid={urlInvalid}
          aria-describedby={urlInvalid ? 'ankl-import-url-error' : undefined}
        />
        {urlInvalid && (
          <span id="ankl-import-url-error" className="text-text-secondary text-xs">
            {localize('com_ankl_import_url_invalid')}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="ankl-import-name">{localize('com_ankl_import_name')}</Label>
        <Input id="ankl-import-name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="ankl-import-format">{localize('com_ankl_import_format')}</Label>
        <select
          id="ankl-import-format"
          value={format}
          onChange={(e) => setFormat(e.target.value === 'json' ? 'json' : 'csv')}
          className="border-border-medium bg-surface-primary text-text-primary rounded-lg border px-3 py-2 text-sm"
        >
          <option value="csv">CSV</option>
          <option value="json">JSON</option>
        </select>
      </div>
      <div role="status" aria-live="polite">
        {error && <p className="text-text-secondary text-sm">{localize(error)}</p>}
        {result && (
          <div className="flex flex-col gap-2">
            <p className="text-text-primary text-sm font-medium">
              {localize('com_ankl_import_done', { 0: result.name, 1: String(result.row_count) })}
            </p>
            <ul className="text-text-secondary flex flex-col gap-1 text-xs">
              {result.columns.map((col) => (
                <li key={col.name}>
                  {localize('com_ankl_import_column', {
                    0: col.name,
                    1: col.type,
                    2: String(col.present),
                    3: String(col.missing),
                  })}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </form>
  );

  return (
    <OGDialog open={open} onOpenChange={onOpenChange}>
      <OGDialogTemplate
        title={localize('com_ankl_import_title')}
        className="w-11/12 md:max-w-lg"
        main={main}
        buttons={
          <Button
            variant="submit"
            type="submit"
            form="ankl-import-form"
            disabled={!ready || pending}
          >
            {pending ? <Spinner /> : localize('com_ankl_import_submit')}
          </Button>
        }
      />
    </OGDialog>
  );
}
