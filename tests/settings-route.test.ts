import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  allowedOperations,
  operationContext,
  permitFrom,
} from '../src/lib/server/settings';
import { GET, POST } from '../src/routes/api/settings/[...path]/+server';

const state = vi.hoisted(() => ({ cookbook: false }));

vi.mock('../src/lib/features', () => ({
  hasCookbookFile: () => state.cookbook,
}));
vi.mock('../src/lib/server/smrt', () => ({
  runtime: { databaseConfig: () => undefined },
}));

const person = {
  user: { id: randomUUID() },
  tenantId: randomUUID(),
  principalKind: 'human',
  permissions: ['languages.read'],
} as unknown as App.Locals;

const call = (path: string, locals: App.Locals = person, origin?: string) =>
  (origin ? POST : GET)({
    request: new Request(`http://localhost/api/settings/${path}`, {
      method: origin ? 'POST' : 'GET',
      headers: origin ? { origin } : {},
    }),
    locals,
    params: { path },
    url: new URL(`http://localhost/api/settings/${path}`),
  } as unknown as Parameters<typeof GET>[0]);

describe('settings recipes: what the app supplies', () => {
  beforeEach(() => {
    state.cookbook = false;
  });

  it('serves nothing without the recipe', async () => {
    await expect(call('language-settings')).rejects.toMatchObject({
      status: 404,
    });
    await expect(call('inference-settings')).rejects.toMatchObject({
      status: 404,
    });
    await expect(call('anything-else')).rejects.toMatchObject({ status: 404 });
  });

  it('takes identity from the signed session only', () => {
    expect(operationContext(person)).toEqual({
      tenantId: person.tenantId,
      actor: { type: 'user', id: person.user?.id },
    });
    expect(operationContext({} as App.Locals)).toBeNull();
    expect(
      operationContext({ ...person, principalKind: undefined }),
    ).toBeNull();
  });

  it('permits only a held permission, for the session’s own identity', async () => {
    const permit = permitFrom<string>(person);
    const context = operationContext(person);
    if (!context) throw new Error('no context');
    const ask = (permission: string, tenantId = context.tenantId) =>
      permit({
        operation: { permission },
        context: { ...context, tenantId },
      } as unknown as Parameters<typeof permit>[0]);
    expect(await ask('languages.read')).toBe(true);
    expect(await ask('languages.customize')).toBe(false);
    expect(await ask('languages.read', randomUUID())).toBe(false);
    expect(
      allowedOperations(
        [
          { name: 'get', permission: 'languages.read' },
          { name: 'setTenant', permission: 'languages.customize' },
        ] as unknown as Parameters<typeof allowedOperations<string>>[0],
        person,
      ),
    ).toEqual(['get']);
  });
});
