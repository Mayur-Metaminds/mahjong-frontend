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
  const [managedRoleId, setManagedRoleId] = useState<string>();
  const managedRole = vm.roles.find(({ id }) => id === managedRoleId);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [starterAccess, setStarterAccess] = useState(false);
  const [scope, setScope] = useState<"store" | "organization">("store");
  const permissions = new Map(
    vm.roles.flatMap(({ permissions }) =>
      permissions.map((permission) => [permission.id, permission] as const),
    ),
  );
  const rows = [...permissions.values()].sort(
    (a, b) =>
      a.resource.localeCompare(b.resource) || a.action.localeCompare(b.action),
  );
  const cells = new Map(
    vm.roles.map(
      (role) =>
        [
          role.id,
          new Map(
            role.permissions.map((permission) => [permission.id, permission]),
          ),
        ] as const,
    ),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Permissions"
        actions={
          vm.canManage && (
            <Button onClick={() => setCreating(true)}>Create Role</Button>
          )
        }
      />
      {vm.rolesError && (
        <p role="alert">Could not load roles and permissions.</p>
      )}
      <Card className="space-y-3">
        <h3 className="typo-h3">Permission Matrix</h3>
        {vm.canManage && (
          <p className="typo-caption">
            Check a permission to grant it. Clear the checkbox to revoke it.
          </p>
        )}
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border-default)]">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--border-default)]">
                <th
                  scope="col"
                  className="sticky left-0 min-w-56 bg-[var(--bg-surface)] px-4 py-3 text-left"
                >
                  Permission
                </th>
                {vm.roles.map((role) => (
                  <th
                    scope="col"
                    key={role.id}
                    className="min-w-28 px-3 py-3 text-center"
                  >
                    {displayRole(role)}
                    <span className="block typo-caption capitalize">
                      {role.scope}
                    </span>
                    {vm.canManage && role.name.startsWith("custom_") && (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Manage ${displayRole(role)}`}
                        onClick={() => setManagedRoleId(role.id)}
                      >
                        Manage
                      </Button>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ id, action, resource, fields }) => (
                <tr
                  key={id}
                  className="border-b border-[var(--border-default)] last:border-b-0"
                >
                  <th
                    scope="row"
                    className="sticky left-0 bg-[var(--bg-surface)] px-4 py-2 text-left"
                  >
                    <span className="font-medium">{displayName(resource)}</span>{" "}
                    <Badge tone="info">{displayName(action)}</Badge>
                    {fields?.length ? (
                      <span className="block typo-caption">
                        {fields.map(displayName).join(", ")}
                      </span>
                    ) : null}
                  </th>
                  {vm.roles.map((role) => {
                    const permission = cells.get(role.id)?.get(id);
                    return (
                      <td key={role.id} className="px-3 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={permission?.enabled ?? false}
                          disabled={vm.busy || !permission?.editable}
                          aria-label={`${displayRole(role)} · ${displayName(action)} ${displayName(resource)}`}
                          className="h-4 w-4 accent-[var(--color-primary)] disabled:opacity-40"
                          onChange={(event) =>
                            void vm.toggleRolePermission(
                              role.id,
                              id,
                              event.target.checked,
                            )
                          }
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {vm.rolesLoading && !vm.roles.length && (
          <p role="status" className="typo-caption">
            Loading roles…
          </p>
        )}
      </Card>
      {managedRole && vm.canManage && (
        <ManageCustomRoleModal
          key={managedRole.id}
          role={managedRole}
          onClose={() => setManagedRoleId(undefined)}
        />
      )}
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
              (await vm.createRole(name.trim(), scope, starterAccess))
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
                setScope(value === "organization" ? "organization" : "store")
              }
              options={[
                { value: "store", label: "Store" },
                { value: "organization", label: "Organization" },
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
            <p id="starter-staff-access-hint" className="typo-caption">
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
            <Button type="submit" disabled={!name.trim() || vm.busy}>
              Create Role
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
