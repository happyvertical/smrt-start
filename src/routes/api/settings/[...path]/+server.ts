import { error } from '@sveltejs/kit';

import {
  hasSettingsRecipe,
  inferenceSettings,
  languageSettings,
  operationContext,
} from '#lib/server/settings.js';
import type { RequestHandler } from './$types';

/**
 * REST for the language and AI provider settings recipes. The surfaces
 * authenticate, authorize and validate; the origin check is the app's.
 * Requests can carry an API key: never log their bodies.
 */
const handle: RequestHandler = async ({ request, locals, params, url }) => {
  const group = params.path.split('/')[0];
  const surface =
    group === 'language-settings' &&
    (await hasSettingsRecipe('languages.settings'))
      ? languageSettings(locals)
      : group === 'inference-settings' &&
          (await hasSettingsRecipe('inference.settings'))
        ? await inferenceSettings(locals)
        : error(404, 'Not found.');
  const origin = request.headers.get('origin');
  if (request.method !== 'GET' && origin && origin !== url.origin) {
    error(403, 'Cross-origin requests are not accepted.');
  }
  return surface.rest(request, {
    path: `/${params.path}`,
    context: operationContext(locals),
  });
};

export const GET = handle;
export const POST = handle;
