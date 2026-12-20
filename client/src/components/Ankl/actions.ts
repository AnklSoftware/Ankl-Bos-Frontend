/**
 * [ANKL] Click handling for BOS interactive cards (`render_dashboard` choice_card/approve_card →
 * `ui://ankl/card/<uuid>`). Contract: ankl_bos/docs/integration/mcp-frontend-surface.md,
 * "Interactive cards".
 *
 * - `prompt` → sent as the user's next turn, verbatim.
 * - `tool` → the model is told to call that BOS tool with exactly these params (the client has no
 *   direct MCP tool-call path; BOS guarantees `toolName` is one of its own tools).
 * - `intent` `ankl:*` → POSTed to the mapped BFF route under the user's BOS token. An unknown
 *   `ankl:*` intent is refused, never handed to the model.
 *
 * BOS HTML-escapes action text for safe embedding, so every string is unescaped first.
 */
import type { UIActionResult } from '@mcp-ui/client';
import { AnklError, postJson } from './api/anklClient';

type Params = Record<string, unknown>;
type Route = (params: Params) => { path: string; body: Params } | null;

/** BOS write ids are opaque tokens; anything else is refused rather than put in a path. */
const writeId = (params: Params): string | null =>
  typeof params.write_id === 'string' && /^[\w-]{1,128}$/.test(params.write_id)
    ? params.write_id
    : null;

/**
 * BOS intent → BFF request. Add new `ankl:` intents here as BOS ships them. Returns null when
 * the card's params can't form a valid request.
 */
export const INTENTS: Record<string, Route> = {
  'ankl:lock': (params) => ({ path: '/api/ankl/metrics/lock', body: params }),
  'ankl:ingest': (params) => ({ path: '/api/ankl/ingest', body: params }),
  'ankl:approve_write': (params) => {
    const id = writeId(params);
    return id && typeof params.digest === 'string'
      ? { path: `/api/ankl/writes/${id}/approve`, body: { digest: params.digest } }
      : null;
  },
  'ankl:reject_write': (params) => {
    const id = writeId(params);
    return id ? { path: `/api/ankl/writes/${id}/reject`, body: {} } : null;
  },
};

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
};

export function unescape<T>(value: T): T {
  if (typeof value === 'string') {
    return value.replace(/&(?:amp|lt|gt|quot|#39|#x27);/g, (m) => ENTITIES[m]) as T;
  }
  if (Array.isArray(value)) {
    return value.map(unescape) as T;
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [unescape(key), unescape(item)]),
    ) as T;
  }
  return value;
}

export function isAnklResource(uri: unknown): boolean {
  return typeof uri === 'string' && uri.startsWith('ui://ankl/');
}

export type CardOutcome =
  | { kind: 'ask'; text: string }
  | { kind: 'done'; intent: string; ref?: string }
  | { kind: 'failed'; intent: string; status: number; code: string }
  | { kind: 'ignored' };

/** Resolves one card click. Intents run here; prompt and tool clicks return the turn to send. */
export async function runCardAction(raw: UIActionResult): Promise<CardOutcome> {
  const result = unescape(raw);
  if (result.type === 'prompt') {
    const prompt = result.payload.prompt?.trim();
    return prompt ? { kind: 'ask', text: prompt } : { kind: 'ignored' };
  }
  if (result.type === 'tool') {
    const { toolName, params } = result.payload;
    return {
      kind: 'ask',
      text: `Call the \`${toolName}\` tool with exactly these parameters:\n\n\`\`\`json\n${JSON.stringify(params ?? {}, null, 2)}\n\`\`\``,
    };
  }
  if (result.type !== 'intent') {
    return { kind: 'ignored' };
  }

  const { intent, params } = result.payload;
  const route = INTENTS[intent];
  if (!route) {
    return { kind: 'failed', intent, status: 0, code: 'unknown_intent' };
  }
  const call = route(params ?? {});
  if (!call) {
    return { kind: 'failed', intent, status: 0, code: 'invalid_params' };
  }
  try {
    const body = await postJson<Params, { result?: { external_ref?: unknown } }>(
      call.path,
      call.body,
    );
    const ref = body?.result?.external_ref;
    return { kind: 'done', intent, ...(typeof ref === 'string' && ref ? { ref } : {}) };
  } catch (err) {
    if (err instanceof AnklError) {
      return { kind: 'failed', intent, status: err.status, code: err.code };
    }
    return { kind: 'failed', intent, status: 0, code: 'unreachable' };
  }
}

const WRITES = new Set(['ankl:approve_write', 'ankl:reject_write']);

export type CardToastKey =
  | 'com_ankl_card_done'
  | 'com_ankl_card_locked'
  | 'com_ankl_card_write_approved'
  | 'com_ankl_card_write_approved_ref'
  | 'com_ankl_card_write_rejected'
  | 'com_ankl_card_write_failed'
  | 'com_ankl_card_not_completed'
  | 'com_ankl_card_unknown'
  | 'com_ankl_card_forbidden'
  | 'com_ankl_card_failed';

/** The toast for a finished intent: which localized message, with what values. */
export function cardToast(outcome: Extract<CardOutcome, { kind: 'done' | 'failed' }>): {
  status: 'success' | 'error';
  key: CardToastKey;
  vars?: Record<string, string>;
} {
  if (outcome.kind === 'done') {
    if (outcome.intent === 'ankl:lock') {
      return { status: 'success', key: 'com_ankl_card_locked' };
    }
    if (outcome.intent === 'ankl:reject_write') {
      return { status: 'success', key: 'com_ankl_card_write_rejected' };
    }
    if (outcome.intent === 'ankl:approve_write') {
      return outcome.ref
        ? { status: 'success', key: 'com_ankl_card_write_approved_ref', vars: { ref: outcome.ref } }
        : { status: 'success', key: 'com_ankl_card_write_approved' };
    }
    return { status: 'success', key: 'com_ankl_card_done' };
  }
  if (outcome.code === 'unknown_intent') {
    return { status: 'error', key: 'com_ankl_card_unknown' };
  }
  if (WRITES.has(outcome.intent)) {
    if (outcome.code === 'audit_failed') {
      return { status: 'error', key: 'com_ankl_card_not_completed' };
    }
    return { status: 'error', key: 'com_ankl_card_write_failed', vars: { code: outcome.code } };
  }
  if (outcome.status === 403) {
    return { status: 'error', key: 'com_ankl_card_forbidden' };
  }
  return { status: 'error', key: 'com_ankl_card_failed' };
}
