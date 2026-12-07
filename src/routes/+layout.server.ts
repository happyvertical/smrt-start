import { createSessionLayoutLoad } from '@happyvertical/smrt-app-runtime/sveltekit';
import { supportCookbookLinks } from '@happyvertical/smrt-product-kit/support/operations';
import { buildI18nSnapshot } from '@happyvertical/smrt-svelte/i18n/server';
import { assembleApplicationCatalog } from '@happyvertical/smrt-ui/i18n/catalog-tools';

import { notesEnabled } from '#lib/features.js';
import { loadCookbook } from '#lib/server/cookbook.js';
import { catalogs, settings } from '#lib/server/settings.js';
import { support } from '#lib/server/support.js';
import type { LayoutServerLoad } from './$types';

const session = createSessionLayoutLoad();

export const load: LayoutServerLoad = async (event) => {
  const data = await session(event);
  const signedIn = data.session.authenticated;
  const help = signedIn && support.enabled;
  const language = await settings.language(event.locals);
  const cookbookApp = await loadCookbook({ signedIn });
  return {
    ...data,
    notes: notesEnabled(),
    /** Offer the Help page: signed in, and support is configured. */
    help,
    /** The person's language (`languages.settings`); `undefined` is English. */
    i18n: language
      ? await buildI18nSnapshot({
          ...language,
          catalog: assembleApplicationCatalog(catalogs),
        })
      : undefined,
    /** The project's cookbook and recipe catalog; `null` without a cookbook. */
    cookbookApp: cookbookApp && {
      ...cookbookApp,
      cookbook: {
        ...cookbookApp.cookbook,
        links: [
          ...(cookbookApp.cookbook.links ?? []),
          ...supportCookbookLinks(help),
        ],
      },
    },
  };
};
