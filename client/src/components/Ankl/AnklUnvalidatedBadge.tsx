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
import { useLocalize } from '~/hooks';

// Mounted by `AnklQueryBadge`, which reads the flag off the `query` tool output.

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
export default function AnklUnvalidatedBadge({ validated, className }: AnklUnvalidatedBadgeProps) {
  const localize = useLocalize();
  if (validated !== false) {
    return null;
  }
  return (
    <span
      title={localize('com_ankl_unvalidated_title')}
      className={`border-border-medium bg-surface-tertiary text-text-tertiary inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium tracking-wide ${className ?? ''}`}
    >
      <FlaskConical className="h-3 w-3" aria-hidden="true" />
      {localize('com_ankl_unvalidated')}
    </span>
  );
}
