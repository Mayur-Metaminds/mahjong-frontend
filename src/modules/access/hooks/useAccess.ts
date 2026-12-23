import { useState } from "react";
import toast from "react-hot-toast";
import { tenantApi } from "@/modules/session/tenantApi";
import type { StaffUserRecord } from "@/utils/data/access/users/accessData";
import { accessApi, type RoleGrant } from "../api/accessApi";
import { useTenantAccess } from "./useTenantAccess";

export function useAccess() {
  const access = useTenantAccess();
  const canReadOrg = access.allows("read", "RoleAssignment", "organization");
  const canReadStore =
    !!access.storeId && access.allows("read", "RoleAssignment", "store");
  const scope = {
    ...access.scope,
    storeId: canReadOrg ? undefined : (access.storeId ?? undefined),
  };
  const [invite, inviting] = accessApi.useInviteStaffMutation();
  const [createStaff, creating] = accessApi.useCreateStaffMutation();
  const [page, setPage] = useState(1);
  const members = accessApi.useMembersQuery(
    { ...scope, page },
    { skip: !canReadOrg && !canReadStore },
  );
  const rolesQuery = accessApi.useRolesQuery(access.scope, {
    skip: !canReadOrg,
  });
  const storesQuery = tenantApi.useStoresQuery(access.scope, {
    skip: !access.enabled,
  });
  const stores = (storesQuery.currentData ?? []).filter(
    (store) => canReadOrg || store.id === access.storeId,
  );
  const [grant, granting] = accessApi.useGrantMutation();
  const [changeStatus, changing] = accessApi.useMemberStatusMutation();
  const [createRole, creatingRole] = accessApi.useCreateRoleMutation();
  const [savePermission, saving] = accessApi.useSetPermissionMutation();
  const [modalScope, setModalScope] = useState("");
  const scopeKey = `${scope.sessionId}:${scope.organizationId}:${scope.storeId ?? ""}`;
  const canManage = access.allows(
    "managePermissions",
    "RoleAssignment",
    "organization",
  );
  const users: StaffUserRecord[] = (members.currentData?.items ?? []).flatMap(
    (member) =>
      member.roles.map((role) => ({
        id: `${member.userId}:${role.role}:${role.storeId ?? ""}`,
        userId: member.userId,
        name:
          member.displayName?.trim() ||
          member.email?.split("@")[0] ||
          member.mobileNumber ||
          member.userId,
        email: member.email ?? "—",
        phone: member.mobileNumber ?? "—",
        role: role.role,
        roleLabel:
          role.displayName ??
          rolesQuery.currentData?.roles.find(({ name }) => name === role.role)
            ?.displayName ??
          role.role,
        storeId: role.storeId,
        storeScope: role.storeId
          ? (stores.find(({ id }) => id === role.storeId)?.name ?? role.storeId)
          : "All Stores",
        status: member.enabled ? "Active" : "Disabled",
      })),
  );
  const roles = rolesQuery.currentData?.roles ?? [];
  const canAssignAdmin = access.allows(
    "assignOrgAdmins",
    "RoleAssignment",
    "organization",
  );
  const canAssignManager = access.allows(
    "assignManagers",
    "RoleAssignment",
    canReadOrg ? "organization" : "store",
  );
  const canAssignStaff = access.allows(
    "assignStaff",
    "RoleAssignment",
    canReadOrg ? "organization" : "store",
  );
  const canAssign = (role: string) =>
    role === "OrgAdmin"
      ? canAssignAdmin
      : role === "StoreManager"
        ? canAssignManager
        : role === "StoreStaff"
          ? canAssignStaff
          : role.startsWith("custom_") && canManage;
  const isOrganizationRole = (role: RoleGrant) =>
    role === "OrgAdmin" ||
    roles.some(({ name, scope }) => name === role && scope === "organization");
  const report = (error: unknown) =>
    toast.error((error as { message?: string }).message ?? "Request failed");

  return {
    users,
    roles,
    stores,
    activeStoreId: access.storeId,
    page,
    setPage,
    members,
    canReadOrg,
    canReadStore,
    canManage,
    canAssign,
    isOrganizationRole,
    rolesLoading: rolesQuery.isFetching,
    rolesError: rolesQuery.isError,
    busy:
      inviting.isLoading ||
      creating.isLoading ||
      granting.isLoading ||
      changing.isLoading ||
      saving.isLoading ||
      creatingRole.isLoading,
    userModalOpen: modalScope === scopeKey,
    setUserModalOpen: (open: boolean) => setModalScope(open ? scopeKey : ""),
    async createUser({
      email,
      password,
      displayName,
      role,
      storeId,
    }: {
      email: string;
      password: string;
      displayName?: string;
      role: RoleGrant;
      storeId?: string;
    }) {
      if (creating.isLoading || (!canReadOrg && !canReadStore)) return false;
      try {
        await createStaff({
          scope,
          email,
          password,
          displayName,
          role,
          targetStoreId: storeId,
        }).unwrap();
        setModalScope("");
        toast.success("Staff account created");
        return true;
      } catch (error) {
        report(error);
        return false;
      }
    },
    async inviteUser(
      email: string,
      role: RoleGrant,
      storeId?: string,
      displayName?: string,
    ) {
      if (inviting.isLoading || (!canReadOrg && !canReadStore)) return false;
      try {
        await invite({
          scope,
          email,
          displayName,
          role,
          targetStoreId: storeId,
        }).unwrap();
        setModalScope("");
        toast.success("Staff invitation created");
        return true;
      } catch (error) {
        report(error);
        return false;
      }
    },
    async addUser({
      userId,
      displayName,
      role,
      storeId,
    }: {
      userId: string;
      displayName?: string;
      role: RoleGrant;
      storeId?: string;
    }) {
      if (granting.isLoading || (!canReadOrg && !canReadStore)) return false;
      try {
        await grant({
          scope,
          userId,
          displayName,
          role,
          targetStoreId: storeId,
          operation: "grant",
        }).unwrap();
        setModalScope("");
        toast.success("Staff access granted");
        return true;
      } catch (error) {
        report(error);
        return false;
      }
    },
    async toggleUserStatus(user: StaffUserRecord) {
      if (!canManage || !user.userId || changing.isLoading) return;
      try {
        await changeStatus({
          ...access.scope,
          userId: user.userId,
          enabled: user.status === "Disabled",
        }).unwrap();
        toast.success("User status updated");
      } catch (error) {
        report(error);
      }
    },
    async updateUser({
      user,
      displayName,
      role,
      storeId,
    }: {
      user: StaffUserRecord;
      displayName?: string;
      role: RoleGrant;
      storeId?: string;
    }) {
      if (
        !canManage ||
        !user.userId ||
        user.role === "OrgOwner" ||
        granting.isLoading
      )
        return false;
      const nextStoreId = isOrganizationRole(role) ? undefined : storeId;
      const roleChanged =
        role !== user.role || (nextStoreId ?? null) !== (user.storeId ?? null);
      try {
        await grant({
          scope,
          userId: user.userId,
          displayName,
          role,
          targetStoreId: nextStoreId,
          operation: "grant",
        }).unwrap();
        if (roleChanged) {
          await grant({
            scope,
            userId: user.userId,
            role: user.role as RoleGrant,
            targetStoreId: user.storeId ?? undefined,
            operation: "revoke",
          }).unwrap();
        }
        toast.success("Staff member updated");
        return true;
      } catch (error) {
        report(error);
        return false;
      }
    },
    async removeUser(user: StaffUserRecord) {
      if (
        !canManage ||
        !user.userId ||
        user.role === "OrgOwner" ||
        granting.isLoading
      )
        return false;
      try {
        await grant({
          scope,
          userId: user.userId,
          role: user.role as RoleGrant,
          targetStoreId: user.storeId ?? undefined,
          operation: "revoke",
        }).unwrap();
        toast.success("Staff access removed");
        return true;
      } catch (error) {
        report(error);
        return false;
      }
    },
    async createRole(
      displayName: string,
      scope: "organization" | "store",
      starterAccess: boolean,
    ) {
      if (!canManage || creatingRole.isLoading) return false;
      try {
        await createRole({
          ...access.scope,
          displayName,
          scope,
          starterAccess,
        }).unwrap();
        toast.success("Role created");
        return true;
      } catch (error) {
        report(error);
        return false;
      }
    },
    async toggleRolePermission(
      roleId: string,
      permissionId: string,
      enabled: boolean,
    ) {
      if (!canManage || saving.isLoading) return;
      try {
        await savePermission({
          ...access.scope,
          roleId,
          permissionId,
          enabled,
        }).unwrap();
        toast.success("Permission updated");
      } catch (error) {
        report(error);
      }
    },
  };
}
