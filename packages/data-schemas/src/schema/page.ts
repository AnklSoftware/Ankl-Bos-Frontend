import { Schema } from 'mongoose';
import type { IPageDocument } from '~/types';

const pageSchema: Schema<IPageDocument> = new Schema<IPageDocument>(
  {
    pageId: { type: String, required: true },
    user: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    html: { type: String, required: true },
    conversationId: { type: String },
    messageId: { type: String },
    tenantId: { type: String, index: true },
  },
  { timestamps: true },
);

pageSchema.index({ pageId: 1, tenantId: 1 }, { unique: true });
pageSchema.index({ user: 1, createdAt: -1, _id: -1 });

export default pageSchema;
