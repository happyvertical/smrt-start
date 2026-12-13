import { createOwnerSetupPage } from '@happyvertical/smrt-app-runtime/sveltekit';

import { runtime } from '#lib/server/smrt.js';

export const { load, actions } = createOwnerSetupPage(runtime);
