import { toMcpWorkflowTool } from '@happyvertical/smrt-app-mcp';
import { mountMcpAppRoute } from '@happyvertical/smrt-app-mcp/sveltekit';

import { Note } from '#lib/models/Note.js';
import { runtime } from '#lib/server/smrt.js';
import { boundCaller, support } from '#lib/server/support.js';

/** Empty while support is not configured. */
const supportScopes = support.toolScopes();

const mayReadNotes = (principal: { scopes?: readonly string[] } | null) =>
  principal?.scopes?.includes('notes.read') === true;

/**
 * Remote MCP, read-only, for a signed-in session or a client with a token from
 * `smrt app token`: the Note tools need `notes.read`, the support tools
 * `support.read`. `effects` drops every write tool.
 */
export const POST = mountMcpAppRoute({
  runtime,
  models: [Note],
  requiredScopes: [],
  // The endpoint accepts people only, so the bound caller is one.
  workflowTools: support
    .mcpTools({ context: boundCaller })
    .map(toMcpWorkflowTool),
  toolScopes: supportScopes,
  // Anything that is not a support tool needs `notes.read`.
  toolPolicy: ({ tool, principal }) =>
    Object.hasOwn(supportScopes, tool.name) || mayReadNotes(principal),
  resourcePolicy: ({ principal }) => mayReadNotes(principal),
  effects: ['read'],
});
