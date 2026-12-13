<script lang="ts">
import { ShellSettingsPage } from '@happyvertical/smrt-svelte/app';
import { CookbookSettingsPanels } from '@happyvertical/smrt-svelte/cookbook';
import {
  createOperationRestClient,
  INFERENCE_SETTINGS_OPERATIONS,
  type InferenceProviderHost,
  LANGUAGE_SWITCH_OPERATIONS,
  type LanguageSwitchHost,
} from '@happyvertical/smrt-svelte/recipe-settings';
import { signOut } from '#lib/sign-out.js';
import { invalidateAll } from '$app/navigation';
import type { PageProps } from './$types';

let { data }: PageProps = $props();

const basePath = '/api/settings';
const language: LanguageSwitchHost = {
  call: createOperationRestClient(LANGUAGE_SWITCH_OPERATIONS, { basePath }),
  can: (operation) =>
    data.allowed['languages.settings']?.includes(operation) === true,
  // The layout loads the messages of the chosen language.
  onchange: () => invalidateAll(),
};
const inference: InferenceProviderHost = {
  call: createOperationRestClient(INFERENCE_SETTINGS_OPERATIONS, { basePath }),
  can: (operation) =>
    data.allowed['inference.settings']?.includes(operation) === true,
};
const hosts: Record<string, object> = {
  'languages.settings': language,
  'inference.settings': inference,
};
</script>

<svelte:head>
  <title>Settings · {data.cookbookApp?.cookbook.name ?? 'smrt starter'}</title>
</svelte:head>

<!-- Appearance, account, and layout; preferences persist through the shell storageKey. -->
<ShellSettingsPage onSignOut={signOut}>
  {#snippet panels()}
    <!-- The settings panels of the cookbook's recipes; none without a cookbook. -->
    {#if data.cookbookApp && data.session.authenticated}
      <CookbookSettingsPanels
        panelProps={(panel) =>
          hosts[panel.recipeId] ? { host: hosts[panel.recipeId] } : null}
      />
    {/if}
  {/snippet}
</ShellSettingsPage>
