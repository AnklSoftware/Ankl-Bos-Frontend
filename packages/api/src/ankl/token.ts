import { logger } from '@librechat/data-schemas';

/**
 * Exchanging a user's email for a BOS token. `token: null` means exchange is off (no service key
 * here, or BOS answers 503), so the request goes out without a bearer and BOS applies its own
 * default identity, which production BOS refuses.
 */
export type BosTokenResult =
  | { ok: true; token: string | null }
  | { ok: false; error: { code: 'unknown_user' | 'misconfigured' } };

/** The slice of `fetch` the BOS client uses; injectable for tests. */
export type BosFetch = (input: string | URL, init?: RequestInit) => Promise<Response>;

export interface BosTokenOptions {
  /** BOS BFF base without a trailing slash, e.g. `http://ankl-mcp:8000/api/ankl`. */
  base: string;
  /** Shared secret BOS expects in `x-ankl-service-key`; unset turns exchange off. */
  key?: string;
  /** Seconds before expiry at which a cached token is replaced. */
  skew?: number;
  fetch?: BosFetch;
  now?: () => number;
}

export interface BosTokens {
  get(email: string | undefined): Promise<BosTokenResult>;
  evict(email: string | undefined): void;
}

interface Cached {
  token: string;
  /** Expiry in epoch seconds, as BOS reports it. */
  exp: number;
}

const normalize = (email: string | undefined) => (email ?? '').trim().toLowerCase();

/** Caches one BOS token per user and shares a single in-flight exchange between requests. */
export function createBosTokens(options: BosTokenOptions): BosTokens {
  const { base, key, skew = 60, now = Date.now } = options;
  const send: BosFetch = options.fetch ?? fetch;
  const cache = new Map<string, Cached>();
  const pending = new Map<string, Promise<BosTokenResult>>();
  let warned = false;

  async function exchange(email: string): Promise<BosTokenResult> {
    const res = await send(`${base}/auth/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-ankl-service-key': key ?? '' },
      body: JSON.stringify({ email }),
    });
    if (res.status === 503) {
      if (!warned) {
        warned = true;
        logger.warn('[ankl] BOS token exchange is disabled; set ANKL_SERVICE_KEY on BOS too');
      }
      return { ok: true, token: null };
    }
    if (res.status === 403) {
      return { ok: false, error: { code: 'unknown_user' } };
    }
    if (!res.ok) {
      logger.error(`[ankl] BOS token exchange failed with status ${res.status}`);
      return { ok: false, error: { code: 'misconfigured' } };
    }
    const body = (await res.json()) as { token?: unknown; expires_at?: unknown };
    if (typeof body.token !== 'string' || typeof body.expires_at !== 'number') {
      throw new Error('BOS token exchange returned an unexpected body');
    }
    cache.set(email, { token: body.token, exp: body.expires_at });
    return { ok: true, token: body.token };
  }

  return {
    async get(raw) {
      if (!key) {
        return { ok: true, token: null };
      }
      const email = normalize(raw);
      if (!email) {
        return { ok: false, error: { code: 'unknown_user' } };
      }
      const hit = cache.get(email);
      if (hit && hit.exp - skew > now() / 1000) {
        return { ok: true, token: hit.token };
      }
      const inflight = pending.get(email);
      if (inflight) {
        return inflight;
      }
      const next = exchange(email).finally(() => pending.delete(email));
      pending.set(email, next);
      return next;
    },
    evict(raw) {
      cache.delete(normalize(raw));
    },
  };
}
