<script lang="ts">
import {
  AssistantDock,
  createAssistantHttpTransport,
} from '@happyvertical/smrt-chat/svelte';
import { AppShell } from '@happyvertical/smrt-svelte/app';
import {
  ShellDockTool,
  type ShellNavItem,
} from '@happyvertical/smrt-svelte/workspace';
import { webMcpToolDefinitions } from '@happyvertical/smrt-virt-web';
import type { ComponentProps } from 'svelte';
import { signOut } from '#lib/sign-out.js';
import { page } from '$app/state';
import type { LayoutProps } from './$types';

type DockRegistry = Parameters<
  NonNullable<ComponentProps<typeof AppShell>['dock']>
>[0];

let { data, children }: LayoutProps = $props();

const nav: ShellNavItem[] = [
  { href: '/', label: 'Notes', icon: 'book', description: 'Your notes' },
  {
    href: '/settings',
    label: 'Settings',
    icon: 'settings',
    description: 'Appearance, account and layout',
  },
];

const shellNav = $derived<ShellNavItem[]>([
  ...nav,
  ...(data.help
    ? [{ href: '/help', label: 'Help', description: 'Support requests' }]
    : []),
]);

const transport = createAssistantHttpTransport({ endpoint: '/api/assistant' });

// Browser agents (WebMCP) get the generated read-only tools while the owner is
// signed in.
const webmcp = $derived(
  data.session.authenticated
    ? {
        definitions: webMcpToolDefinitions,
        basePath: '/api',
        effects: ['read' as const],
      }
    : false,
);
</script>

{#snippet dock(registry: DockRegistry)}
  {#if data.session.authenticated}
    <ShellDockTool id="assistant" label="Assistant">
      {#snippet render()}
        <AssistantDock {transport} {registry} />
      {/snippet}
    </ShellDockTool>
  {/if}
{/snippet}

<AppShell
  title="smrt starter"
  nav={shellNav}
  currentHref={page.url.pathname}
  settingsHref="/settings"
  {webmcp}
  runtimeDiagnostics={data.session.authenticated}
  edgeToggles={{ left: true }}
  config={{ left: { initial: 'expanded' } }}
  user={data.session.user}
  onSignOut={signOut}
  phoneTabBar
  chrome={!page.route.id?.startsWith('/setup')}
  {dock}
>
  {@render children()}
</AppShell>
