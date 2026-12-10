import express from 'express';
import request from 'supertest';
import type { BosTokens, BosTokenResult } from './token';
import { createBosProxy } from './proxy';

const base = 'http://bos.test/api/ankl';

function stubTokens(result: BosTokenResult): BosTokens & { evict: jest.Mock; get: jest.Mock } {
  return { get: jest.fn().mockResolvedValue(result), evict: jest.fn() };
}

function app(tokens: BosTokens, fetch: jest.Mock, enabled = true) {
  const server = express();
  server.use(express.json());
  server.use((req, _res, next) => {
    (req as express.Request & { user?: { email: string } }).user = { email: 'owner@x.com' };
    next();
  });
  server.use('/api/ankl', createBosProxy({ base, enabled, tokens, fetch }));
  return server;
}

const ok = () =>
  new Response('{"spaces":[]}', { status: 200, headers: { 'content-type': 'application/json' } });

describe('createBosProxy', () => {
  it('returns 404 when disabled', async () => {
    const fetch = jest.fn();
    await request(app(stubTokens({ ok: true, token: 't' }), fetch, false))
      .get('/api/ankl/spaces')
      .expect(404);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('forwards with the user bearer token and passes the response through', async () => {
    const fetch = jest.fn().mockResolvedValue(ok());
    const tokens = stubTokens({ ok: true, token: 'tok' });
    const res = await request(app(tokens, fetch)).get('/api/ankl/spaces?pinned=1').expect(200);

    expect(res.body).toEqual({ spaces: [] });
    expect(tokens.get).toHaveBeenCalledWith('owner@x.com');
    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toBe(`${base}/spaces?pinned=1`);
    expect(init.headers.authorization).toBe('Bearer tok');
  });

  it('sends no authorization header when exchange is off', async () => {
    const fetch = jest.fn().mockResolvedValue(ok());
    await request(app(stubTokens({ ok: true, token: null }), fetch)).get('/api/ankl/spaces');
    expect(fetch.mock.calls[0][1].headers.authorization).toBeUndefined();
  });

  it('forwards JSON bodies on writes', async () => {
    const fetch = jest.fn().mockResolvedValue(ok());
    await request(app(stubTokens({ ok: true, token: 't' }), fetch))
      .post('/api/ankl/metrics/lock')
      .send({ name: 'Revenue' });
    const init = fetch.mock.calls[0][1];
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ name: 'Revenue' });
  });

  it('refuses unknown users with 403 and never calls BOS', async () => {
    const fetch = jest.fn();
    const res = await request(
      app(stubTokens({ ok: false, error: { code: 'unknown_user' } }), fetch),
    ).get('/api/ankl/spaces');
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'unknown_user' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('returns 502 when exchange is misconfigured or BOS is unreachable', async () => {
    const fetch = jest.fn();
    await request(app(stubTokens({ ok: false, error: { code: 'misconfigured' } }), fetch))
      .get('/api/ankl/spaces')
      .expect(502, { error: 'ankl_auth_unavailable' });

    fetch.mockRejectedValue(new TypeError('fetch failed'));
    const res = await request(app(stubTokens({ ok: true, token: 't' }), fetch)).get(
      '/api/ankl/spaces',
    );
    expect(res.status).toBe(502);
    expect(res.body).toEqual({ error: 'ankl_api_unreachable' });
  });

  it('evicts the cached token when BOS rejects it', async () => {
    const fetch = jest.fn().mockResolvedValue(new Response('{}', { status: 401 }));
    const tokens = stubTokens({ ok: true, token: 'stale' });
    await request(app(tokens, fetch)).get('/api/ankl/spaces').expect(401);
    expect(tokens.evict).toHaveBeenCalledWith('owner@x.com');
  });

  it.each(['/api/ankl/auth/token', '/api/ankl/AUTH/token', '/api/ankl/auth'])(
    'blocks the token exchange route %s',
    async (path) => {
      const fetch = jest.fn();
      await request(app(stubTokens({ ok: true, token: 't' }), fetch))
        .post(path)
        .expect(404);
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it.each(['/api/ankl/spaces/..%2fadmin', '/api/ankl/a%5cb', '/api/ankl/%E0%A4%A'])(
    'rejects traversal and malformed paths %s',
    async (path) => {
      const fetch = jest.fn();
      await request(app(stubTokens({ ok: true, token: 't' }), fetch))
        .get(path)
        .expect(400);
      expect(fetch).not.toHaveBeenCalled();
    },
  );
});
