import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { IPage } from '~/types';
import { createPageMethods, type PageMethods } from './page';
import { tenantStorage } from '~/config/tenantContext';
import { createModels } from '~/models';

let server: InstanceType<typeof MongoMemoryServer>;
let Page: mongoose.Model<IPage>;
let methods: PageMethods;
let modelNames: string[] = [];

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  const models = createModels(mongoose);
  modelNames = Object.keys(models);
  Object.assign(mongoose.models, models);
  Page = mongoose.models.Page as mongoose.Model<IPage>;
  methods = createPageMethods(mongoose);
  await mongoose.connect(server.getUri());
  await Page.syncIndexes();
});

afterAll(async () => {
  await mongoose.disconnect();
  await server?.stop();
  for (const name of modelNames) {
    delete mongoose.models[name];
  }
});

afterEach(async () => {
  await Page.deleteMany({});
});

const input = { title: 'Q4 revenue', html: '<!doctype html><title>Q4</title>' };

describe('page methods', () => {
  it('creates a page with a uuid and returns a plain record', async () => {
    const page = await methods.createPage('owner', { ...input, conversationId: 'c1' });

    expect(page.pageId).toMatch(/^[0-9a-f-]{36}$/);
    expect(page).toMatchObject({ user: 'owner', ...input, conversationId: 'c1' });
    expect(page.createdAt).toBeInstanceOf(Date);
    expect(page).not.toHaveProperty('_id');
    expect(page).not.toHaveProperty('messageId');
  });

  it('lists only the owner pages, newest first, without html', async () => {
    const first = await methods.createPage('owner', { ...input, title: 'first' });
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await methods.createPage('owner', { ...input, title: 'second' });
    await methods.createPage('other', input);

    const pages = await methods.listPages('owner');

    expect(pages.map((page) => page.pageId)).toEqual([second.pageId, first.pageId]);
    expect(pages[0]).not.toHaveProperty('html');
    expect(pages[0]).not.toHaveProperty('_id');
  });

  it('returns null rather than another user page', async () => {
    const page = await methods.createPage('owner', input);

    expect(await methods.getPage('owner', page.pageId)).toMatchObject(input);
    expect(await methods.getPage('other', page.pageId)).toBeNull();
    expect(await methods.getPage('owner', 'missing')).toBeNull();
  });

  it('updates only the given fields of the owner page', async () => {
    const page = await methods.createPage('owner', input);

    expect(await methods.updatePage('other', page.pageId, { title: 'stolen' })).toBeNull();
    const updated = await methods.updatePage('owner', page.pageId, { title: 'Renamed' });

    expect(updated).toMatchObject({ pageId: page.pageId, title: 'Renamed', html: input.html });
    expect(updated).not.toHaveProperty('_id');
    expect((await methods.getPage('owner', page.pageId))?.title).toBe('Renamed');
  });

  it('deletes only the owner page', async () => {
    const page = await methods.createPage('owner', input);

    expect(await methods.deletePage('other', page.pageId)).toBe(false);
    expect(await methods.deletePage('owner', page.pageId)).toBe(true);
    expect(await methods.deletePage('owner', page.pageId)).toBe(false);
  });

  it('deletes every page of one user', async () => {
    await methods.createPage('owner', input);
    await methods.createPage('owner', input);
    await methods.createPage('other', input);

    expect(await methods.deleteUserPages('owner')).toBe(2);
    expect(await methods.listPages('other')).toHaveLength(1);
  });

  it('stamps the tenant and hides pages across tenants', async () => {
    const page = await tenantStorage.run({ tenantId: 'tenant-a' }, () =>
      methods.createPage('owner', input),
    );

    expect(page.tenantId).toBe('tenant-a');
    const fromOther = await tenantStorage.run({ tenantId: 'tenant-b' }, () =>
      methods.getPage('owner', page.pageId),
    );
    expect(fromOther).toBeNull();
  });
});
