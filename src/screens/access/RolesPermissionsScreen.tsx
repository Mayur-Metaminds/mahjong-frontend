
import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Dropdown,
  FormField,
  Input,
  Modal,
  PageHeader,
} from "@/components";
import { useAccess } from "@/modules/access";
import { ManageCustomRoleModal } from "@/modules/access/components/ManageCustomRoleModal";
import type { Role } from "@/modules/access/api/accessApi";

const labels: Record<string, string> = {
  OrgOwner: "Owner",
  OrgAdmin: "Admin",
  StoreManager: "Store Manager",
  StoreStaff: "Store Staff",
};

const displayRole = (role: Role) =>
  role.displayName || labels[role.name] || role.name;

const displayName = (value: string) =>
  value.replace(/([a-z])([A-Z])/g, "$1 $2");

export default function RolesPermissionsScreen() {
  const vm = useAccess();

  const [selectedRoleId, setSelectedRoleId] = useState<string>();
  const [managedRoleId, setManagedRoleId] = useState<string>();

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [starterAccess, setStarterAccess] = useState(false);
  const [scope, setScope] = useState<"store" | "organization">("store");

  const selectedRole = vm.roles.find(
    ({ id }) => id === selectedRoleId,
  );

  const managedRole = vm.roles.find(
    ({ id }) => id === managedRoleId,
  );

// Collect all available permissions across roles.
const allPermissions = new Map(
  vm.roles.flatMap((role) =>
    role.permissions.map((permission) => [
      permission.id,
      permission,
    ] as const),
  ),
);

// Get the selected role's actual permissions.
const selectedRolePermissions = new Map(
  (selectedRole?.permissions ?? []).map((permission) => [
    permission.id,
    permission,
  ]),
);

// Group the complete permission list by resource.
const permissionGroups = new Map<
  string,
  (typeof vm.roles)[number]["permissions"]
>();

[...allPermissions.values()]
  .sort(
    (a, b) =>
      a.resource.localeCompare(b.resource) ||
      a.action.localeCompare(b.action),
  )
  .forEach((permission) => {
    const group = permissionGroups.get(permission.resource) ?? [];
    group.push(permission);
    permissionGroups.set(permission.resource, group);
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Permissions"
        actions={
          vm.canManage && (
            <Button onClick={() => setCreating(true)}>
              Create Role
            </Button>
          )
        }
      />

      {vm.rolesError && (
        <p role="alert">
          Could not load roles and permissions.
        </p>
      )}

      {/* Roles list */}
      <Card className="space-y-4">
  <div>
    <h3 className="typo-h3">Available Roles</h3>
    <p className="typo-caption mt-1">
      Select a role to view and manage its permissions.
    </p>
  </div>

  {vm.rolesLoading && !vm.roles.length ? (
    <p role="status" className="typo-caption">
      Loading roles…
    </p>
  ) : vm.roles.length === 0 ? (
    <p className="typo-caption">No roles available.</p>
  ) : (
    <div className="space-y-3">
      {vm.roles.map((role) => (
        <div
          key={role.id}
          className="flex items-center glass-card gap-3 rounded-lg border border-[var(--border-default)] p-3 hover:bg-[var(--bg-surface-hover)]"
        >
          <button
            type="button"
            onClick={() => setSelectedRoleId(role.id)}
            className="cursor-pointer flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
          >
            <div>
              <p className="font-medium">
                {displayRole(role)}
              </p>
              <p className="typo-caption capitalize">
                {role.scope} role
              </p>
            </div>

            <span className="flex items-center gap-2">
              <Badge>
                {role.permissions.length} permissions
              </Badge>
              <span aria-hidden="true">→</span>
            </span>
          </button>

          {vm.canManage && role.name.startsWith("custom_") && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setManagedRoleId(role.id)}
            >
              Manage
            </Button>
          )}
        </div>
      ))}
    </div>
  )}
</Card>

      {/* Selected role permissions modal */}
    {selectedRole && (
  <Modal
    open={true}
    title={`${displayRole(selectedRole)} – Permissions`}
    onClose={() => setSelectedRoleId(undefined)}
    maxWidthClass="max-w-2xl"

  >
    <div className="space-y-4 w-[full]">
      <div className="flex items-center justify-between">
        <p className="typo-caption">
          Manage access permissions for this role.
        </p>
        <Badge tone="neutral">{selectedRole.scope}</Badge>
      </div>

      {/* <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1"> */}
      <div className="space-y-4 -mr-2">
        {[...permissionGroups.entries()].map(
          ([resource, permissions]) => (
            <Card key={resource} className="space-y-3 w-full min-w-0">
              <h3 className="font-semibold">
                {displayName(resource)}
              </h3>

              <div className=" divide-y divide-[var(--border-default)]">
                {permissions.map((permission) => {
                  const rolePermission =
                    selectedRolePermissions.get(permission.id);

                  const enabled =
                    rolePermission?.enabled ?? false;

                  const editable =
                    rolePermission?.editable ?? false;

                  return (
                    <div
                      key={permission.id}
                      className="flex items-center justify-between gap-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-medium">
                          {displayName(permission.action)}
                        </p>

                        {permission.fields?.length ? (
                          <p className="typo-caption mt-1">
                            {permission.fields
                              .map(displayName)
                              .join(", ")}
                          </p>
                        ) : null}
                      </div>

                      <input
                        type="checkbox"
                        role="switch"
                        checked={enabled}
                        disabled={
                          vm.busy ||
                          !vm.canManage ||
                          !rolePermission ||
                          !editable
                        }
                        aria-label={`${displayName(permission.action)} ${displayName(resource)}`}
                        className="relative h-5 w-9 shrink-0 cursor-pointer appearance-none rounded-full bg-slate-400 transition-colors before:absolute before:left-0.5 before:top-0.5 before:h-4 before:w-4 before:rounded-full before:bg-white before:transition-transform checked:bg-[var(--color-primary)] checked:before:translate-x-4 checked:before:bg-[var(--color-primary-foreground)] disabled:cursor-not-allowed disabled:opacity-40"
                        onChange={(event) =>
                          void vm.toggleRolePermission(
                            selectedRole.id,
                            permission.id,
                            event.target.checked,
                          )
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </Card>
          ),
        )}
      </div>

      <div className="flex justify-end border-t border-[var(--border-default)] pt-3">
        <Button
          variant="secondary"
          onClick={() => setSelectedRoleId(undefined)}
        >
          Close
        </Button>
      </div>
    </div>
  </Modal>
)}

      {/* Manage custom role */}
      {managedRole && vm.canManage && (
        <ManageCustomRoleModal
          key={managedRole.id}
          role={managedRole}
          onClose={() => setManagedRoleId(undefined)}
        />
      )}

      {/* Create role modal - existing functionality retained */}
      <Modal
        open={creating}
        title="Create Role"
        onClose={() => setCreating(false)}
      >
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();

            if (
              name.trim() &&
              (await vm.createRole(
                name.trim(),
                scope,
                starterAccess,
              ))
            ) {
              setName("");
              setScope("store");
              setStarterAccess(false);
              setCreating(false);
            }
          }}
        >
          <FormField label="Role name" required>
            <Input
              aria-label="Role name"
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={60}
              required
            />
          </FormField>

          <FormField label="Role scope" required>
            <Dropdown
              ariaLabel="Role scope"
              value={scope}
              fullWidth
              onChange={(value) =>
                setScope(
                  value === "organization"
                    ? "organization"
                    : "store",
                )
              }
              options={[
                { value: "store", label: "Store" },
                {
                  value: "organization",
                  label: "Organization",
                },
              ]}
            />
          </FormField>

          <div className="space-y-1 rounded-[var(--radius-sm)] border border-[var(--border-default)] p-3">
            <Checkbox
              checked={starterAccess}
              onChange={setStarterAccess}
              label="Include starter staff access"
              aria-describedby="starter-staff-access-hint"
            />

            <p
              id="starter-staff-access-hint"
              className="typo-caption"
            >
              Read-only access to the store, Bookings, and Seat Map.
              {scope === "organization"
                ? " This scope applies to all stores in the organization."
                : " Assign the role to a staff member at a store to give them access."}
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreating(false)}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              disabled={!name.trim() || vm.busy}
            >
              Create Role
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
