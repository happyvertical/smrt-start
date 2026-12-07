import { settings } from '#lib/server/settings.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({
  /** Operation names this person may use, by recipe id. */
  allowed: await settings.allowed(locals),
});
