import { logger } from '@librechat/data-schemas';
import type { Request, Response } from 'express';
import type { BosFetch, BosTokens } from './token';

export interface BosProxyOptions {
  /** BOS BFF base without a trailing slash, e.g. `http://ankl-mcp:8000/api/ankl`. */
  base: string;
  enabled: boolean;
  tokens: BosTokens;
  fetch?: BosFetch;
}

type ProxyRequest = Request & { user?: { email?: string } };

/** Token exchange is server-to-server only; the browser never reaches it through the proxy. */
const BLOCKED = /^\/auth(\/|$)/i;

/**
 * Forwards `/api/ankl/*` to the BOS BFF under the signed-in user's BOS token. Every request is
 * rebuilt on the configured base, so it can reach only BOS; BOS owns auth and unknown routes.
 */
export function createBosProxy(options: BosProxyOptions) {
  const { base, enabled, tokens } = options;
  const send: BosFetch = options.fetch ?? fetch;
  const pinned = new URL(base);

  return async function proxy(req: ProxyRequest, res: Response): Promise<void> {
    if (!enabled) {
      res.status(404).json({ error: 'not_found' });
      return;
    }

    const split = req.url.indexOf('?');
    const path = split === -1 ? req.url : req.url.slice(0, split);
    const query = split === -1 ? '' : req.url.slice(split);

    let decoded: string;
    try {
      decoded = decodeURIComponent(path);
    } catch {
      res.status(400).json({ error: 'bad_request' });
      return;
    }
    if (decoded.includes('..') || decoded.includes('\\')) {
      res.status(400).json({ error: 'bad_request' });
      return;
    }
    if (BLOCKED.test(decoded)) {
      res.status(404).json({ error: 'not_found' });
      return;
    }

    let url: URL;
    try {
      url = new URL(base + path + query);
    } catch {
      res.status(400).json({ error: 'bad_request' });
      return;
    }
    if (url.origin !== pinned.origin || !url.pathname.startsWith(pinned.pathname)) {
      res.status(400).json({ error: 'bad_request' });
      return;
    }

    const email = req.user?.email;
    try {
      const auth = await tokens.get(email);
      if (!auth.ok) {
        if (auth.error.code === 'unknown_user') {
          res.status(403).json({ error: 'unknown_user' });
          return;
        }
        res.status(502).json({ error: 'ankl_auth_unavailable' });
        return;
      }

      const headers: Record<string, string> = {};
      if (auth.token) {
        headers.authorization = `Bearer ${auth.token}`;
      }
      const init: RequestInit = { method: req.method, headers };
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        headers['content-type'] = 'application/json';
        init.body = JSON.stringify(req.body ?? {});
      }

      const upstream = await send(url, init);
      if (upstream.status === 401 && auth.token) {
        tokens.evict(email);
      }
      const body = await upstream.text();
      res.status(upstream.status);
      const type = upstream.headers.get('content-type');
      if (type) {
        res.set('content-type', type);
      }
      res.send(body);
    } catch (error) {
      logger.error('[ankl] BOS request failed', error instanceof Error ? error.name : 'unknown');
      res.status(502).json({ error: 'ankl_api_unreachable' });
    }
  };
}
