/**
 * [ANKL overlay] Adaptive-ingest file-attach for the chat composer.
 *
 * ANKL ingests a CSV/JSON a user attaches in chat *adaptively*: the SERVER parses
 * the content, infers the entity + columns, and returns a per-column present/missing
 * assessment (missing ≠ zero — a data state, never a value). This button reads the
 * file text client-side, POSTs it to `POST /api/ankl/ingest`, then injects a scrubbed
 * prose assessment into the conversation so the BOS agent can answer over the dataset
 * via the `query` tool's exploratory path.
 *
 * Non-authoritative by construction: an uploaded dataset is working context, so any
 * answer the model gives over it comes back `validated:false` and is badged
 * "working / unvalidated" (see `AnklUnvalidatedBadge` / the server's query result).
 * This component carries NO business logic and invents NO numbers — it forwards the
 * file to the server and renders the server's own assessment counts as-is.
 *
 * Thin-overlay: it does not touch LibreChat's own upload pipeline (agent knowledge,
 * file-search, code files). It is a self-contained control that submits a normal chat
 * message, so it works with the existing `submitMessage` contract and nothing else.
 */
import { useCallback, useRef, useState } from 'react';
import { Paperclip, Loader2 } from 'lucide-react';
import { ingest, type IngestResult } from './api/anklClient';

/** Extensions ANKL adaptive-ingest understands today. */
const CSV_EXT = '.csv';
const JSON_EXT = '.json';

/** Map a filename to the ingest format, or null when unsupported. */
function formatForName(name: string): 'csv' | 'json' | null {
  const lower = name.toLowerCase();
  if (lower.endsWith(CSV_EXT)) {
    return 'csv';
  }
  if (lower.endsWith(JSON_EXT)) {
    return 'json';
  }
  return null;
}

/**
 * Build the scrubbed prose we inject into the conversation after a successful
 * ingest. It names the dataset + entity, the row count, and each column with its
 * present/missing counts (a data state, not a value), then asks the BOS agent to
 * use the `query` tool's exploratory mode over this working dataset. No raw row
 * values appear here — only the server's structural assessment.
 */
function assessmentPrompt(result: IngestResult): string {
  const cols = result.columns
    .map(
      (c) =>
        `- ${c.name} (${c.type}): ${c.present} present, ${c.missing} missing`,
    )
    .join('\n');
  return [
    `I attached a dataset for you to work with. ANKL ingested it and assessed it as follows (working context — not an official/validated source):`,
    ``,
    `Dataset: "${result.name}" (entity: ${result.entity})`,
    `Rows: ${result.row_count}`,
    `Columns:`,
    cols,
    ``,
    `Please answer my questions about this dataset using the \`query\` tool in exploratory mode (it will return results flagged as working/unvalidated). Treat any "missing" count as a missing data state, never as zero.`,
  ].join('\n');
}

interface AnklIngestButtonProps {
  /** The composer's submit path — injects a chat message and sends it. */
  submitMessage: (data: { text: string }) => unknown;
  /** Disable while the composer itself is disabled (missing key, etc.). */
  disabled?: boolean;
  className?: string;
}

/**
 * [ANKL] Composer control: "Attach a dataset (CSV/JSON)". On a supported file it
 * reads the text, calls the ingest BFF, and injects the server's assessment so the
 * agent can answer via the exploratory `query` path. A non-CSV/JSON pick shows a
 * friendly "CSV/JSON supported" note rather than failing silently.
 */
export default function AnklIngestButton({
  submitMessage,
  disabled,
  className,
}: AnklIngestButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const openPicker = useCallback(() => {
    setNote(null);
    inputRef.current?.click();
  }, []);

  const onPick = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      // Reset the input so re-picking the same file fires `change` again.
      e.target.value = '';
      if (!file) {
        return;
      }
      const format = formatForName(file.name);
      if (!format) {
        setNote('Only CSV and JSON datasets are supported right now.');
        return;
      }
      setBusy(true);
      setNote(null);
      try {
        const content = await file.text();
        const result = await ingest({ name: file.name, format, content });
        // Inject the server's assessment so the agent can query it exploratorily.
        submitMessage({ text: assessmentPrompt(result) });
      } catch (err) {
        // Surface a friendly, non-technical note; the server owns the real error.
        setNote(
          `Could not ingest "${file.name}". Please check it is a valid CSV/JSON file and try again.`,
        );
        // eslint-disable-next-line no-console
        console.error('[ANKL overlay] ingest failed', err);
      } finally {
        setBusy(false);
      }
    },
    [submitMessage],
  );

  return (
    <div className={className}>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.json,text/csv,application/json"
        className="hidden"
        onChange={onPick}
        aria-hidden="true"
        tabIndex={-1}
      />
      <button
        type="button"
        onClick={openPicker}
        disabled={disabled || busy}
        title="Attach a dataset (CSV or JSON) for BOS to work with"
        aria-label="Attach a CSV or JSON dataset"
        className="text-text-secondary hover:text-brand-purple disabled:opacity-50 inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors"
      >
        {busy ? (
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        ) : (
          <Paperclip className="h-5 w-5" aria-hidden="true" />
        )}
      </button>
      {note && (
        <p role="status" className="text-text-tertiary px-1 pt-1 text-xs">
          {note}
        </p>
      )}
    </div>
  );
}
