import { settings } from '#lib/server/settings.js';
import { runtime } from '#lib/server/smrt.js';
// Registers the support permissions before the runtime starts, and fails the
// start on a half-set support configuration.
import '#lib/server/support.js';

export const { handle } = runtime;

export async function init(): Promise<void> {
  await runtime.init();
  await settings.init();
}
