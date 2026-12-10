import type { Document, Types } from 'mongoose';

/** A reference to a BOS Space. The Space's data lives in BOS; `name` is a display snapshot. */
export interface IChatProjectSpace {
  space_id: string;
  name: string;
  added_at: Date;
}

export interface IChatProject {
  _id?: Types.ObjectId;
  name: string;
  description?: string;
  instructions?: string;
  contextRevision?: number;
  file_ids?: string[];
  spaces?: IChatProjectSpace[];
  hasInstructions?: boolean;
  fileCount?: number;
  user: string;
  conversationCount: number;
  lastConversationAt?: Date | null;
  lastConversationId?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
  tenantId?: string;
}

export interface IChatProjectDocument extends Omit<IChatProject, '_id'>, Document {}
