# smrt-start

A small application to fork: one owner, local SQLite, a Notes model, an
assistant that can read and write your notes, WebMCP tools for browser agents,
and a read-only MCP endpoint. Built on [s-m-r-t](https://github.com/happyvertical/smrt).

This is the legacy, forkable starter and a reference for a working SMRT app.
For a new recipe-based project, use [SMRT Kitchen](https://github.com/happyvertical/smrt/tree/v0.79.0/plugins/smrt-kitchen)
to plan a Cookbook, then run `smrt cookbook validate <file>` and
`smrt cookbook apply <file> <dir>`. The CLI ships its own SvelteKit template
(`bundled:sveltekit`), which works independently of this repository. See the
[released apply guide](https://github.com/happyvertical/smrt/blob/v0.79.0/packages/cli/agents/cookbook-apply.md)
for the supported template options.

The application itself is `src/lib/models/Note.ts`, the Notes page, and the
choices in the assistant and MCP routes. Everything else is framework wiring;
the files that are still here only because s-m-r-t does not provide them yet
are listed at the end, with the issue that would remove each one.

## Requirements

- Node.js 26 or newer
- pnpm 11.25 (`packageManager` pins it)
- An Anthropic API key for the assistant (or an OpenAI key; see below)

## Run it

```bash
pnpm install
cp .env.example .env        # then set ANTHROPIC_API_KEY in .env
pnpm app:setup              # build, create the local database, issue a one-time owner invitation
pnpm dev                    # http://127.0.0.1:5173
pnpm app:open               # opens the one-time /setup?token=… page in your browser
```

On the setup page, enter your name and email. That creates you as the owner,
signs you in, and takes you to your notes. The invitation works once, only
from this machine, and expires; if it has expired, run `pnpm app:stop`,
`pnpm app:recover`, then `pnpm app:open` again.

Your data lives in your operating system's application-data directory, never
in this checkout. `pnpm app:doctor` prints where, plus any problems it finds.

## Run it in containers

```bash
docker compose up --build   # then open http://localhost:3000/sign-in
```

This runs the `self-hosted` profile: web, a task worker, a schedule worker, a
one-shot migration and PostgreSQL, with no setup. `compose.yaml` carries the
`x-happyvertical` deployment declaration (check it with `pnpm deploy:check`),
so the same file describes the app to a hosting platform. Plain `pnpm dev` and
`pnpm app:*` are unchanged: no containers means the `local` profile (SQLite,
one process).

### Replace before real use

So that `docker compose up` works with nothing configured, the stack ships
stand-ins. Each is fine for trying the app out and wrong for anything real:

| Stand-in | Default | Replace it by |
| --- | --- | --- |
| Sign-in | Email and password (`SMRT_AUTHENTICATION_PROVIDER=password`, `src/lib/server/password-auth.ts`, `src/routes/sign-in`) | Choosing `oidc` or `magic-link` and naming a readiness module in `SMRT_AUTH_READINESS_MODULE` |
| Owner account | `owner@example.com` / `change-this-stand-in-password`, created by `scripts/provision-owner.mjs` | Setting `SMRT_OWNER_EMAIL` and `SMRT_OWNER_PASSWORD` before the first `up`, or changing the password and deleting that step |
| Asset store | A directory on the `assets` volume (`SMRT_ASSETS_PROVIDER=local-files`, `SMRT_ASSETS_DIR`) | `s3-compatible` with `SMRT_ASSETS_READINESS_MODULE` |
| Secret store | The process environment (`SMRT_SECRETS_PROVIDER=environment`; list required names in `SMRT_SECRETS_REQUIRED`) | `external` with `SMRT_SECRETS_READINESS_MODULE` |
| PostgreSQL | The `database` service, password `smrt-start-stand-in` | A managed database: set `DATABASE_URL`, drop the service |
| Public URL | `http://localhost:3000` (`ORIGIN` in `compose.yaml`) | Setting `ORIGIN=https://<public-host>` before serving over HTTPS or behind a proxy |

Put overrides in an ignored `.env` file; Compose reads it. The stand-in owner is
created once and is not changed by later runs: when you switch the sign-in
provider (which also closes `POST /auth/password`), delete that account or
change its password, or the published default stays valid in the database.

## Use it

- **Notes.** Add notes on the home page.
- **Assistant.** Open the Assistant tool on the right edge of the shell, start
  a conversation, and ask for something like "add a note called Groceries
  listing eggs and flour, then tell me how many notes I have". It can only use
  the two tools named in `src/routes/api/assistant/[...path]/+server.ts`:
  `notes.read` and `notes.create`.
- **Browser agents (WebMCP).** While you are signed in, the page registers
  read-only `note_list` and `note_get` tools with browsers that support
  WebMCP.
- **MCP clients.** `POST /mcp` serves read-only tools to your signed-in browser
  session or a local MCP client with a token (next section): the Note tools to
  a caller that holds `notes.read`, and the support tools to one that holds
  `support.read`.
- **Help.** Only when support is configured (see "In-app support").

## Use it from a local MCP client

Mint a token after `pnpm app:setup` (it works while the app is running). The
token is printed once, in the `token` field; only its hash is stored:

```bash
pnpm exec smrt app token create --scopes notes.read --label claude-desktop
pnpm exec smrt app token list            # ids, scopes, expiry; never the token
pnpm exec smrt app token revoke <id>
```

Tokens expire after 30 days (`--expires` changes that). Then point the client
at the `smrt-mcp-bridge` stdio bridge in this checkout, with `pnpm dev` (or
`pnpm app:start`) running. For Claude Desktop:

```json
{
  "mcpServers": {
    "notes": {
      "command": "/absolute/path/to/smrt-start/node_modules/.bin/smrt-mcp-bridge",
      "args": ["--env-prefix=NOTES", "--mcp-path=/mcp"],
      "env": {
        "NOTES_SERVER_URL": "http://127.0.0.1:5173",
        "NOTES_TOKEN": "smrt_mcp_…"
      }
    }
  }
}
```

The bridge sends the token only to `NOTES_SERVER_URL`. On `/mcp` a valid token
acts as you, capped to its scopes and your current permissions; an unknown,
revoked, or expired token gets `401` and never falls back to a browser
session.

Through the bridge, a `notes.read` token lists `note_get` and `note_list` and
can call them, in `pnpm dev` and in the production build. Without a token,
`tools/list` returns an empty list. A refused token makes every request after
`initialize` fail with the bridge error `MCP upstream request failed`.

From a terminal, the same endpoint through `smrt-app`:

```bash
pnpm exec smrt-app --name notes --env-prefix NOTES --config-dir notes \
  --default-server-url http://127.0.0.1:5173 --mcp-path /mcp -- \
  mcp tools --token-env NOTES_TOKEN
```

## In-app support

Set `WORK_SUPPORT_URL`, `WORK_SUPPORT_PRODUCT_KEY` and `WORK_SUPPORT_SECRET`
(server only; all three, or none). The navigation then has a Help entry, and
`/help` lets a signed-in person report a problem and read and reply to their own
requests, also as WebMCP tools with a confirmation for writes. With nothing set
there is no entry, the page is empty, and `/mcp` has no support tools; with only
some set, the app does not start. Screenshots need `BODY_SIZE_LIMIT=15M`.

Work is told only an id made of the tenant and user ids (`identify` in
`src/lib/server/support.ts`). Changing it hides earlier requests.

A token created with `--scopes support.read` (used from either client above) lists `support_status`,
`support_requests_list` and `support_requests_get` on `/mcp`. Reporting and
replying are not served there, because `/mcp` is read-only: use the page, its
WebMCP tools, or `/api/support/` with your session.

## Use OpenAI instead of Anthropic

Change the `ai` block in `smrt.config.ts` and put the key in `.env`:

```ts
ai: { provider: 'openai', model: 'gpt-4o', apiKeyEnv: 'OPENAI_API_KEY' },
```

```bash
OPENAI_API_KEY=sk-…
```

Restart `pnpm dev` after changing `smrt.config.ts`.

## Apply a Cookbook with this legacy starter

To use this checkout as the base, pass
`smrt cookbook apply <cookbook.json> <dir> --template <path-to-smrt-start>`.
You can also pass a pinned `github:happyvertical/smrt-start#<ref>` source.
Apply adds the packages needed by the Cookbook to `dependencies` and writes
`smrt.cookbook.json` at the project root. For new projects, a released CLI also
aligns SMRT dependency pins to its own version.

- **Shell.** With a `smrt.cookbook.json`, the app renders through
  `CookbookApp` (`src/routes/+layout.svelte`): the navigation sections, the
  section pages (`/s/<section>`), the layout and the theme come from the
  cookbook. The root layout loads it with `loadCookbookApp`
  (`src/routes/+layout.server.ts`). A model's entry in the navigation opens
  `/m/<package>/<Model>` (a keyed entry, such as one status of a model, adds a
  third segment), which renders `RecipeScreens` for the model's generated web
  definition. Without a cookbook, nothing changes: the Notes app above.
- **Packages.** `smrt.config.ts` builds `consumer.packages` from `package.json`:
  every `@happyvertical/smrt-*` dependency that publishes a manifest. Applying
  a cookbook adds dependencies, so its models and migrations are built and
  applied by `pnpm app:setup` / `pnpm db:migrate` without editing the config.
  Tooling and UI packages publish no manifest and are skipped.
- **Notes is optional.** `NOTES` in `src/lib/features.ts` is `'auto'` (the
  default: kept with no cookbook, dropped with one), `'keep'` or `'drop'`.
  Dropped, `Note` is not scanned or migrated, the Notes tests are skipped, the
  assistant has no tools, `/mcp` serves no Note tools (support tools stay, when
  configured), and `/` opens the cookbook's first
  section. Kept next to a cookbook, Notes stays on `/` (the shell's title
  links there). To remove the example for good, delete `Note.ts`, the Notes
  page and its tests.
- **Overviews and layout are preferences.** A section page is an editable
  overview surface (the shell's pencil toggle edits it). Edits are stored per
  person through smrt-preferences (`_smrt_ui_preferences`, the `overview` and
  `shell-layout` kinds), never written to the file, laid over the cookbook when
  the page loads, and validated again on save (`src/lib/server/cookbook.ts`,
  `POST /api/cookbook/preferences`). `?scope=tenant` stores the organization
  default instead and needs `overviews.customize` / `shell.customize`; the
  shell has no control for it yet.
- **Recipe components.** Recipes can name components and loaders to place in
  the shell. A bundled app imports them from a fixed map,
  `src/lib/cookbook/exports.ts`; add a line there when an applied package's
  recipes ship Svelte exports from a module it does not list.
- **Language and AI provider settings.** A cookbook naming `languages.settings`
  or `inference.settings` adds those panels to `/settings` and serves their REST
  operations under `/api/settings/` (`src/lib/server/settings.ts`). The panels
  also register WebMCP tools, with a confirmation for writes. None of these
  operations, reads included, is on `/mcp` or has a CLI command yet: s-m-r-t's
  mount builds its MCP tools for one already-known caller, and the `/mcp` route
  needs them before it knows who is calling. The local profile keeps its own
  secrets master key; a deployed profile needs `SMRT_SECRET_MASTER_KEY` (which
  `compose.yaml` passes through), and without it provider settings answer
  unavailable. People choose from the named vendors only, until you list other
  base URLs in `allowedBaseUrls`.
- **Demo data.** Nothing is seeded. `demoSeed` in a recipe describes fixtures for
  browser demos, not records, and has no server-side contract yet.

Run `smrt cookbook validate <file>`, then add `--dry-run` to the apply command
to inspect the plan. After applying, run `pnpm install`, `pnpm app:setup`,
`pnpm app:doctor` and `pnpm test` in the resulting project.

## Own the application shell and hosted models

A Cookbook is useful in the planner and as a starting point for a project.
Build production features in the app's own SvelteKit layout, navigation and
routes. Reuse its framework runtime, signed session, permission checks, and
model-driven screens. Runtime Cookbook is an owner opt-in for apps that want
live recipe composition. In this legacy starter, adding `smrt.cookbook.json`
selects the file-driven shell described above.

For an existing fork on this checkout's SMRT 0.78.9 pins, move the shell and
routes into app code before removing the file. In `vite.config.ts`, set the
existing `smrt()` preset's `expose` option to the explicit list of consumed
package models the app already hosts over REST, using `@scope/package:Model`
refs. The preset still honors each model's API restrictions. Preserve consumed
packages and applied policies, make the Notes and settings choices explicit,
and preserve existing preference IDs and scopes where users already saved
customizations. Rebuild from a clean tree and verify generated API routes,
direct links, permissions and preference save/reset with the file absent.

Deleting the file on its own restores the default Notes behavior, disables
the legacy recipe routes and preference endpoint, and stops implicit REST
hosting for consumed package models. The opt-in
[runtime exposure gate](https://github.com/happyvertical/smrt/blob/v0.78.9/packages/core/agents/runtime-exposure.md)
is a separate integration for filtering live access to the models an app has
declared at build time. Use bundled-host migration instructions only after
confirming the installed CLI release and the project's scaffold support them.

### macOS: Git/Xcode setup blocks template fetching

If fetching an explicit `github:` template reports an unaccepted Xcode license or
missing command-line tools, Git needs host setup. The operator should follow
[Apple's command-line tools guidance](https://developer.apple.com/xcode/resources/)
and review any license prompts themselves; the app does not accept licenses
automatically. GitHub credentials do not resolve this host prerequisite.

Alternatively, use the supported local `--template <path>` option with an
anonymous public archive. Review the [pinned source revision](https://github.com/happyvertical/smrt-start/commit/f7a74f61c9a17e9d14d7b86b5b9864cc08fd2e17)
and inspect the extracted template before applying it. This example uses that
full commit ID instead of a moving branch (replace `cookbook.json` and
`my-app` with your cookbook and a new destination):

```bash
(
  set -e
  revision=f7a74f61c9a17e9d14d7b86b5b9864cc08fd2e17
  template_dir=$(mktemp -d)
  curl -q --fail --location "https://codeload.github.com/happyvertical/smrt-start/tar.gz/$revision" --output "$template_dir/source.tar.gz"
  shasum -a 256 "$template_dir/source.tar.gz"
  mkdir "$template_dir/template"
  tar -xzf "$template_dir/source.tar.gz" -C "$template_dir/template" --strip-components=1
  printf 'Inspect the template at %s before running the next command.\n' "$template_dir/template"
)
```

Then use the printed path in your existing SMRT CLI environment:

```bash
smrt cookbook apply cookbook.json my-app --template /printed/path/to/template
```

The commit ID selects the source revision. The printed SHA-256 is a local
record of the downloaded bytes, not independent proof of authenticity; GitHub
archive bytes are not guaranteed to stay identical. This download needs no
GitHub token or Git/Xcode setup. Remove the temporary directory when finished.

## Change the data model

Edit or add classes in `src/lib/models/`, then run `pnpm db:migrate`. The
`smrt()` plugin in `vite.config.ts` regenerates the REST routes, types,
WebMCP definitions, and registration on every `pnpm dev` / `pnpm build`;
`db:migrate` applies the matching schema. Never edit the generated files (they
are gitignored).

## Scripts

| Script | Does |
| --- | --- |
| `pnpm dev` | Vite dev server (`smrt app dev`) |
| `pnpm build` | Production build (`smrt app build`) |
| `pnpm app:setup` | Build, migrate, and issue the owner invitation |
| `pnpm app:start` / `app:stop` | Run / stop the production build on loopback |
| `pnpm app:open` | Open the app (or the pending owner invitation) |
| `pnpm app:recover` | Replace an expired, unclaimed owner invitation |
| `pnpm app:doctor` | Secret-free diagnostics and recovery steps |
| `pnpm deploy:check` | Validate the `x-happyvertical` declaration in `compose.yaml` |
| `pnpm provision:owner` | Create the stand-in owner (container stack) |
| `pnpm db:migrate` | Rebuild, then apply schema changes |
| `pnpm typecheck` | `tsc` and `svelte-check` |
| `pnpm test` | Vitest |
| `pnpm lint` | Biome |

## What this template still carries

These files (or parts of files) are not about notes. Each stays until the
s-m-r-t change named next to it ships, or is marked as staying.

| File | Why it is here | Removed by |
| --- | --- | --- |
| `src/lib/server/smrt.ts` | One call, `createSmrtSvelteKitRuntime()`; hooks, pages, mounted routes, and generated `/api/*` routes import its `runtime` | Stays: the module the framework looks for, and where runtime options go |
| `src/hooks.server.ts` | Re-exports the runtime's `handle`; `init` also starts the settings mount, and the support module is imported before it | Not filed: revisit with happyvertical/smrt#3378 |
| `src/app.d.ts` | Types `App.Locals` as the runtime's locals | Not filed: a two-line file; revisit with happyvertical/smrt#3378 |
| `src/routes/+layout.server.ts` | Mounts `createSessionLayoutLoad()`, the request language and the Help link | happyvertical/smrt#3378 (`smrt add`, mount by default) |
| `src/routes/setup/+page.svelte`, `+page.server.ts` | Mounts the owner-setup form and action | Same as above |
| `src/routes/settings/+page.svelte`, `+page.server.ts` | Mounts `ShellSettingsPage` and the panels of the settings recipes, with their REST clients | Same as above |
| `src/lib/server/settings.ts`, `src/routes/api/settings/[...path]/+server.ts` | Names the settings recipe surfaces and their catalogs for `createRecipeSurfaceMount`, and mounts its REST handler | Same as above; `/mcp` parity is not filed (happyvertical/smrt#6018): the mount needs MCP tools that bind the caller per call |
| `src/lib/server/support.ts`, `src/routes/api/support/[...path]/+server.ts`, `src/routes/help/+page.svelte`, the support part of `src/routes/mcp/+server.ts` | Support's permission check and identity, REST mount with its origin check, the Help page and the read tools | Not filed (happyvertical/smrt#6019): a mount for support like the settings one |
| `src/routes/api/_runtime/health/+server.ts`, `diagnostics/+server.ts` | Mount the health and diagnostics handlers | Same as above |
| `src/routes/.well-known/oauth-protected-resource/mcp/+server.ts` | RFC 9728 metadata for hosted bearer challenges; 404 in the local profile | Not filed: only a hosted profile uses it; revisit with happyvertical/smrt#3378 |
| `src/lib/features.ts`, `smrt.config.ts` (`modelPackages`) | The Notes switch, the cookbook file check and the model-package list read from `package.json` | The package list: not filed (smrt-start#4); `consumer.packages` from the dependencies a cookbook adds, or written by `apply` |
| `Dockerfile`, `compose.yaml`, `.dockerignore`, `scripts/provision-owner.mjs` | The container stack and its stand-in owner | `provision-owner.mjs` goes with happyvertical/smrt#4961; hosting is Epic F (happyvertical/happyvertical.com#498); the owner step goes when sign-in moves to a real provider |
| `src/lib/server/password-auth.ts`, `src/routes/auth/password/+server.ts`, `src/routes/sign-in/+page.svelte` | Stand-in email and password sign-in for the container profile | Replace with your provider (see "Replace before real use") |
| `src/lib/server/cookbook.ts`, `src/routes/api/cookbook/preferences/+server.ts` | Lays the stored overview and shell-layout preferences over `smrt.cookbook.json` and stores edits | Not filed (smrt-start#4): a smrt-preferences adapter for `CookbookApp`, so the shell persists its own edits |
| `src/lib/cookbook/exports.ts` | The static map that resolves recipe exports to components | Not a gap: a bundler needs a static list; only the packages the app depends on can be listed |
| `src/lib/rest-source.ts`, `src/routes/m/[pkg]/[model]/[[key]]/`, `src/routes/s/[slug]/` | The entry and section pages of the cookbook shell | Not a gap: the `smrt()` preset hosts the cookbook's package models over `/api/<collection>` and `@smrt/web` carries their definitions; these pages are the app's routes over them |
| `package.json` `name` (`@smrt-app/start`) | Must be a scoped name; an unscoped name breaks generated registration at runtime | Stays: happyvertical/smrt#3408 makes the scoped-name rule explicit and fails early instead |
| `vite.config.ts` (`objectsDir`) | The preset scans `src/lib/objects` by default; this app keeps models in `src/lib/models` | Not a gap: an app choice |
| `pnpm-workspace.yaml` (`minimumReleaseAgeExclude`) | Lets pnpm install s-m-r-t releases younger than its supply-chain age window | Not a smrt gap: entries can go once the release is older than the window |
| `vite.config.ts` (SvelteKit options), `package.json` `imports` (`#lib`), `tsconfig.json`, `src/app.html`, `vitest.config.ts`, `biome.json` (also leaves `smrt.cookbook.json` unformatted: apply writes it) | SvelteKit, TypeScript, Vitest, and Biome configuration | Not a smrt gap |

## Framework gaps

Tracked under happyvertical/smrt#3367. s-m-r-t 0.53.5 fixed everything the
earlier versions of this list named: `smrt app dev` binds `127.0.0.1` like the
invitation URL, and `smrt app` needs no `runtime` or `packages.cli.database`
config (#3410); signing in removes the invitation hand-off files (#3411); the
WebMCP `note_list` tool accepts the generated `{ items }` list (#3412); local
MCP tokens and the bridge's `--mcp-path` (#3413); the assistant mount's
defaults (#3414); `AppShell`'s dock registry (#3415); and the runtime-only
`smrt.ts` (#3416). s-m-r-t 0.55.1 fixed `/mcp` failing every `tools/list` and
`tools/call` with `Duplicate MCP tool name: agentconfig_list` (#3490), and
let the MCP routes take the runtime directly, which removed this template's
last hand-written MCP wiring (#3491). Later releases shipped the cookbook
intake this list last waited on: the cookbook shell (smrt-svelte `./cookbook`)
and `smrt cookbook apply`, which copies this template by default
(smrt-start#4).

s-m-r-t 0.77.1 moved applications to SvelteKit 3: options live in
`vite.config.ts` (there is no `svelte.config.js`) and app imports use `#lib/*`
with a file extension. It also generates `/api/_resources`, which earlier
releases skipped (happyvertical/smrt#3913).

Still open on 0.77.1:

- **ChatGPT** needs a hosted profile with public OAuth; this template is
  local-only, and smrt-app-mcp validates bearer tokens but is not an OAuth
  authorization server.
- **`pnpm test` fails the signed-in `/mcp` tests.** smrt-vitest puts its test
  home inside this checkout, and the local runtime refuses to store data there
  (happyvertical/smrt#6020).
- **Signing out of the local profile is one-way.** The owner invitation works
  once and nothing issues a new sign-in link afterwards
  (happyvertical/smrt#6021).

## License

MIT © Happy Vertical Corporation
