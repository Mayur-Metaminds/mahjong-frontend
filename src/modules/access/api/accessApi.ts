import { baseApi, type Page } from "@/lib/http/baseApi";
import {
  organizationHeaders,
  storeHeaders,
  type OrganizationScope,
} from "@/modules/session/tenantApi";

export type RoleGrant = "OrgAdmin" | "StoreManager" | "StoreStaff";
export interface StaffMember {
  userId: string;
  displayName?: string | null;
  email: string | null;
  mobileNumber: string | null;
  enabled: boolean;
  roles: { role: RoleGrant | "OrgOwner"; storeId: string | null }[];
}
interface Role {
  id: string;
  name: string;
  scope: string;
  permissions: {
    id: string;
    action: string;
    resource: string;
    enabled: boolean;
    fields: string[] | null;
  }[];
}
type Scope = OrganizationScope & { storeId?: string };

function request(scope: Scope) {
  return scope.storeId
    ? {
        headers: storeHeaders({ ...scope, storeId: scope.storeId }),
        tenantScope: "store" as const,
      }
    : {
        headers: organizationHeaders(scope),
        tenantScope: "organization" as const,
      };
}

export const accessApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    members: build.query<Page<StaffMember>, Scope & { page: number }>({
      query: ({ page, ...scope }) => ({
        ...request(scope),
        url: scope.storeId ? "/store/members" : "/organization/members",
        params: { page },
      }),
      providesTags: (_, __, scope) => [
        { type: "Members", id: scope.organizationId },
      ],
    }),
    inviteStaff: build.mutation<
      null,
      {
        scope: Scope;
        email: string;
        displayName?: string;
        role: RoleGrant;
        targetStoreId?: string;
      }
    >({
      query: ({ scope, email, displayName, role, targetStoreId }) => ({
        ...request(scope),
        url: `/${scope.storeId ? "store" : "organization"}/staff-invitations`,
        method: "POST",
        data: {
          email,
          ...(displayName?.trim() ? { displayName: displayName.trim() } : {}),
          role,
          ...(targetStoreId && !scope.storeId
            ? { storeId: targetStoreId }
            : {}),
        },
      }),
    }),
    createStaff: build.mutation<
      unknown,
      {
        scope: Scope;
        email: string;
        password: string;
        displayName?: string;
        role: RoleGrant;
        targetStoreId?: string;
      }
    >({
      query: ({
        scope,
        email,
        password,
        displayName,
        role,
        targetStoreId,
      }) => ({
        ...request(scope),
        url: `/${scope.storeId ? "store" : "organization"}/members/create`,
        method: "POST",
        data: {
          email,
          password,
          ...(displayName?.trim() ? { displayName: displayName.trim() } : {}),
          role,
          ...(targetStoreId && !scope.storeId
            ? { storeId: targetStoreId }
            : {}),
        },
      }),
      invalidatesTags: (_, __, { scope }) => [
        { type: "Members", id: scope.organizationId },
        { type: "Permissions", id: scope.organizationId },
      ],
    }),
    grant: build.mutation<
      unknown,
      {
        scope: Scope;
        userId: string;
        displayName?: string;
        role: RoleGrant;
        targetStoreId?: string;
        operation: "grant" | "revoke";
      }
    >({
      query: ({
        scope,
        userId,
        displayName,
        role,
        targetStoreId,
        operation,
      }) => ({
        ...request(scope),
        url: `/${scope.storeId ? "store" : "organization"}/members/${userId}`,
        method: "PATCH",
        data: {
          role,
          operation,
          ...(displayName?.trim() ? { displayName: displayName.trim() } : {}),
          ...(targetStoreId && !scope.storeId
            ? { storeId: targetStoreId }
            : {}),
        },
      }),
      invalidatesTags: (_, __, { scope }) => [
        { type: "Members", id: scope.organizationId },
        { type: "Permissions", id: scope.organizationId },
      ],
    }),
    memberStatus: build.mutation<
      unknown,
      OrganizationScope & { userId: string; enabled: boolean }
    >({
      query: ({ userId, enabled, ...scope }) => ({
        ...request(scope),
        url: `/organization/members/${userId}/status`,
        method: "PATCH",
        data: { enabled },
      }),
      invalidatesTags: (_, __, scope) => [
        { type: "Members", id: scope.organizationId },
      ],
    }),
    roles: build.query<{ roles: Role[] }, OrganizationScope>({
      query: (scope) => ({ ...request(scope), url: "/organization/roles" }),
      providesTags: (_, __, scope) => [
        { type: "Roles", id: scope.organizationId },
      ],
    }),
    setPermission: build.mutation<
      unknown,
      OrganizationScope & {
        roleId: string;
        permissionId: string;
        enabled: boolean;
      }
    >({
      query: ({ roleId, permissionId, enabled, ...scope }) => ({
        ...request(scope),
        url: `/organization/roles/${roleId}/permissions`,
        method: "PATCH",
        data: { permissionId, enabled },
      }),
      invalidatesTags: (_, __, scope) => [
        { type: "Roles", id: scope.organizationId },
        { type: "Permissions", id: scope.organizationId },
      ],
    }),
  }),
});
