import { request } from 'librechat-data-provider';
import { runCardAction, unescape, INTENTS } from '../actions';

jest.mock('librechat-data-provider', () => ({
  ...jest.requireActual('librechat-data-provider'),
  request: { get: jest.fn(), post: jest.fn() },
}));

const post = request.post as jest.Mock;

describe('unescape', () => {
  it('reverses the entity escaping BOS applies, deeply', () => {
    expect(
      unescape({ name: 'R&amp;D', list: ['&lt;b&gt;', '&quot;x&quot;'], n: 3, ok: true }),
    ).toEqual({ name: 'R&D', list: ['<b>', '"x"'], n: 3, ok: true });
  });

  it('does not double-unescape', () => {
    expect(unescape('&amp;lt;')).toBe('&lt;');
  });
});

describe('runCardAction', () => {
  beforeEach(() => post.mockReset());

  it('sends a prompt verbatim as the next turn', async () => {
    await expect(
      runCardAction({ type: 'prompt', payload: { prompt: 'Show Q3 by region' } }),
    ).resolves.toEqual({ kind: 'ask', text: 'Show Q3 by region' });
  });

  it('asks for the exact tool call with unescaped params', async () => {
    const outcome = await runCardAction({
      type: 'tool',
      payload: { toolName: 'query', params: { dataset: 'R&amp;D' } },
    });
    expect(outcome.kind).toBe('ask');
    expect(outcome.kind === 'ask' && outcome.text).toContain('`query`');
    expect(outcome.kind === 'ask' && outcome.text).toContain('"dataset": "R&D"');
  });

  it('posts ankl:lock to the metrics lock route', async () => {
    post.mockResolvedValue({ metric_id: 'm1' });
    const params = { name: 'Revenue', measure: 'amount' };
    await expect(
      runCardAction({ type: 'intent', payload: { intent: 'ankl:lock', params } }),
    ).resolves.toEqual({ kind: 'done', intent: 'ankl:lock' });
    expect(post).toHaveBeenCalledWith(INTENTS['ankl:lock'], params);
  });

  it('reports the server status and code when BOS refuses', async () => {
    post.mockRejectedValue({ response: { status: 403, data: { error: 'forbidden' } } });
    await expect(
      runCardAction({ type: 'intent', payload: { intent: 'ankl:lock', params: {} } }),
    ).resolves.toEqual({ kind: 'failed', intent: 'ankl:lock', status: 403, code: 'forbidden' });
  });

  it('refuses unknown intents without calling BOS', async () => {
    await expect(
      runCardAction({ type: 'intent', payload: { intent: 'ankl:delete_all', params: {} } }),
    ).resolves.toEqual({
      kind: 'failed',
      intent: 'ankl:delete_all',
      status: 0,
      code: 'unknown_intent',
    });
    expect(post).not.toHaveBeenCalled();
  });

  it('reports a network failure as unreachable', async () => {
    post.mockRejectedValue(new TypeError('Network Error'));
    await expect(
      runCardAction({ type: 'intent', payload: { intent: 'ankl:ingest', params: {} } }),
    ).resolves.toEqual({ kind: 'failed', intent: 'ankl:ingest', status: 0, code: 'unreachable' });
  });

  it('ignores an empty prompt and other action types', async () => {
    await expect(runCardAction({ type: 'prompt', payload: { prompt: '  ' } })).resolves.toEqual({
      kind: 'ignored',
    });
    await expect(
      runCardAction({ type: 'link', payload: { url: 'https://x.test' } }),
    ).resolves.toEqual({ kind: 'ignored' });
  });
});
