import { createRuntimeDiagnosticsHandler } from '@happyvertical/smrt-app-runtime/sveltekit';

import { runtime } from '#lib/server/smrt.js';

export const GET = createRuntimeDiagnosticsHandler({ runtime });
