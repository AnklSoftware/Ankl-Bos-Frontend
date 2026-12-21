import { logger } from '@librechat/data-schemas';
import { MAX_PAGE_HTML_BYTES, MAX_PAGE_TITLE_LENGTH } from 'librechat-data-provider';
import type {
  IPage,
  AppConfig,
  PageMethods,
  IPageSummary,
  CreatePageInput,
  UpdatePageInput,
} from '@librechat/data-schemas';
import type { TPage, TPageSummary } from 'librechat-data-provider';
import type { Request, Response } from 'express';

/** Stable codes a client may map to localized copy. */
export const PageErrorCodes = {
  notFound: 'PAGE_NOT_FOUND',
  invalidTitle: 'PAGE_INVALID_TITLE',
  invalidHtml: 'PAGE_INVALID_HTML',
  tooLarge: 'PAGE_TOO_LARGE',
  invalidReference: 'PAGE_INVALID_REFERENCE',
  emptyUpdate: 'PAGE_EMPTY_UPDATE',
  failed: 'PAGE_REQUEST_FAILED',
} as const;

type PageErrorCode = (typeof PageErrorCodes)[keyof typeof PageErrorCodes];

const MAX_REFERENCE_LENGTH = 200;

interface PageRequest extends Request {
  user?: { id: string };
  config?: AppConfig;
}

type Deps = Pick<PageMethods, 'createPage' | 'listPages' | 'getPage' | 'updatePage' | 'deletePage'>;

type Parsed<T> = { ok: true; value: T } | { ok: false; status: number; code: PageErrorCode };

const fail = (status: number, code: PageErrorCode): Parsed<never> => ({ ok: false, status, code });

const send = (res: Response, status: number, code: PageErrorCode): Response =>
  res.status(status).json({ code });

const iso = (date?: Date): string => (date ?? new Date(0)).toISOString();

function toSummary(page: IPageSummary): TPageSummary {
  return {
    pageId: page.pageId,
    title: page.title,
    ...(page.conversationId && { conversationId: page.conversationId }),
    ...(page.messageId && { messageId: page.messageId }),
    createdAt: iso(page.createdAt),
    updatedAt: iso(page.updatedAt),
  };
}

const toPage = (page: IPage): TPage => ({ ...toSummary(page), html: page.html });

function parseTitle(value: unknown): Parsed<string> {
  const title = typeof value === 'string' ? value.trim() : '';
  if (!title || title.length > MAX_PAGE_TITLE_LENGTH) {
    return fail(400, PageErrorCodes.invalidTitle);
  }
  return { ok: true, value: title };
}

function parseHtml(value: unknown, maxBytes: number): Parsed<string> {
  if (typeof value !== 'string' || !value.trim()) {
    return fail(400, PageErrorCodes.invalidHtml);
  }
  if (Buffer.byteLength(value, 'utf8') > maxBytes) {
    return fail(413, PageErrorCodes.tooLarge);
  }
  return { ok: true, value };
}

function parseReference(value: unknown): Parsed<string | undefined> {
  if (value === undefined || value === null || value === '') {
    return { ok: true, value: undefined };
  }
  if (typeof value !== 'string' || value.length > MAX_REFERENCE_LENGTH) {
    return fail(400, PageErrorCodes.invalidReference);
  }
  return { ok: true, value };
}

const maxBytes = (req: PageRequest): number =>
  req.config?.pages?.maxHtmlBytes ?? MAX_PAGE_HTML_BYTES;

function parseCreate(req: PageRequest): Parsed<CreatePageInput> {
  const body = req.body ?? {};
  const title = parseTitle(body.title);
  if (!title.ok) {
    return title;
  }
  const html = parseHtml(body.html, maxBytes(req));
  if (!html.ok) {
    return html;
  }
  const conversationId = parseReference(body.conversationId);
  if (!conversationId.ok) {
    return conversationId;
  }
  const messageId = parseReference(body.messageId);
  if (!messageId.ok) {
    return messageId;
  }
  return {
    ok: true,
    value: {
      title: title.value,
      html: html.value,
      ...(conversationId.value && { conversationId: conversationId.value }),
      ...(messageId.value && { messageId: messageId.value }),
    },
  };
}

function parseUpdate(req: PageRequest): Parsed<UpdatePageInput> {
  const body = req.body ?? {};
  const input: UpdatePageInput = {};
  if (body.title !== undefined) {
    const title = parseTitle(body.title);
    if (!title.ok) {
      return title;
    }
    input.title = title.value;
  }
  if (body.html !== undefined) {
    const html = parseHtml(body.html, maxBytes(req));
    if (!html.ok) {
      return html;
    }
    input.html = html.value;
  }
  if (input.title === undefined && input.html === undefined) {
    return fail(400, PageErrorCodes.emptyUpdate);
  }
  return { ok: true, value: input };
}

/**
 * Owner-only handlers for `/api/pages`. Every lookup is scoped to `req.user.id`,
 * so another user's page answers exactly like a missing one.
 */
type Handler = (req: PageRequest, res: Response) => Promise<Response>;

export type PageHandlers = {
  listPages: Handler;
  getPage: Handler;
  createPage: Handler;
  updatePage: Handler;
  deletePage: Handler;
};

export function createPageHandlers(deps: Deps): PageHandlers {
  async function listPages(req: PageRequest, res: Response): Promise<Response> {
    try {
      const pages = await deps.listPages(req.user?.id ?? '');
      return res.status(200).json({ pages: pages.map(toSummary) });
    } catch (error) {
      logger.error('[pages] Error listing pages', error);
      return send(res, 500, PageErrorCodes.failed);
    }
  }

  async function getPage(req: PageRequest, res: Response): Promise<Response> {
    try {
      const page = await deps.getPage(req.user?.id ?? '', req.params.pageId);
      if (!page) {
        return send(res, 404, PageErrorCodes.notFound);
      }
      return res.status(200).json(toPage(page));
    } catch (error) {
      logger.error('[pages] Error getting page', error);
      return send(res, 500, PageErrorCodes.failed);
    }
  }

  async function createPage(req: PageRequest, res: Response): Promise<Response> {
    const parsed = parseCreate(req);
    if (!parsed.ok) {
      return send(res, parsed.status, parsed.code);
    }
    try {
      const page = await deps.createPage(req.user?.id ?? '', parsed.value);
      return res.status(201).json(toPage(page));
    } catch (error) {
      logger.error('[pages] Error creating page', error);
      return send(res, 500, PageErrorCodes.failed);
    }
  }

  async function updatePage(req: PageRequest, res: Response): Promise<Response> {
    const parsed = parseUpdate(req);
    if (!parsed.ok) {
      return send(res, parsed.status, parsed.code);
    }
    try {
      const page = await deps.updatePage(req.user?.id ?? '', req.params.pageId, parsed.value);
      if (!page) {
        return send(res, 404, PageErrorCodes.notFound);
      }
      return res.status(200).json(toPage(page));
    } catch (error) {
      logger.error('[pages] Error updating page', error);
      return send(res, 500, PageErrorCodes.failed);
    }
  }

  async function deletePage(req: PageRequest, res: Response): Promise<Response> {
    const { pageId } = req.params;
    try {
      const deleted = await deps.deletePage(req.user?.id ?? '', pageId);
      if (!deleted) {
        return send(res, 404, PageErrorCodes.notFound);
      }
      return res.status(200).json({ pageId });
    } catch (error) {
      logger.error('[pages] Error deleting page', error);
      return send(res, 500, PageErrorCodes.failed);
    }
  }

  return { listPages, getPage, createPage, updatePage, deletePage };
}
