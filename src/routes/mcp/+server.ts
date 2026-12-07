import { mountMcpAppRoute } from '@happyvertical/smrt-app-mcp/sveltekit';

import { Note } from '#lib/models/Note.js';
import { runtime } from '#lib/server/smrt.js';

/**
 * Remote MCP: read-only Note tools for a principal holding `notes.read` (the
 * signed-in session, or a client with a token from `smrt app token`).
 */
export const POST = mountMcpAppRoute({
  runtime,
  models: [Note],
  requiredScopes: ['notes.read'],
  effects: ['read'],
});
