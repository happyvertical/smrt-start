import { toMcpWorkflowTool } from '@happyvertical/smrt-app-mcp';
import { mountMcpAppRoute } from '@happyvertical/smrt-app-mcp/sveltekit';

import { notesEnabled } from '#lib/features.js';
import { runtime } from '#lib/server/smrt.js';
import { boundCaller, support } from '#lib/server/support.js';

/** Empty while support is not configured. */
const supportScopes = support.toolScopes();

const mayReadNotes = (principal: { scopes?: readonly string[] } | null) =>
  principal?.scopes?.includes('notes.read') === true;

const includeNotes = notesEnabled();
const models = includeNotes ? [(await import('#lib/models/Note.js')).Note] : [];

/**
 * Remote MCP, read-only, for a signed-in session or a client with a token from
 * `smrt app token`: the Note tools need `notes.read` (and `notesEnabled()`),
 * the support tools `support.read`. `effects` drops every write tool.
 */
export const POST = mountMcpAppRoute({
  runtime,
  models,
  requiredScopes: [],
  // The endpoint accepts people only, so the bound caller is one.
  workflowTools: support
    .mcpTools({ context: boundCaller })
    .map(toMcpWorkflowTool),
  toolScopes: supportScopes,
  // Anything that is not a support tool needs `notes.read` and Notes enabled.
  toolPolicy: ({ tool, principal }) =>
    Object.hasOwn(supportScopes, tool.name) ||
    (includeNotes && mayReadNotes(principal)),
  resourcePolicy: ({ principal }) => includeNotes && mayReadNotes(principal),
  effects: ['read'],
});
