/**
 * The `languages.settings` and `inference.settings` recipes, mounted once by
 * the framework. Each is on only while `smrt.cookbook.json` names it.
 */
import { createRecipeSurfaceMount } from '@happyvertical/smrt-app-runtime/sveltekit';
import { inferenceSettingsRecipeSurface } from '@happyvertical/smrt-inference/provider-settings';
import { languageSettingsRecipeSurface } from '@happyvertical/smrt-languages/switching';
import {
  loadCookbookApp,
  loadCookbookCatalogs,
} from '@happyvertical/smrt-svelte/cookbook/server';

import { hasCookbookFile } from '#lib/features.js';
import { runtime } from '#lib/server/smrt.js';

/**
 * The message catalogs of everything the cookbook shows; their locales are the
 * ones that can be chosen.
 */
export const catalogs = hasCookbookFile()
  ? await loadCookbookCatalogs(await loadCookbookApp())
  : [];

export const settings = createRecipeSurfaceMount(runtime, {
  surfaces: [
    languageSettingsRecipeSurface({ catalogs }),
    // OpenAI-compatible base URLs people may choose besides the named vendors.
    // Operator configuration only: never fill it from a request or the database.
    inferenceSettingsRecipeSurface({ allowedBaseUrls: [] }),
  ],
  recipes: async () =>
    hasCookbookFile() ? (await loadCookbookApp()).cookbook.recipes : [],
});
