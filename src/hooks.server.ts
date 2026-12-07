import { initSettings } from '#lib/server/settings.js';
import { runtime } from '#lib/server/smrt.js';

export const { handle } = runtime;

export async function init(): Promise<void> {
  await runtime.init();
  await initSettings();
}
