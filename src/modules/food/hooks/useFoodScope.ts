import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';

export function useFoodScope() {
  const access = useTenantAccess();
  const scope = { ...access.scope, storeId: access.storeId ?? '' };
  return {
    scope,
    ready: access.enabled && !!access.storeId,
    allows: (action: string, resource: string, field?: string) =>
      access.allows(action, resource, 'store', field),
  };
}
