/**
 * [ANKL overlay] "Working / unvalidated" badge.
 *
 * ANKL's `query` tool has an exploratory mode: when the model answers over
 * working context (e.g. a freshly uploaded, adaptively-ingested dataset), the
 * server returns the result with `validated: false`. Such an answer is
 * NON-AUTHORITATIVE — it must never be shown as an official number. This badge is
 * the single, reusable marker ANKL surfaces use to say so clearly.
 *
 * Presentational only: it renders no number and makes no authorization decision.
 * `validated` is the server's flag, forwarded as-is.
 */
import { FlaskConical } from 'lucide-react';

// TODO(ankl): mount this badge in the chat message render path. A `query` result
// with `validated:false` currently surfaces through LibreChat's generic MCP
// tool-result rendering, which this overlay intentionally does not modify (keeps
// parsing/business-logic out of upstream render code). When the shell exposes the
// ANKL query result shape to the client (result_id + validated flag), render
// <AnklUnvalidatedBadge validated={result.validated} /> at that result. Until then
// the injected ingest prompt tells the model its exploratory answers are working/
// unvalidated, and this component is the ready-made marker to drop in.

interface AnklUnvalidatedBadgeProps {
  /**
   * The server's `validated` flag on a `query` result. The badge renders only
   * when this is explicitly `false` (an exploratory/working answer). An official,
   * owner-approved result (`validated: true`) carries no badge.
   */
  validated?: boolean;
  className?: string;
}

/** Renders the non-authoritative marker iff the result is `validated: false`. */
export default function AnklUnvalidatedBadge({
  validated,
  className,
}: AnklUnvalidatedBadgeProps) {
  if (validated !== false) {
    return null;
  }
  return (
    <span
      title="Working / unvalidated — an exploratory answer over working context. Not an official, owner-approved number."
      className={`border-border-medium bg-surface-tertiary text-text-tertiary inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-wide ${className ?? ''}`}
    >
      <FlaskConical className="h-3 w-3" aria-hidden="true" />
      working / unvalidated
    </span>
  );
}
