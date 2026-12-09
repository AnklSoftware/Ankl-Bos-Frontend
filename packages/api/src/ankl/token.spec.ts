import { createBosTokens } from './token';

const base = 'http://bos.test/api/ankl';

function reply(status: number, body: unknown = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('createBosTokens', () => {
  it('skips exchange when no service key is configured', async () => {
    const fetch = jest.fn();
    const tokens = createBosTokens({ base, fetch });
    await expect(tokens.get('a@x.com')).resolves.toEqual({ ok: true, token: null });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('exchanges the normalized email with the service key and caches until near expiry', async () => {
    let now = 1_000_000;
    const fetch = jest
      .fn()
      .mockImplementation(() => reply(200, { token: 't1', expires_at: 1_000 + 3600 }));
    const tokens = createBosTokens({ base, key: 'secret', fetch, now: () => now });

    await expect(tokens.get(' A@X.com ')).resolves.toEqual({ ok: true, token: 't1' });
    await expect(tokens.get('a@x.com')).resolves.toEqual({ ok: true, token: 't1' });
    expect(fetch).toHaveBeenCalledTimes(1);

    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(`${base}/auth/token`);
    expect(init.headers['x-ankl-service-key']).toBe('secret');
    expect(JSON.parse(init.body)).toEqual({ email: 'a@x.com' });

    now = (1_000 + 3600 - 30) * 1000;
    fetch.mockImplementation(() => reply(200, { token: 't2', expires_at: 9_999_999 }));
    await expect(tokens.get('a@x.com')).resolves.toEqual({ ok: true, token: 't2' });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('shares one in-flight exchange between concurrent requests', async () => {
    const fetch = jest.fn().mockImplementation(() => reply(200, { token: 't', expires_at: 9e9 }));
    const tokens = createBosTokens({ base, key: 'k', fetch });
    await Promise.all([tokens.get('a@x.com'), tokens.get('a@x.com'), tokens.get('a@x.com')]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('refetches after evict', async () => {
    const fetch = jest.fn().mockImplementation(() => reply(200, { token: 't', expires_at: 9e9 }));
    const tokens = createBosTokens({ base, key: 'k', fetch });
    await tokens.get('a@x.com');
    tokens.evict('A@x.com');
    await tokens.get('a@x.com');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('maps BOS outcomes: 503 off, 403 unknown user, 401 misconfigured', async () => {
    const fetch = jest.fn();
    const tokens = createBosTokens({ base, key: 'k', fetch });

    fetch.mockResolvedValueOnce(reply(503, { error: 'token_exchange_disabled' }));
    await expect(tokens.get('a@x.com')).resolves.toEqual({ ok: true, token: null });

    fetch.mockResolvedValueOnce(reply(403, { error: 'unknown_user' }));
    await expect(tokens.get('a@x.com')).resolves.toEqual({
      ok: false,
      error: { code: 'unknown_user' },
    });

    fetch.mockResolvedValueOnce(reply(401, { error: 'unauthorized' }));
    await expect(tokens.get('a@x.com')).resolves.toEqual({
      ok: false,
      error: { code: 'misconfigured' },
    });
  });

  it('treats a missing email as an unknown user without calling BOS', async () => {
    const fetch = jest.fn();
    const tokens = createBosTokens({ base, key: 'k', fetch });
    await expect(tokens.get(undefined)).resolves.toEqual({
      ok: false,
      error: { code: 'unknown_user' },
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('throws on a malformed success body and on network failure', async () => {
    const fetch = jest.fn().mockResolvedValueOnce(reply(200, { token: 1 }));
    const tokens = createBosTokens({ base, key: 'k', fetch });
    await expect(tokens.get('a@x.com')).rejects.toThrow('unexpected body');

    fetch.mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(tokens.get('a@x.com')).rejects.toThrow('fetch failed');
  });
});
