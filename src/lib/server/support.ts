/**
 * In-app support: on only when `WORK_SUPPORT_URL`, `WORK_SUPPORT_PRODUCT_KEY`
 * and `WORK_SUPPORT_SECRET` are all set (some of them is a start-up error).
 * What the app decides: who may use it, and who Work is told the person is.
 */
import type { OperationContext } from '@happyvertical/smrt-core/operation-surface';
import {
  createSupportSurface,
  SUPPORT_OPERATIONS,
  type SupportSurfaceOptions,
} from '@happyvertical/smrt-product-kit/support/surface';
import {
  getCurrentSessionPermissionContext,
  registerPermissionDefinitions,
} from '@happyvertical/smrt-users';

// Before the runtime starts, so the owner gains them.
registerPermissionDefinitions(
  [...new Set(SUPPORT_OPERATIONS.map((operation) => operation.permission))].map(
    (slug) => ({ slug }),
  ),
);

/** `options.client` is for tests (`.../support/testing`). */
export function createAppSupport(
  options: Pick<SupportSurfaceOptions, 'client' | 'env'> = {},
) {
  return createSupportSurface({
    ...options,
    // The runtime holds the caller's live permissions, capped to the session
    // or token, for both a signed-in request and an `/mcp` call.
    permit: ({ operation, context }) => {
      const held = getCurrentSessionPermissionContext();
      return (
        held?.userId === context.actor.id &&
        held.tenantId === context.tenantId &&
        held.permissions.includes(operation.permission)
      );
    },
    // Decides which requests a person sees: changing it hides earlier ones.
    identify: ({ tenantId, actor }) => ({
      externalUserId: `${tenantId}:${actor.id}`,
    }),
  });
}

export const support = createAppSupport();

/** A person from a signed session or token; anything else is `null` (401). */
export function supportContext(
  userId: string | null | undefined,
  tenantId: string | null | undefined,
  kind: string | null | undefined,
): OperationContext | null {
  return userId && tenantId && kind === 'human'
    ? { tenantId, actor: { type: 'user', id: userId } }
    : null;
}

/** The caller the runtime bound for this `/mcp` request. */
export function boundCaller(): OperationContext | null {
  const held = getCurrentSessionPermissionContext();
  return supportContext(held?.userId, held?.tenantId, 'human');
}
