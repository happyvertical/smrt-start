import { error } from '@sveltejs/kit';

import { support, supportContext } from '#lib/server/support.js';
import type { RequestHandler } from './$types';

/** REST for in-app support; the origin check is the app's. */
export const GET: RequestHandler = ({ request, locals, params, url }) => {
  const origin = request.headers.get('origin');
  if (request.method !== 'GET' && origin && origin !== url.origin) {
    error(403, 'Cross-origin requests are not accepted.');
  }
  return support.rest(request, {
    path: `/${params.path}`,
    context: supportContext(
      locals.user?.id,
      locals.tenantId,
      locals.principalKind,
    ),
  });
};
export const POST: RequestHandler = GET;
