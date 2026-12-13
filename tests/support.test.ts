import { randomUUID } from 'node:crypto';
import { supportCookbookLinks } from '@happyvertical/smrt-product-kit/support/surface';
import { withPrincipalPermissionContext } from '@happyvertical/smrt-users';
import { describe, expect, it, vi } from 'vitest';

import { createAppSupport, support } from '../src/lib/server/support';
import { load as loadLayout } from '../src/routes/+layout.server';
import { GET, POST } from '../src/routes/api/support/[...path]/+server';
import { POST as mcp } from '../src/routes/mcp/+server';
import { rpc, toolNames } from './mcp-rpc';

const tenantId = '11111111-1111-4111-8111-111111111111';
const userId = '22222222-2222-4222-8222-222222222222';
const db = { type: 'sqlite', url: ':memory:' } as const;

/** Run as the runtime does: with the caller's permissions bound. */
const as = <T>(permissions: string[], run: () => Promise<T>, id = userId) =>
  withPrincipalPermissionContext(
    { db, userId: id, tenantId, permissions },
    run,
  );

const tokens: Record<string, string[]> = {
  smrt_mcp_support_0000000001: ['support.read', 'support.report'],
  smrt_mcp_notes_000000000001: ['notes.read'],
};

// The configured application, with Work replaced by the in-memory client.
vi.mock('@happyvertical/smrt-product-kit/support/surface', async (original) => {
  const actual =
    await original<
      typeof import('@happyvertical/smrt-product-kit/support/surface')
    >();
  const { createInMemorySupportClient } = await import(
    '@happyvertical/smrt-product-kit/support/testing'
  );
  const { client } = createInMemorySupportClient();
  return {
    ...actual,
    createSupportSurface: (
      options: Parameters<typeof actual.createSupportSurface>[0],
    ) =>
      actual.createSupportSurface(
        options.env ? options : { client, ...options },
      ),
  };
});
vi.mock('@happyvertical/smrt-app-runtime/sveltekit', async (original) => ({
  ...(await original<object>()),
  createSessionLayoutLoad:
    () =>
    async ({ locals }: { locals: App.Locals }) => ({
      session: { authenticated: Boolean(locals.user) },
    }),
}));
vi.mock('../src/lib/features', () => ({
  hasCookbookFile: () => false,
  notesEnabled: () => true,
}));
vi.mock('../src/lib/server/smrt', () => ({
  runtime: {
    resolvedRuntime: async () => ({ profile: 'local' }),
    databaseConfig: () => ({ type: 'sqlite', url: ':memory:' }),
    verifyLocalMcpToken: async (token: string) =>
      tokens[token]
        ? { id: userId, tenantId, kind: 'human', scopes: tokens[token] }
        : null,
    resolveMcpPrincipal: async () => null,
    runAsPrincipal: (
      principal: { scopes: string[] },
      run: (bound: unknown) => Promise<unknown>,
    ) => as(principal.scopes, () => run(principal)),
  },
}));

const person = {
  user: { id: userId },
  tenantId,
  principalKind: 'human',
} as unknown as App.Locals;

const call = (
  path: string,
  locals: App.Locals = person,
  post?: { body: unknown; origin?: string },
) => {
  const url = new URL(`http://localhost/api/support/${path}`);
  return (post ? POST : GET)({
    request: new Request(url, {
      method: post ? 'POST' : 'GET',
      headers: post
        ? {
            'content-type': 'application/json',
            ...(post.origin ? { origin: post.origin } : {}),
          }
        : {},
      body: post ? JSON.stringify(post.body) : undefined,
    }),
    locals,
    params: { path },
    url,
  } as unknown as Parameters<typeof GET>[0]);
};

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
const anonymous = { user: null, permissions: [] };

describe('support: configuration', () => {
  it('is off with nothing set, offering no entry and no tools', () => {
    const off = createAppSupport({ env: {} });
    expect(off.enabled).toBe(false);
    expect(off.toolScopes()).toEqual({});
    expect(off.mcpTools({ context: () => null })).toEqual([]);
    expect(supportCookbookLinks(off.enabled)).toEqual([]);
  });

  it('refuses to start half configured', () => {
    expect(() =>
      createAppSupport({ env: { WORK_SUPPORT_URL: 'https://work.invalid' } }),
    ).toThrow(/WORK_SUPPORT_SECRET/);
  });
});

describe('support: the app mounts, over the in-memory client', () => {
  const report = { description: 'The notes list is empty.' };

  it('offers Help to a signed-in person only', async () => {
    const load = (locals: App.Locals) =>
      loadLayout({ locals } as unknown as Parameters<typeof loadLayout>[0]);
    expect(support.enabled).toBe(true);
    expect(await load(person)).toMatchObject({ help: true });
    expect(await load({} as App.Locals)).toMatchObject({ help: false });
  });

  it('answers 401 without a session and 403 without the permission', async () => {
    expect((await call('requests', {} as App.Locals)).status).toBe(401);
    expect((await as([], async () => call('requests'))).status).toBe(403);
    // Another person's bound permissions do not carry over.
    expect(
      (await as(['support.read'], async () => call('requests'), randomUUID()))
        .status,
    ).toBe(403);
  });

  it('files and lists the person’s own request', async () => {
    const all = ['support.read', 'support.report'];
    const created = await as(all, async () =>
      call('requests', person, { body: report }),
    );
    expect(created.status).toBe(201);
    const listed = await as(all, async () => call('requests'));
    expect(listed.status).toBe(200);
    expect(JSON.stringify(await listed.json())).toContain(report.description);
  });

  it('refuses a cross-origin report', async () => {
    await expect(
      (async () =>
        call('requests', person, {
          body: report,
          origin: 'http://elsewhere.example',
        }))(),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('carries the read operations on /mcp, and no write', async () => {
    const token = bearer('smrt_mcp_support_0000000001');
    expect(await toolNames(mcp, anonymous, token)).toEqual([
      'support_requests_get',
      'support_requests_list',
      'support_status',
    ]);
    const listed = await mcp(
      rpc(
        'tools/call',
        { name: 'support_requests_list', arguments: {} },
        anonymous,
        token,
      ),
    );
    expect(JSON.stringify(await listed.json())).toContain(report.description);
    const written = await mcp(
      rpc(
        'tools/call',
        { name: 'support_requests_report', arguments: report },
        anonymous,
        token,
      ),
    );
    expect(JSON.stringify(await written.json())).toMatch(/unknown/i);
  });

  it('serves the support tools to a signed-in session too', async () => {
    const session = {
      ...person,
      sessionId: 'session-1',
      permissions: ['support.read'],
    };
    expect(await toolNames(mcp, session)).toEqual([
      'support_requests_get',
      'support_requests_list',
      'support_status',
    ]);
  });

  it('keeps note and support scopes apart', async () => {
    expect(
      await toolNames(mcp, anonymous, bearer('smrt_mcp_notes_000000000001')),
    ).toEqual(['note_get', 'note_list']);
  });
});
