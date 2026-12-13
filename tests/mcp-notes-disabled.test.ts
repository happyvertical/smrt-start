import { describe, expect, it, vi } from 'vitest';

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

vi.mock('../src/lib/features', () => ({
  hasCookbookFile: () => true,
  notesEnabled: () => false,
}));

const { POST } = await import('../src/routes/mcp/+server');
const { toolNames } = await import('./mcp-rpc');

describe('/mcp when Notes are disabled by a cookbook', () => {
  it('exposes only support read tools to a principal holding both notes.read and support.read', async () => {
    const names = await toolNames(POST, {
      user: { id: 'owner-1' },
      tenantId: 'tenant-1',
      sessionId: 'session-1',
      principalKind: 'human',
      permissions: ['notes.read', 'support.read'],
    });
    expect(names.length).toBeGreaterThan(0);
    expect(names.every((n) => n.startsWith('support_'))).toBe(true);
    expect(names.some((n) => n.startsWith('note_'))).toBe(false);
  });
});
