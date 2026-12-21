import { randomUUID } from 'node:crypto';
import type { Model } from 'mongoose';
import type { IPage, IPageDocument, IPageSummary } from '~/types';

export type CreatePageInput = {
  title: string;
  html: string;
  conversationId?: string;
  messageId?: string;
};

export type UpdatePageInput = { title?: string; html?: string };

export interface PageMethods {
  createPage(user: string, input: CreatePageInput): Promise<IPage>;
  /** The user's pages, newest first, without their HTML. */
  listPages(user: string): Promise<IPageSummary[]>;
  /** `null` when the page is absent or owned by someone else. */
  getPage(user: string, pageId: string): Promise<IPage | null>;
  /** `null` when the page is absent or owned by someone else. */
  updatePage(user: string, pageId: string, input: UpdatePageInput): Promise<IPage | null>;
  /** Whether the user's page existed and was removed. */
  deletePage(user: string, pageId: string): Promise<boolean>;
  deleteUserPages(user: string): Promise<number>;
}

const summaryFields = { _id: 0, __v: 0, html: 0 } as const;
const pageFields = { _id: 0, __v: 0 } as const;

export function createPageMethods(mongoose: typeof import('mongoose')): PageMethods {
  const model = () => mongoose.models.Page as Model<IPageDocument>;

  async function createPage(user: string, input: CreatePageInput): Promise<IPage> {
    const doc = await model().create({
      pageId: randomUUID(),
      user,
      title: input.title,
      html: input.html,
      ...(input.conversationId && { conversationId: input.conversationId }),
      ...(input.messageId && { messageId: input.messageId }),
    });
    const { _id, __v, ...page } = doc.toObject() as IPage & { _id: unknown; __v?: number };
    return page;
  }

  async function listPages(user: string): Promise<IPageSummary[]> {
    return await model()
      .find({ user }, summaryFields)
      .sort({ createdAt: -1, _id: -1 })
      .lean<IPageSummary[]>();
  }

  async function getPage(user: string, pageId: string): Promise<IPage | null> {
    return await model().findOne({ user, pageId }, pageFields).lean<IPage>();
  }

  async function updatePage(
    user: string,
    pageId: string,
    input: UpdatePageInput,
  ): Promise<IPage | null> {
    const $set: UpdatePageInput = {};
    if (input.title !== undefined) {
      $set.title = input.title;
    }
    if (input.html !== undefined) {
      $set.html = input.html;
    }
    return await model()
      .findOneAndUpdate({ user, pageId }, { $set }, { new: true, projection: pageFields })
      .lean<IPage>();
  }

  async function deletePage(user: string, pageId: string): Promise<boolean> {
    const result = await model().deleteOne({ user, pageId });
    return result.deletedCount > 0;
  }

  async function deleteUserPages(user: string): Promise<number> {
    const result = await model().deleteMany({ user });
    return result.deletedCount;
  }

  return { createPage, listPages, getPage, updatePage, deletePage, deleteUserPages };
}
