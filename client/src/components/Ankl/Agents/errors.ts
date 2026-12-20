import type { TranslationKeys } from '~/hooks';
import { AnklError } from '../api/anklClient';

const CODES: Record<string, TranslationKeys> = {
  unauthorized: 'com_ankl_agents_unauthorized',
  not_owner: 'com_ankl_agents_forbidden',
  tool_unauthorized: 'com_ankl_agents_forbidden',
  not_latest_version: 'com_ankl_agents_conflict',
  invalid_transition: 'com_ankl_agents_conflict',
  agent_retired: 'com_ankl_agents_conflict',
  invalid_agent: 'com_ankl_agents_invalid',
  invalid_body: 'com_ankl_agents_invalid',
  restricted_content: 'com_ankl_agents_restricted',
  agent_authority_exceeded: 'com_ankl_agents_restricted',
  field_access_denied: 'com_ankl_agents_restricted',
  agent_not_found: 'com_ankl_agents_not_found',
  fanout_too_large: 'com_ankl_agents_run_too_many',
  invalid_request: 'com_ankl_agents_invalid',
};

/** Maps a BFF failure to a localized message key (401/403/409 first, then stable codes). */
export function errorKey(err: unknown, fallback: TranslationKeys): TranslationKeys {
  if (!(err instanceof AnklError)) {
    return fallback;
  }
  if (err.status === 401) {
    return 'com_ankl_agents_unauthorized';
  }
  if (err.status === 403) {
    return 'com_ankl_agents_forbidden';
  }
  if (err.status === 409) {
    return 'com_ankl_agents_conflict';
  }
  return CODES[err.code] ?? fallback;
}
