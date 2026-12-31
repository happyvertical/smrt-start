import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';

import { load } from '../src/routes/+page.server';

vi.mock('../src/lib/server/smrt', () => ({
  runtime: {
    getCollection: async () => ({
      list: async () => [{ id: '1', title: 'Groceries', body: 'Coffee' }],
    }),
  },
}));

it('loads the Notes home for the owner even with a recipe file present', async () => {
  const root = mkdtempSync(join(tmpdir(), 'smrt-start-cookbook-'));
  try {
    copyFileSync(
      new URL('./fixtures/unknown-recipe.cookbook.json', import.meta.url),
      join(root, 'smrt.cookbook.json'),
    );
    const cwd = vi.spyOn(process, 'cwd').mockReturnValue(root);
    try {
      const event = {
        depends: vi.fn(),
        parent: async () => ({}),
        locals: {
          user: { id: 'owner-1' },
          permissions: ['notes.read', 'notes.create'],
        },
      } as unknown as Parameters<typeof load>[0];
      await expect(load(event)).resolves.toEqual({
        notes: [{ id: '1', title: 'Groceries', body: 'Coffee' }],
        canCreate: true,
      });
    } finally {
      cwd.mockRestore();
    }
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
});
