import { Model } from 'mongoose';
import type { IPageDocument } from '~/types';
import { applyTenantIsolation } from '~/models/plugins/tenantIsolation';
import pageSchema from '~/schema/page';

export function createPageModel(mongoose: typeof import('mongoose')): Model<IPageDocument> {
  applyTenantIsolation(pageSchema);
  return mongoose.models.Page || mongoose.model<IPageDocument>('Page', pageSchema, 'pages');
}
