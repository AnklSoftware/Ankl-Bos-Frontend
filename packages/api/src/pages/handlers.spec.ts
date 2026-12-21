import { MAX_PAGE_HTML_BYTES, MAX_PAGE_TITLE_LENGTH } from 'librechat-data-provider';
import type { IPage } from '@librechat/data-schemas';
import type { Response } from 'express';
import { createPageHandlers, PageErrorCodes } from './handlers';

const created = new Date('2026-12-20T10:00:00.000Z');
const updated = new Date('2026-12-21T10:00:00.000Z');
const page: IPage = {
  pageId: 'page-1',
  user: 'owner',
  tenantId: 'tenant-a',
  title: 'Q4 revenue',
  html: '<!doctype html><title>Q4</title>',
  conversationId: 'convo-1',
  createdAt: created,
  updatedAt: updated,
};

function request(overrides: Record<string, unknown> = {}) {
  return { user: { id: 'owner' }, params: {}, query: {}, body: {}, ...overrides } as never;
}

function response() {
  const result = { status: 200, body: undefined as unknown };
  const res = {
    status: jest.fn((status: number) => {
      result.status = status;
      return res;
    }),
    json: jest.fn((body: unknown) => {
      result.body = body;
      return res;
    }),
  } as unknown as Response;
  return { res, result };
}

function setup() {
  const deps = {
    listPages: jest.fn().mockResolvedValue([page]),
    getPage: jest.fn().mockResolvedValue(page),
    createPage: jest.fn().mockResolvedValue(page),
    updatePage: jest.fn().mockResolvedValue(page),
    deletePage: jest.fn().mockResolvedValue(true),
  };
  return { deps, handlers: createPageHandlers(deps) };
}

const wire = {
  pageId: 'page-1',
  title: 'Q4 revenue',
  conversationId: 'convo-1',
  createdAt: created.toISOString(),
  updatedAt: updated.toISOString(),
};

describe('page handlers', () => {
  it('lists the caller pages as summaries with ISO dates', async () => {
    const { deps, handlers } = setup();
    const { res, result } = response();

    await handlers.listPages(request(), res);

    expect(deps.listPages).toHaveBeenCalledWith('owner');
    expect(result).toEqual({ status: 200, body: { pages: [wire] } });
  });

  it('returns the page without owner or tenant fields', async () => {
    const { deps, handlers } = setup();
    const { res, result } = response();

    await handlers.getPage(request({ params: { pageId: 'page-1' } }), res);

    expect(deps.getPage).toHaveBeenCalledWith('owner', 'page-1');
    expect(result).toEqual({ status: 200, body: { ...wire, html: page.html } });
  });

  it('answers another user page as not found', async () => {
    const { deps, handlers } = setup();
    deps.getPage.mockResolvedValue(null);
    deps.updatePage.mockResolvedValue(null);
    deps.deletePage.mockResolvedValue(false);
    const params = { pageId: 'page-1' };

    for (const handler of [handlers.getPage, handlers.deletePage]) {
      const { res, result } = response();
      await handler(request({ params }), res);
      expect(result).toEqual({ status: 404, body: { code: PageErrorCodes.notFound } });
    }
    const { res, result } = response();
    await handlers.updatePage(request({ params, body: { title: 'x' } }), res);
    expect(result).toEqual({ status: 404, body: { code: PageErrorCodes.notFound } });
  });

  it('creates a page with a trimmed title and optional references', async () => {
    const { deps, handlers } = setup();
    const { res, result } = response();

    await handlers.createPage(
      request({ body: { title: '  Q4 revenue ', html: page.html, conversationId: 'convo-1' } }),
      res,
    );

    expect(deps.createPage).toHaveBeenCalledWith('owner', {
      title: 'Q4 revenue',
      html: page.html,
      conversationId: 'convo-1',
    });
    expect(result.status).toBe(201);
  });

  it.each([
    ['a blank title', { title: '  ', html: '<p>x</p>' }, 400, PageErrorCodes.invalidTitle],
    [
      'a long title',
      { title: 'x'.repeat(MAX_PAGE_TITLE_LENGTH + 1), html: '<p>x</p>' },
      400,
      PageErrorCodes.invalidTitle,
    ],
    ['empty html', { title: 'T', html: ' ' }, 400, PageErrorCodes.invalidHtml],
    ['non-string html', { title: 'T', html: 42 }, 400, PageErrorCodes.invalidHtml],
    [
      'oversized html',
      { title: 'T', html: 'x'.repeat(MAX_PAGE_HTML_BYTES + 1) },
      413,
      PageErrorCodes.tooLarge,
    ],
    [
      'an object reference',
      { title: 'T', html: '<p>x</p>', messageId: { $ne: null } },
      400,
      PageErrorCodes.invalidReference,
    ],
  ])('rejects %s before persistence', async (_label, body, status, code) => {
    const { deps, handlers } = setup();
    const { res, result } = response();

    await handlers.createPage(request({ body }), res);

    expect(result).toEqual({ status, body: { code } });
    expect(deps.createPage).not.toHaveBeenCalled();
  });

  it('measures the size cap in UTF-8 bytes and reads it from config', async () => {
    const { deps, handlers } = setup();
    const { res, result } = response();
    const config = { pages: { maxHtmlBytes: 10 } };

    await handlers.createPage(request({ config, body: { title: 'T', html: 'é'.repeat(6) } }), res);

    expect(result).toEqual({ status: 413, body: { code: PageErrorCodes.tooLarge } });
    expect(deps.createPage).not.toHaveBeenCalled();
  });

  it('updates only the provided fields and refuses an empty update', async () => {
    const { deps, handlers } = setup();
    const params = { pageId: 'page-1' };

    const empty = response();
    await handlers.updatePage(request({ params, body: {} }), empty.res);
    expect(empty.result).toEqual({ status: 400, body: { code: PageErrorCodes.emptyUpdate } });

    const ok = response();
    await handlers.updatePage(request({ params, body: { title: ' New ' } }), ok.res);
    expect(deps.updatePage).toHaveBeenCalledWith('owner', 'page-1', { title: 'New' });
    expect(ok.result.status).toBe(200);
  });

  it('deletes the caller page and echoes its id', async () => {
    const { deps, handlers } = setup();
    const { res, result } = response();

    await handlers.deletePage(request({ params: { pageId: 'page-1' } }), res);

    expect(deps.deletePage).toHaveBeenCalledWith('owner', 'page-1');
    expect(result).toEqual({ status: 200, body: { pageId: 'page-1' } });
  });

  it('hides storage failures behind a stable code', async () => {
    const { deps, handlers } = setup();
    deps.listPages.mockRejectedValue(new Error('connection to db-host:27017 refused'));
    const { res, result } = response();

    await handlers.listPages(request(), res);

    expect(result).toEqual({ status: 500, body: { code: PageErrorCodes.failed } });
  });
});
