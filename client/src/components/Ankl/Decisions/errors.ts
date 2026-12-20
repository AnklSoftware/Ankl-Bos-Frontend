import type { TranslationKeys } from '~/hooks';
import { AnklError } from '../api/anklClient';

const CODES: Record<string, TranslationKeys> = {
  forbidden: 'com_ankl_decisions_forbidden',
  decision_not_permitted: 'com_ankl_decisions_forbidden',
  alternatives_required: 'com_ankl_decisions_alternatives_required',
  assumptions_required: 'com_ankl_decisions_assumptions_required',
  invalid_kind: 'com_ankl_memory_invalid_kind',
  too_large: 'com_ankl_memory_too_large',
  restricted_content: 'com_ankl_memory_restricted',
  not_found: 'com_ankl_memory_not_found',
};

/** Maps a BFF failure to a localized message key, falling back to a generic one. */
export function errorKey(err: unknown, fallback: TranslationKeys): TranslationKeys {
  if (!(err instanceof AnklError)) {
    return fallback;
  }
  if (err.status === 403) {
    return 'com_ankl_decisions_forbidden';
  }
  return CODES[err.code] ?? fallback;
}
