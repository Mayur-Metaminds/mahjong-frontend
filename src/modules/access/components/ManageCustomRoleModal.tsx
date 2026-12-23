import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Button, FormField, Input, Modal } from "@/components";
import { useConfirmation } from "@/lib/confirmation";
import type { ApiError } from "@/lib/http/axiosClient";
import { useStorePath } from "@/modules/session/storePath";
import { accessApi, type Role } from "../api/accessApi";
import { useTenantAccess } from "../hooks/useTenantAccess";

export function ManageCustomRoleModal({
  role,
  onClose,
}: {
  role: Role;
  onClose: () => void;
}) {
  const { scope } = useTenantAccess();
  const path = useStorePath();
  const confirm = useConfirmation();
  const name = role.displayName ?? role.name;
  const [displayName, setDisplayName] = useState(name);
  const params = { ...scope, roleId: role.id };
  const usage = accessApi.useRoleUsageQuery(params, {
    refetchOnMountOrArgChange: true,
  });
  const [manage, saving] = accessApi.useManageRoleMutation();
  const data = usage.currentData;
  const inUse = !!(data?.assignments.length || data?.invitations.length);
  const canDelete =
    !!data &&
    !usage.isError &&
    !usage.isFetching &&
    !inUse &&
    !saving.isLoading;

  async function rename() {
    if (!displayName.trim() || displayName.trim() === name || saving.isLoading)
      return;
    try {
      await manage({
        ...params,
        action: "rename",
        displayName: displayName.trim(),
      }).unwrap();
      toast.success("Role renamed");
    } catch (error) {
      toast.error((error as ApiError).message ?? "Could not rename the role");
    }
  }

  async function cancelInvitation(
    invitation: NonNullable<typeof data>["invitations"][number],
  ) {
    if (
      !(await confirm({
        title: "Cancel staff invitation",
        message: `Cancel the invitation for ${invitation.email}?`,
        confirmLabel: "Cancel invitation",
        danger: true,
      }))
    )
      return;
    try {
      await manage({
        ...params,
        action: "cancelInvitation",
        invitationId: invitation.id,
      }).unwrap();
      toast.success("Invitation cancelled");
    } catch (error) {
      toast.error(
        (error as ApiError).message ?? "Could not cancel the invitation",
      );
    }
  }

  async function deleteRole() {
    if (
      !canDelete ||
      !(await confirm({
        title: "Delete role",
        message: `Delete ${name} and remove it from the role picker?`,
        confirmLabel: "Delete Role",
        danger: true,
      }))
    )
      return;
    try {
      await manage({ ...params, action: "delete" }).unwrap();
      toast.success("Role deleted");
      onClose();
    } catch (error) {
      toast.error((error as ApiError).message ?? "Could not delete the role");
    }
  }

  return (
    <Modal
      open
      trapFocus
      title={`Manage ${name}`}
      onClose={() => {
        if (!saving.isLoading) onClose();
      }}
    >
      <div className="space-y-4">
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void rename();
          }}
        >
          <FormField label="Role name" required>
            <Input
              aria-label="Role name"
              data-autofocus
              maxLength={60}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
            />
          </FormField>
          <Button
            type="submit"
            variant="secondary"
            disabled={
              !displayName.trim() ||
              displayName.trim() === name ||
              saving.isLoading
            }
          >
            Save Name
          </Button>
        </form>

        {usage.isFetching && !data && (
          <p role="status">Checking where this role is used…</p>
        )}
        {usage.isError && (
          <div role="alert" className="space-y-2">
            <p>Could not check where this role is used.</p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void usage.refetch()}
            >
              Retry
            </Button>
          </div>
        )}
        {inUse && (
          <section className="space-y-3">
            <p className="typo-caption">
              Reassign staff and cancel pending invitations before deleting this
              role.
            </p>
            {!!data?.assignments.length && (
              <div className="space-y-1">
                <h3 className="typo-label">Staff using this role</h3>
                <ul className="max-h-32 space-y-1 overflow-auto text-sm">
                  {data.assignments.map(
                    ({
                      id,
                      userId,
                      displayName: staffName,
                      email,
                      storeName,
                      storeId,
                    }) => (
                      <li key={id}>
                        <Link
                          className="underline"
                          to={path(`access/users/${userId}`)}
                        >
                          {staffName || email || userId}
                        </Link>
                        {" · "}
                        {storeName ?? storeId ?? "Organization-wide"}
                      </li>
                    ),
                  )}
                </ul>
                <Link
                  className="typo-caption underline"
                  to={path("access/users")}
                >
                  Reassign staff in Users
                </Link>
              </div>
            )}
            {!!data?.invitations.length && (
              <div className="space-y-1">
                <h3 className="typo-label">Pending invitations</h3>
                <ul className="max-h-40 space-y-1 overflow-auto text-sm">
                  {data.invitations.map((invitation) => (
                    <li
                      className="flex flex-wrap items-center justify-between gap-2"
                      key={invitation.id}
                    >
                      <span>{invitation.email}</span>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={saving.isLoading}
                        onClick={() => void cancelInvitation(invitation)}
                      >
                        Cancel Invitation
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={saving.isLoading}
          >
            Close
          </Button>
          <Button
            variant="danger"
            onClick={() => void deleteRole()}
            disabled={!canDelete}
          >
            Delete Role
          </Button>
        </div>
      </div>
    </Modal>
  );
}
