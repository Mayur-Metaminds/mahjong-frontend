import { useAppSelector } from "@/app/hooks";
import { can, tenantApi } from "@/modules/session/tenantApi";

export function useTenantAccess() {
  const {
    sessionId,
    organizationId,
    storeId,
    portalRole,
    platformPermissions,
  } = useAppSelector((state) => state.session);
  const scope = {
    sessionId: sessionId ?? "",
    organizationId: organizationId ?? "",
  };
  const enabled = !!sessionId && !!organizationId && portalRole === "tenant";
  const organization = tenantApi.usePermissionsQuery(scope, { skip: !enabled });
  const store = tenantApi.usePermissionsQuery(
    { ...scope, storeId: storeId ?? "" },
    { skip: !enabled || !storeId },
  );
  const orgGrants = organization.currentData?.permissions ?? [];
  const storeGrants = store.currentData?.permissions ?? [];
  const allows = (
    action: string,
    resource: string,
    level?: "organization" | "store",
    field?: string,
  ) =>
    portalRole === "super_admin"
      ? platformPermissions.includes(`${action}:${resource}`)
      : can(
          (level === "organization"
            ? orgGrants
            : level === "store"
              ? storeGrants
              : [...orgGrants, ...storeGrants]
          ).filter(({ fields }) => !field || fields === null || fields.includes(field)),
          action,
          resource,
        );

  return {
    scope,
    storeId,
    enabled,
    allows,
    loading: organization.isFetching || store.isFetching,
  };
}
