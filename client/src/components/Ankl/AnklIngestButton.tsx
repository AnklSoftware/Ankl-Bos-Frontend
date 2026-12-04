/**
 * [ANKL overlay] Attach-a-file for the chat composer — the simple, LLM-native way.
 *
 * The user attaches ANY file; we turn it into text and drop that into the
 * conversation so BOS reads it directly (how file upload works in every LLM chat).
 * No format gate, no server-side "ingest/parse/register" ceremony — that structured
 * path (traceable computed numbers over a dataset) is a separate power-feature.
 *
 *  - Text files (CSV, TXT, MD, JSON, code, …): read as-is.
 *  - Excel (.xlsx/.xlsm/.xls/.ods): parsed to CSV per sheet with SheetJS (exact cell
 *    values, deterministic — no vision needed). `xlsx` is already a workspace dep
 *    (packages/api) hoisted to node_modules, so we lazy-import it only when needed.
 *  - Other binary (PDF, images): the text-only model can't read them — say so plainly.
 *
 * Large files are capped to stay within the model's context. Thin-overlay: self-
 * contained; submits a normal chat message via `submitMessage`.
 */
import { useCallback, useRef, useState } from 'react';
import { Paperclip, Loader2 } from 'lucide-react';

const MAX_CHARS = 150_000;
const EXCEL_EXT = /\.(xlsx|xlsm|xlsb|xls|ods)$/i;

function cleanName(name: string): string {
  return Array.from(String(name || 'file'))
    .filter((ch) => {
      const c = ch.charCodeAt(0);
      return c >= 0x20 && c !== 0x7f;
    })
    .join('')
    .slice(0, 120)
    .trim();
}

function looksBinary(text: string): boolean {
  if (!text.length) {
    return false;
  }
  let bad = 0;
  const sample = text.slice(0, 4000);
  for (let i = 0; i < sample.length; i++) {
    const c = sample.charCodeAt(i);
    if (c === 0 || c === 0xfffd || (c < 0x20 && c !== 9 && c !== 10 && c !== 13)) {
      bad++;
    }
  }
  return bad / sample.length > 0.1;
}

/** Parse an Excel/ODS workbook to CSV text (one block per sheet). */
async function excelToText(file: File): Promise<string> {
  const mod: any = await import('xlsx');
  const XLSX = mod && mod.read ? mod : mod.default;
  const data = new Uint8Array(await file.arrayBuffer());
  const wb = XLSX.read(data, { type: 'array' });
  const names: string[] = wb.SheetNames || [];
  const parts = names.map((sn: string) => {
    const csv = XLSX.utils.sheet_to_csv(wb.Sheets[sn]);
    return names.length > 1 ? `# Sheet: ${sn}\n${csv}` : csv;
  });
  return parts.join('\n\n').trim();
}

interface AnklIngestButtonProps {
  submitMessage: (data: { text: string }) => unknown;
  disabled?: boolean;
  className?: string;
}

/**
 * [ANKL] Composer control: "Attach a file". Reads the file as text (Excel → CSV)
 * and injects it so BOS reads it directly. Any file accepted; a non-readable binary
 * (PDF/image) gets a friendly note rather than garbled text.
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
      e.target.value = '';
      if (!file) {
        return;
      }
      setBusy(true);
      setNote(null);
      const name = cleanName(file.name);
      try {
        let content: string;
        if (EXCEL_EXT.test(file.name)) {
          content = await excelToText(file);
          if (!content) {
            setNote(`"${name}" opened but had no readable cells.`);
            return;
          }
        } else {
          content = await file.text();
          if (looksBinary(content)) {
            setNote(
              `"${name}" looks like a PDF or image — the current model reads text, not those yet. Export it to CSV/Excel or plain text and attach that. (Richer-file reading is coming.)`,
            );
            return;
          }
        }
        let body = content;
        let trailer = '';
        if (content.length > MAX_CHARS) {
          body = content.slice(0, MAX_CHARS);
          trailer =
            `\n\n[Only the first ${MAX_CHARS.toLocaleString()} characters are shown — the file is larger. ` +
            `Ask me to analyze the whole thing and I'll work through it in parts.]`;
        }
        submitMessage({
          text:
            `I've attached a file — **${name}**. Its contents are below; please read it and help me.\n\n` +
            '```\n' +
            body +
            '\n```' +
            trailer,
        });
      } catch (err) {
        setNote(`Couldn't read "${name}". Try a different file.`);
        // eslint-disable-next-line no-console
        console.error('[ANKL overlay] file read failed', err);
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
        className="hidden"
        onChange={onPick}
        aria-hidden="true"
        tabIndex={-1}
      />
      <button
        type="button"
        onClick={openPicker}
        disabled={disabled || busy}
        title="Attach a file for BOS to read"
        aria-label="Attach a file"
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
