import { INFERENCE_SETTINGS_OPERATIONS } from '@happyvertical/smrt-inference/provider-settings/operations';
import { LANGUAGE_SWITCH_OPERATIONS } from '@happyvertical/smrt-languages/switching/operations';

import { allowedOperations } from '#lib/server/settings.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => ({
  allowed: {
    language: allowedOperations(LANGUAGE_SWITCH_OPERATIONS, locals),
    inference: allowedOperations(INFERENCE_SETTINGS_OPERATIONS, locals),
  },
});
