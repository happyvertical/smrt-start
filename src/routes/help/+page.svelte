<script lang="ts">
import { SupportCenter } from '@happyvertical/smrt-svelte/support';
import type { PageProps } from './$types';

let { data }: PageProps = $props();
</script>

<svelte:head>
  <title>Help · {data.cookbookApp?.cookbook.name ?? 'smrt starter'}</title>
</svelte:head>

<!-- Report a problem and read your own requests; empty unless configured. -->
{#if data.session.authenticated && data.help}
  <h1>Help</h1>
  <SupportCenter basePath="/api/support" />
{/if}
