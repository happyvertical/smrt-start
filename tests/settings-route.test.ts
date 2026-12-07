import { randomUUID } from 'node:crypto';
import { getTestDatabase } from '@happyvertical/smrt-core';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { settings } from '../src/lib/server/settings';
import { GET, POST } from '../src/routes/api/settings/[...path]/+server';

const state = vi.hoisted(() => ({
  cookbook: true,
  db: undefined as unknown,
}));

vi.mock('../src/lib/features', () => ({
  hasCookbookFile: () => state.cookbook,
}));
vi.mock('../src/lib/server/smrt', () => ({
  runtime: {
    databaseConfig: () => state.db,
    secretMasterKey: async () => null,
  },
}));
// The project's cookbook is the fixture, which names both settings recipes.
vi.mock('@happyvertical/smrt-svelte/cookbook/server', async (original) => {
  const actual =
    await original<
      typeof import('@happyvertical/smrt-svelte/cookbook/server')
    >();
  return {
    ...actual,
    loadCookbookApp: () =>
      actual.loadCookbookApp({ file: 'tests/fixtures/accounts.cookbook.json' }),
  };
});

const person = (permissions: string[]) =>
  ({
    user: { id: randomUUID() },
    tenantId: randomUUID(),
    principalKind: 'human',
    permissions,
  }) as unknown as App.Locals;
const reader = person(['languages.read']);
const anonymous = {} as App.Locals;

const call = (
  path: string,
  locals: App.Locals,
  post?: { origin?: string; body?: unknown },
) =>
  (post ? POST : GET)({
    request: new Request(`http://localhost/api/settings/${path}`, {
      method: post ? 'POST' : 'GET',
      headers: post
        ? {
            'content-type': 'application/json',
            ...(post.origin ? { origin: post.origin } : {}),
          }
        : {},
      body: post ? JSON.stringify(post.body ?? {}) : undefined,
    }),
    locals,
    params: { path },
    url: new URL(`http://localhost/api/settings/${path}`),
  } as unknown as Parameters<typeof GET>[0]);

describe('settings recipes: the mounted REST route', () => {
  beforeAll(async () => {
    state.db = await getTestDatabase({ type: 'sqlite', url: ':memory:' });
  });
  beforeEach(() => {
    state.cookbook = true;
  });

  it('serves nothing without the recipe', async () => {
    state.cookbook = false;
    for (const path of ['language-settings', 'inference-settings', 'other']) {
      expect((await call(path, reader)).status).toBe(404);
    }
    expect(await settings.allowed(reader)).toEqual({});
  });

  it('answers 401 without a session', async () => {
    expect((await call('language-settings', anonymous)).status).toBe(401);
  });

  it('answers a held permission and refuses a missing one', async () => {
    expect((await call('language-settings', reader)).status).toBe(200);
    expect((await call('language-settings', person([]))).status).toBe(403);
    expect(
      (
        await call('language-settings/tenant/reset', reader, {
          origin: 'http://localhost',
        })
      ).status,
    ).toBe(403);
  });

  it('refuses a cross-origin write', async () => {
    const response = await call('language-settings/mine', reader, {
      origin: 'http://elsewhere.example',
      body: { locale: 'es' },
    });
    expect(response.status).toBe(403);
    expect((await response.json()).error.message).toMatch(/cross-origin/i);
  });

  it('names the operations the person may use, by recipe', async () => {
    expect(await settings.allowed(reader)).toEqual({
      'languages.settings': ['get'],
      'inference.settings': [],
    });
    expect(await settings.language(anonymous)).toBeNull();
    expect((await settings.language(reader))?.tenantId).toBe(reader.tenantId);
  });
});
