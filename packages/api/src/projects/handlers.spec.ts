import { MAX_CHAT_PROJECT_INSTRUCTIONS_LENGTH } from 'librechat-data-provider';
import type { Response } from 'express';
import { createProjectHandlers } from './handlers';

const projectId = '507f1f77bcf86cd799439011';

function request(overrides: Record<string, unknown> = {}) {
  return {
    user: { id: 'owner', tenantId: 'tenant-a' },
    params: {},
    query: {},
    body: {},
    ...overrides,
  } as never;
}

function response() {
  const result = { statusCode: 200, body: undefined as unknown };
  const res = {
    status: jest.fn((statusCode: number) => {
      result.statusCode = statusCode;
      return res;
    }),
    json: jest.fn((body: unknown) => {
      result.body = body;
      return res;
    }),
  } as unknown as Response;
  return { res, result };
}

function setup(overrides: Partial<Parameters<typeof createProjectHandlers>[0]> = {}) {
  const deps = {
    listChatProjects: jest.fn(),
    createChatProject: jest.fn().mockResolvedValue({ _id: projectId }),
    getChatProject: jest.fn().mockResolvedValue({ _id: projectId, file_ids: [] }),
    updateChatProject: jest.fn().mockResolvedValue({ _id: projectId }),
    deleteChatProject: jest.fn().mockResolvedValue({ deletedCount: 1, modifiedCount: 1 }),
    assignConversationToProject: jest.fn(),
    addChatProjectFile: jest.fn(),
    removeChatProjectFile: jest.fn(),
    addChatProjectSpace: jest.fn().mockResolvedValue({ _id: projectId, spaces: [] }),
    removeChatProjectSpace: jest.fn().mockResolvedValue({ _id: projectId, spaces: [] }),
    getProjectFiles: jest.fn().mockResolvedValue([]),
    getAvailableProjectFiles: jest.fn().mockResolvedValue({ files: [], nextCursor: null }),
    ...overrides,
  };
  return { handlers: createProjectHandlers(deps), deps };
}

describe('ChatProject handlers', () => {
  it.each([
    ['non-string', 42],
    ['oversized', 'x'.repeat(MAX_CHAT_PROJECT_INSTRUCTIONS_LENGTH + 1)],
  ])('rejects %s instructions on create before persistence', async (_label, instructions) => {
    const { handlers, deps } = setup();
    const { res, result } = response();
    await handlers.createProject(request({ body: { name: 'Project', instructions } }), res);
    expect(result.statusCode).toBe(400);
    expect(deps.createChatProject).not.toHaveBeenCalled();
  });

  it('rejects invalid update instructions before persistence', async () => {
    const { handlers, deps } = setup();
    const { res, result } = response();
    await handlers.updateProject(
      request({ params: { projectId }, body: { instructions: null } }),
      res,
    );
    expect(result.statusCode).toBe(400);
    expect(deps.updateChatProject).not.toHaveBeenCalled();
  });

  it('passes a contextRevision through and maps a stale one to a 409 conflict', async () => {
    const { handlers, deps } = setup({
      updateChatProject: jest.fn().mockRejectedValue(new Error('Project revision conflict')),
    });
    const { res, result } = response();
    await handlers.updateProject(
      request({ params: { projectId }, body: { name: 'Renamed', contextRevision: 3 } }),
      res,
    );
    expect(deps.updateChatProject).toHaveBeenCalledWith(
      'owner',
      projectId,
      { name: 'Renamed', contextRevision: 3 },
      undefined,
    );
    expect(result.statusCode).toBe(409);
    expect(result.body).toEqual({
      message: 'Project was changed by another session',
      code: 'CHAT_PROJECT_CONFLICT',
    });
  });

  it('keeps last-writer behavior when contextRevision is absent and rejects invalid values', async () => {
    const updateChatProject = jest.fn().mockResolvedValue({ _id: projectId });
    const { handlers } = setup({ updateChatProject });
    const ok = response();
    await handlers.updateProject(request({ params: { projectId }, body: { name: 'A' } }), ok.res);
    expect(ok.result.statusCode).toBe(200);
    expect(updateChatProject.mock.calls[0][2]).toEqual({ name: 'A' });

    const bad = response();
    await handlers.updateProject(
      request({ params: { projectId }, body: { name: 'A', contextRevision: -1 } }),
      bad.res,
    );
    expect(bad.result.statusCode).toBe(400);
    expect(updateChatProject).toHaveBeenCalledTimes(1);
  });

  it('refuses an over-long description instead of storing a shortened one', async () => {
    const { handlers, deps } = setup();
    const description = 'd'.repeat(41);
    const config = { config: { projects: { maxDescriptionLength: 40 } } };

    const created = response();
    await handlers.createProject(
      request({ body: { name: 'Project', description }, ...config }),
      created.res,
    );
    expect(created.result.statusCode).toBe(400);
    expect(created.result.body).toEqual({ error: 'description must be at most 40 characters' });
    expect(deps.createChatProject).not.toHaveBeenCalled();

    const updated = response();
    await handlers.updateProject(
      request({ params: { projectId }, body: { description }, ...config }),
      updated.res,
    );
    expect(updated.result.statusCode).toBe(400);
    expect(deps.updateChatProject).not.toHaveBeenCalled();
  });

  it('surfaces atomic resource errors without pretending the attach succeeded', async () => {
    const { handlers } = setup({
      addChatProjectFile: jest.fn().mockRejectedValue(new Error('Project file limit reached')),
    });
    const { res, result } = response();
    await handlers.addProjectFile(
      request({ params: { projectId }, body: { file_id: 'file-1' } }),
      res,
    );
    expect(result.statusCode).toBe(409);
    expect(result.body).toEqual({ error: 'Project file limit reached' });
  });

  it('keeps missing resource references as unavailable placeholders', async () => {
    const { handlers } = setup({
      getChatProject: jest.fn().mockResolvedValue({
        _id: projectId,
        tenantId: 'tenant-a',
        file_ids: ['gone'],
      }),
    });
    const { res, result } = response();
    await handlers.listProjectFiles(request({ params: { projectId } }), res);
    expect(result.statusCode).toBe(200);
    expect(result.body).toEqual([{ file_id: 'gone', availability: 'unavailable' }]);
  });

  it.each(['listProjectFiles', 'listAvailableProjectFiles'] as const)(
    '%s treats an empty caller tenant as no tenant for a tenantless project',
    async (handler) => {
      const { handlers } = setup({
        getChatProject: jest.fn().mockResolvedValue({ _id: projectId, file_ids: [] }),
      });
      const { res, result } = response();
      await handlers[handler](
        request({ user: { id: 'owner', tenantId: '' }, params: { projectId } }),
        res,
      );
      expect(result.statusCode).toBe(200);
    },
  );

  it('denies attached-file metadata for a foreign tenant', async () => {
    const { handlers, deps } = setup({
      getChatProject: jest.fn().mockResolvedValue({
        _id: projectId,
        tenantId: 'tenant-b',
        file_ids: ['attached'],
      }),
    });
    const { res, result } = response();
    await handlers.listProjectFiles(request({ params: { projectId } }), res);
    expect(result.statusCode).toBe(404);
    expect(deps.getProjectFiles).not.toHaveBeenCalled();
  });

  it('excludes extracted text from available-file metadata', async () => {
    const file = {
      file_id: 'candidate',
      filename: 'candidate.txt',
      filepath: '/uploads/candidate.txt',
      object: 'file',
      type: 'text/plain',
      bytes: 10,
      usage: 0,
      embedded: true,
      context: 'message_attachment',
      user: 'owner',
      tenantId: 'tenant-a',
      text: 'must not be returned',
    };
    const { handlers } = setup({
      getChatProject: jest.fn().mockResolvedValue({
        _id: projectId,
        tenantId: 'tenant-a',
        file_ids: ['attached'],
      }),
      getAvailableProjectFiles: jest.fn().mockResolvedValue({
        files: [file],
        nextCursor: 'next',
      }),
    });
    const { res, result } = response();

    await handlers.listAvailableProjectFiles(
      request({
        params: { projectId },
        query: { limit: '2', cursor: projectId, search: 'candidate' },
      }),
      res,
    );

    expect(result.statusCode).toBe(200);
    expect(result.body).toMatchObject({ files: [{ file_id: 'candidate' }] });
    expect(result.body).not.toHaveProperty('files.0.text');
  });

  it.each([{ limit: '0' }, { limit: '51' }, { limit: '1.5' }, { limit: 'nope' }])(
    'rejects invalid available-file limit %# before project access',
    async (query) => {
      const { handlers, deps } = setup();
      const { res, result } = response();
      await handlers.listAvailableProjectFiles(request({ params: { projectId }, query }), res);
      expect(result.statusCode).toBe(400);
      expect(deps.getChatProject).not.toHaveBeenCalled();
    },
  );

  it('rejects malformed available-file cursors before project access', async () => {
    const { handlers, deps } = setup();
    const { res, result } = response();
    await handlers.listAvailableProjectFiles(
      request({ params: { projectId }, query: { cursor: 'malformed' } }),
      res,
    );
    expect(result.statusCode).toBe(400);
    expect(deps.getChatProject).not.toHaveBeenCalled();
  });
  it('denies available-file metadata for a foreign tenant', async () => {
    const { handlers, deps } = setup({
      getChatProject: jest.fn().mockResolvedValue({
        _id: projectId,
        tenantId: 'tenant-b',
        file_ids: [],
      }),
    });
    const { res, result } = response();
    await handlers.listAvailableProjectFiles(request({ params: { projectId } }), res);
    expect(result.statusCode).toBe(404);
    expect(deps.getAvailableProjectFiles).not.toHaveBeenCalled();
  });
});

describe('ChatProject Space handlers', () => {
  const body = { space_id: ' s1 ', name: ' Sales ' };

  it('adds a trimmed Space with the configured limits', async () => {
    const { handlers, deps } = setup();
    const { res, result } = response();
    const config = { projects: { maxSpaces: 3 } };
    await handlers.addProjectSpace(request({ params: { projectId }, body, config }), res);
    expect(result.statusCode).toBe(200);
    expect(deps.addChatProjectSpace).toHaveBeenCalledWith(
      'owner',
      projectId,
      { space_id: 's1', name: 'Sales' },
      config.projects,
    );
  });

  it.each([
    ['missing id', { name: 'x' }],
    ['blank id', { space_id: '  ', name: 'x' }],
    ['long id', { space_id: 'x'.repeat(129), name: 'x' }],
    ['non-string name', { space_id: 'a', name: 5 }],
    ['blank name', { space_id: 'a', name: ' ' }],
    ['long name', { space_id: 'a', name: 'x'.repeat(201) }],
  ])('rejects %s before persistence', async (_label, invalid) => {
    const { handlers, deps } = setup();
    const { res, result } = response();
    await handlers.addProjectSpace(request({ params: { projectId }, body: invalid }), res);
    expect(result.statusCode).toBe(400);
    expect(deps.addChatProjectSpace).not.toHaveBeenCalled();
  });

  it('answers 404 for an invalid or foreign project', async () => {
    const { handlers, deps } = setup({ addChatProjectSpace: jest.fn().mockResolvedValue(null) });
    const bad = response();
    await handlers.addProjectSpace(request({ params: { projectId: 'nope' }, body }), bad.res);
    expect(bad.result.statusCode).toBe(404);
    expect(deps.addChatProjectSpace).not.toHaveBeenCalled();
    const foreign = response();
    await handlers.addProjectSpace(request({ params: { projectId }, body }), foreign.res);
    expect(foreign.result.statusCode).toBe(404);
  });

  it('answers 400 with a stable code at the cap', async () => {
    const { handlers } = setup({
      addChatProjectSpace: jest.fn().mockRejectedValue(new Error('Project space limit reached')),
    });
    const { res, result } = response();
    await handlers.addProjectSpace(request({ params: { projectId }, body }), res);
    expect(result.statusCode).toBe(400);
    expect(result.body).toEqual({
      error: 'Project space limit reached',
      code: 'PROJECT_SPACE_LIMIT',
    });
  });

  it('does not leak unexpected failures', async () => {
    const { handlers } = setup({
      addChatProjectSpace: jest.fn().mockRejectedValue(new Error('mongo://secret')),
    });
    const { res, result } = response();
    await handlers.addProjectSpace(request({ params: { projectId }, body }), res);
    expect(result.statusCode).toBe(500);
    expect(JSON.stringify(result.body)).not.toContain('secret');
  });

  it('removes a Space and answers 404 for a missing project', async () => {
    const removeChatProjectSpace = jest
      .fn()
      .mockResolvedValueOnce({ _id: projectId, spaces: [] })
      .mockResolvedValueOnce(null);
    const { handlers } = setup({ removeChatProjectSpace });
    const ok = response();
    await handlers.removeProjectSpace(request({ params: { projectId, spaceId: 's1' } }), ok.res);
    expect(ok.result.statusCode).toBe(200);
    expect(removeChatProjectSpace).toHaveBeenCalledWith('owner', projectId, 's1');
    const missing = response();
    await handlers.removeProjectSpace(
      request({ params: { projectId, spaceId: 's1' } }),
      missing.res,
    );
    expect(missing.result.statusCode).toBe(404);
  });
});
