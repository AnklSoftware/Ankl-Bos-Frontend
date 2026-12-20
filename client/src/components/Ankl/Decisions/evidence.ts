import type { DecisionLink } from '../api/anklClient';

/** Returns the normalized URL only for http(s); anything else (javascript:, data:, relative) is rejected. */
export function safeUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

/** Builds a BOS DecisionLink for external evidence, or null when the URL is not http(s). */
export function evidenceLink(url: string, label: string): DecisionLink | null {
  const href = safeUrl(url);
  if (!href) {
    return null;
  }
  const notes = label.trim();
  return {
    target_id: href,
    target_version: null,
    relationship: 'informed_by',
    ...(notes && { notes }),
  };
}

/** External evidence links only: decision-to-decision links (non-URL target_id) are skipped. */
export function evidenceLinks(links?: DecisionLink[]): DecisionLink[] {
  return (links ?? []).filter((link) => link.target_version == null && safeUrl(link.target_id));
}
