/**
 * [ANKL overlay] Attach-a-file for the chat composer — the simple, LLM-native way.
 *
 * The user attaches ANY file; we read its text and drop the content into the
 * conversation so BOS reads it directly (how file upload works in every LLM chat).
 * No format gate, no server-side "ingest/parse/register" ceremony — that structured
 * path (traceable computed numbers over a dataset) is a separate power-feature, not
 * the front door.
 *
 * Model reality: the current model (DeepSeek) is text-only, so it reads text-based
 * files directly (CSV, TXT, MD, JSON, code, …). Binary files (PDF, Excel, images)
 * can't be read as text — we say so plainly and point at converting / to-come vision
 * support, rather than failing silently. Large files are capped to stay in context.
 *
 * Thin-overlay: self-contained; submits a normal chat message via `submitMessage`.
 */
import { useCallback, useRef, useState } from 'react';
import { Paperclip, Loader2 } from 'lucide-react';

/** Max characters of file content to inject (keeps within the model's context). */
const MAX_CHARS = 150_000;

/** Strip control chars from a filename so it can't inject into the prompt. */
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

/** Heuristic: does this decoded text look like binary (not readable)? */
function looksBinary(text: string): boolean {
  if (!text.length) {
    return false;
  }
  let bad = 0;
  const sample = text.slice(0, 4000);
  for (let i = 0; i < sample.length; i++) {
    const c = sample.charCodeAt(i);
    // null byte, Unicode replacement char, or a control char other than tab/LF/CR
    if (c === 0 || c === 0xfffd || (c < 0x20 && c !== 9 && c !== 10 && c !== 13)) {
      bad++;
    }
  }
  return bad / sample.length > 0.1;
}

interface AnklIngestButtonProps {
  /** The composer's submit path — injects a chat message and sends it. */
  submitMessage: (data: { text: string }) => unknown;
  disabled?: boolean;
  className?: string;
}

/**
 * [ANKL] Composer control: "Attach a file". Reads the file's text and injects it
 * so BOS reads it directly. Any file type is accepted; a binary file (PDF/Excel/
 * image) gets a friendly note rather than garbled text.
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
      e.target.value = ''; // allow re-picking the same file
      if (!file) {
        return;
      }
      setBusy(true);
      setNote(null);
      try {
        const raw = await file.text();
        const name = cleanName(file.name);
        if (looksBinary(raw)) {
          setNote(
            `"${name}" looks like a PDF, spreadsheet, or image — the current model reads text, not binary files yet. Export it to CSV or plain text and attach that. (Rich-file reading is coming.)`,
          );
          return;
        }
        let body = raw;
        let trailer = '';
        if (raw.length > MAX_CHARS) {
          body = raw.slice(0, MAX_CHARS);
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
        setNote(`Couldn't read "${cleanName(file.name)}". Try a different file.`);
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
