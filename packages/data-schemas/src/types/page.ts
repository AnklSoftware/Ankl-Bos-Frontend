import type { Document } from 'mongoose';

/** A saved HTML page (an ANKL Space), owned by one user. */
export interface IPage {
  pageId: string;
  user: string;
  title: string;
  html: string;
  conversationId?: string;
  messageId?: string;
  tenantId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type IPageSummary = Omit<IPage, 'html'>;

export interface IPageDocument extends IPage, Document {}
