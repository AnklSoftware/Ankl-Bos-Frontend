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

/** BOS intent → BFF route. Add new `ankl:` intents here as BOS ships them. */
export const INTENTS: Record<string, string> = {
  'ankl:lock': '/api/ankl/metrics/lock',
  'ankl:ingest': '/api/ankl/ingest',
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
  | { kind: 'done'; intent: string }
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
  try {
    await postJson(route, params ?? {});
    return { kind: 'done', intent };
  } catch (err) {
    if (err instanceof AnklError) {
      return { kind: 'failed', intent, status: err.status, code: err.code };
    }
    return { kind: 'failed', intent, status: 0, code: 'unreachable' };
  }
}
