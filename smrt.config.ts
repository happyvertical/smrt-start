import { defineConfig } from '@happyvertical/smrt-config';

// No `runtime` block: the profile comes from the environment. Unset it is
// `local` (single owner, SQLite in the OS data directory, loopback only); the
// container stack sets SMRT_RUNTIME_PROFILE=self-hosted, which selects
// PostgreSQL, public authentication and separate workers (see compose.yaml).
export default defineConfig({
  // Framework models used by MCP audit, the assistant, and signed sessions.
  // Their tables are migrated with the app's own (`pnpm db:migrate`).
  consumer: {
    packages: [
      '@happyvertical/smrt-app-mcp',
      '@happyvertical/smrt-chat',
      '@happyvertical/smrt-inference',
      '@happyvertical/smrt-profiles',
      '@happyvertical/smrt-secrets',
      '@happyvertical/smrt-tenancy',
      '@happyvertical/smrt-users',
    ],
  },

  // The assistant's model. The key is read from the named environment
  // variable (put it in `.env`); it is never stored in this file.
  ai: {
    provider: 'anthropic',
    model: 'claude-sonnet-5-5',
    apiKeyEnv: 'ANTHROPIC_API_KEY',
  },
});
