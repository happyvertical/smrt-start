<script lang="ts">
import { ShellSettingsPage } from '@happyvertical/smrt-svelte/app';
import { signOut } from '#lib/sign-out.js';
</script>

<svelte:head>
  <title>Settings · smrt starter</title>
</svelte:head>

<ShellSettingsPage onSignOut={signOut} />
