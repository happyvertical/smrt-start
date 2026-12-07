import { settings } from '#lib/server/settings.js';
import type { RequestHandler } from './$types';

/**
 * REST for the settings recipes. Requests can carry an API key: never log
 * their bodies.
 */
export const GET: RequestHandler = (event) => settings.rest(event);
export const POST: RequestHandler = GET;
