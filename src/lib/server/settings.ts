/**
 * The `languages.settings` and `inference.settings` recipes: what this app
 * supplies to their framework surfaces (database, message catalogs, who may do
 * what, and the secret store). Both are on only while `smrt.cookbook.json`
 * names the recipe.
 */
import { resolveDatabase } from '@happyvertical/smrt-core';
import type {
  HostOperationDefinition,
  OperationContext,
  OperationSurfaceOptions,
} from '@happyvertical/smrt-core/operation-surface';
import { messageCatalog as inferenceCatalog } from '@happyvertical/smrt-inference/i18n/catalog';
import {
  createInferenceSettingsSurface,
  createUserInferenceResolver,
  guardInferenceEndpoints,
  INFERENCE_SETTINGS_OPERATIONS,
  registerUserInferenceResolver,
} from '@happyvertical/smrt-inference/provider-settings';
import { messageCatalog as languagesCatalog } from '@happyvertical/smrt-languages/i18n/catalog';
import {
  createLanguageSwitchSurface,
  LANGUAGE_SWITCH_OPERATIONS,
} from '@happyvertical/smrt-languages/switching';
import { SecretService } from '@happyvertical/smrt-secrets';
import { loadCookbookApp } from '@happyvertical/smrt-svelte/cookbook/server';
import { messageCatalog as svelteCatalog } from '@happyvertical/smrt-svelte/i18n/catalog';
import { buildI18nSnapshot } from '@happyvertical/smrt-svelte/i18n/server';
import { messageCatalog as uiCatalog } from '@happyvertical/smrt-ui/i18n/catalog';
import { assembleApplicationCatalog } from '@happyvertical/smrt-ui/i18n/catalog-tools';
import { registerPermissionDefinitions } from '@happyvertical/smrt-users';

import { hasCookbookFile } from '#lib/features.js';
import { runtime } from '#lib/server/smrt.js';

/**
 * OpenAI-compatible base URLs people may choose, besides the named vendors.
 * Operator configuration only: never fill this from a request or the database.
 */
const ALLOWED_BASE_URLS: readonly string[] = [];

/** The app's message catalogs; their locales are the ones that can be chosen. */
const CATALOGS = [uiCatalog, svelteCatalog, languagesCatalog, inferenceCatalog];
const APPLICATION_CATALOG = assembleApplicationCatalog(CATALOGS);

// The owner role gains these on the next start (new owners at setup).
registerPermissionDefinitions(
  [
    ...new Set(
      [...LANGUAGE_SWITCH_OPERATIONS, ...INFERENCE_SETTINGS_OPERATIONS].map(
        (operation) => operation.permission,
      ),
    ),
  ].map((slug) => ({ slug })),
);

export type SettingsRecipe = 'languages.settings' | 'inference.settings';

export async function hasSettingsRecipe(
  recipe: SettingsRecipe,
): Promise<boolean> {
  if (!hasCookbookFile()) return false;
  return (await loadCookbookApp()).cookbook.recipes.includes(recipe);
}

async function database() {
  const config = runtime.databaseConfig();
  if (!config) throw new Error('The runtime has no database configured.');
  return resolveDatabase(config);
}

/** The signed session's identity, or `null` (the surfaces answer 401). */
export function operationContext(locals: App.Locals): OperationContext | null {
  const type =
    locals.principalKind === 'human'
      ? 'user'
      : locals.principalKind === 'agent'
        ? 'agent'
        : null;
  const id = locals.user?.id;
  if (!type || !id || !locals.tenantId) return null;
  return { tenantId: locals.tenantId, actor: { type, id } };
}

/** `locals.permissions` already reflects the membership and session ceiling. */
export function permitFrom<Name extends string>(
  locals: App.Locals,
): NonNullable<OperationSurfaceOptions<Name>['permit']> {
  return ({ operation, context }) =>
    context.tenantId === locals.tenantId &&
    context.actor.id === locals.user?.id &&
    locals.permissions?.includes(operation.permission) === true;
}

/** The names of the operations this person may use (hides controls only). */
export function allowedOperations<Name extends string>(
  operations: readonly HostOperationDefinition<Name>[],
  locals: App.Locals,
): Name[] {
  return operations
    .filter((operation) => locals.permissions?.includes(operation.permission))
    .map((operation) => operation.name);
}

export function languageSettings(locals: App.Locals) {
  return createLanguageSwitchSurface({
    database: async () => ({ db: await database() }),
    catalogs: CATALOGS,
    permit: permitFrom(locals),
  });
}

async function createResolver() {
  const db = await database();
  // The local profile keeps its own master key; deployed profiles read
  // SMRT_SECRET_MASTER_KEY, and without it provider settings are unavailable.
  const secrets = (await runtime.secretMasterKey())
    ? await SecretService.create({
        db,
        masterKeyProvider: () => runtime.secretMasterKey(),
      })
    : undefined;
  const resolver = createUserInferenceResolver({ db, secrets });
  // Inference calls re-check a stored endpoint against the allowed list.
  registerUserInferenceResolver(
    guardInferenceEndpoints(resolver, ALLOWED_BASE_URLS),
  );
  return resolver;
}

let resolver: ReturnType<typeof createResolver> | undefined;

function inferenceResolver() {
  resolver ??= createResolver().catch((error: unknown) => {
    resolver = undefined;
    throw error;
  });
  return resolver;
}

export async function inferenceSettings(locals: App.Locals) {
  return createInferenceSettingsSurface({
    resolver: await inferenceResolver(),
    allowedBaseUrls: ALLOWED_BASE_URLS,
    permit: permitFrom(locals),
  });
}

/** Server start: stored provider settings apply from the first request. */
export async function initSettings(): Promise<void> {
  if (await hasSettingsRecipe('inference.settings')) await inferenceResolver();
}

/** The signed-in person's language and messages; `undefined` keeps English. */
export async function loadI18n(locals: App.Locals) {
  const context = operationContext(locals);
  if (!context || !(await hasSettingsRecipe('languages.settings'))) {
    return undefined;
  }
  if (!locals.permissions?.includes('languages.read')) return undefined;
  const view = await languageSettings(locals).invoke('get', context);
  return buildI18nSnapshot({
    locale: view.locale as string,
    catalog: APPLICATION_CATALOG,
    db: await database(),
    tenantId: context.tenantId,
  });
}
