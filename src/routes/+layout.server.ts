import { createSessionLayoutLoad } from '@happyvertical/smrt-app-runtime/sveltekit';

import { support } from '#lib/server/support.js';
import type { LayoutServerLoad } from './$types';

const session = createSessionLayoutLoad();

export const load: LayoutServerLoad = async (event) => {
  const data = await session(event);
  return {
    ...data,
    /** Offer the Help page when the person is signed in and support is configured. */
    help: data.session.authenticated && support.enabled,
  };
};
