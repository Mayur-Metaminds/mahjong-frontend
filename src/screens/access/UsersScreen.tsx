import { Link } from "react-router-dom";
import { useStorePath } from "@/modules/session/storePath";
import { useState } from "react";
import toast from "react-hot-toast";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  Dropdown,
  FormField,
  Input,
  Modal,
  PageHeader,
  Tabs,
  type DataTableColumn,
} from "@/components";
import { useAccess } from "@/modules/access";
import type { StaffUserRecord } from "@/utils/data/access/users/accessData";
import type { RoleGrant } from "@/modules/access/api/accessApi";

export default function UsersScreen() {
  const vm = useAccess();
  const path = useStorePath();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [method, setMethod] = useState<"create" | "invite">("create");
  const sendInviteEmail = method === "invite";
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<RoleGrant>("StoreStaff");
  const [storeId, setStoreId] = useState("");
  const [editingUser, setEditingUser] = useState<StaffUserRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState<RoleGrant>("StoreStaff");
  const [editStoreId, setEditStoreId] = useState("");
  const [removingUser, setRemovingUser] = useState<StaffUserRecord | null>(
    null,
  );
  const selectedStore =
    vm.stores.find((store) => store.id === storeId) ??
    vm.stores.find((store) => store.id === vm.activeStoreId) ??
    vm.stores[0];
  const selectedEditStore =
    vm.stores.find((store) => store.id === editStoreId) ??
    vm.stores.find((store) => store.id === vm.activeStoreId) ??
    vm.stores[0];

  const orgRole = vm.isOrganizationRole(role);
  const editOrgRole = vm.isOrganizationRole(editRole);
  const builtInOptions = [
    { label: "Organization Admin", value: "OrgAdmin" },
    { label: "Store Manager", value: "StoreManager" },
    { label: "Store Staff", value: "StoreStaff" },
  ].filter(({ value }) => vm.canAssign(value));
  const customOptions = vm.roles
    .filter(({ displayName, name }) => displayName && vm.canAssign(name))
    .map(({ name, displayName }) => ({
      label: displayName ?? name,
      value: name,
    }));
  const roleOptions = [...builtInOptions, ...customOptions];
  const noStore = !orgRole && !selectedStore;
  const noEditStore = !editOrgRole && !selectedEditStore;
  const openAddStaff = () => {
    setMethod("create");
    setEmail("");
    setPassword("");
    setDisplayName("");
    setRole("StoreStaff");
    setStoreId("");
    vm.setUserModalOpen(true);
  };

  const openEditStaff = (user: StaffUserRecord) => {
    setEditingUser(user);
    setEditName(user.name);
    setEditRole(user.role as RoleGrant);
    setEditStoreId(user.storeId ?? "");
  };

  const handleUpdate = async () => {
    if (!editingUser || vm.busy) return;
    if (noEditStore) {
      toast.error("Choose a store");
      return;
    }
    if (
      await vm.updateUser({
        user: editingUser,
        displayName: editName.trim() || undefined,
        role: editRole,
        storeId: editOrgRole ? undefined : selectedEditStore?.id,
      })
    ) {
      setEditingUser(null);
    }
  };

  const handleRemove = async () => {
    if (!removingUser || vm.busy) return;
    if (await vm.removeUser(removingUser)) {
      setRemovingUser(null);
    }
  };

  const handleCreate = async () => {
    if (vm.busy || !email.trim() || !vm.canAssign(role)) return;
    if (noStore) {
      toast.error("Choose a store");
      return;
    }
    if (sendInviteEmail) {
      if (
        await vm.inviteUser(
          email.trim(),
          role,
          orgRole ? undefined : selectedStore?.id,
          displayName.trim() || undefined,
        )
      ) {
        setEmail("");
        setDisplayName("");
      }
      return;
    }
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (
      await vm.createUser({
        email: email.trim(),
        password,
        displayName: displayName.trim() || undefined,
        role,
        storeId: orgRole ? undefined : selectedStore?.id,
      })
    ) {
      setEmail("");
      setPassword("");
      setDisplayName("");
    }
  };

  const columns: DataTableColumn<StaffUserRecord>[] = [
    {
      key: "name",
      header: "User",
      className: "px-2.5",
      sortValue: (u) => u.name,
      render: (u) => (
        <div>
          <p className="font-medium">{u.name}</p>
          <p className="typo-caption">{u.email}</p>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      className: "px-2.5 whitespace-nowrap",
      render: (u) => <span className="typo-mono text-xs">{u.phone}</span>,
    },
    {
      key: "role",
      header: "Role",
      className: "px-2.5 whitespace-nowrap",
      render: (u) => <Badge tone="primary">{u.roleLabel ?? u.role}</Badge>,
    },
    {
      key: "store",
      header: "Store Scope",
      className: "px-2.5 whitespace-nowrap",
      render: (u) => <span className="text-xs">{u.storeScope}</span>,
    },
    {
      key: "status",
      header: "Status",
      className: "px-2.5 whitespace-nowrap",
      render: (u) => (
        <Badge tone={u.status === "Active" ? "success" : "danger"}>
          {u.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "px-2.5 whitespace-nowrap",
      render: (u) => {
        const disabled = !vm.canManage || vm.busy || !vm.canAssign(u.role);
        return (
          <div className="flex flex-nowrap items-center justify-between gap-1.5 whitespace-nowrap">
            {vm.canReadOrg && u.userId && (
              <Link
                className="text-xs font-medium underline underline-offset-2"
                to={path(`access/users/${u.userId}`)}
                aria-label={`View permissions for ${u.name}`}
              >
                View Permissions
              </Link>
            )}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openEditStaff(u)}
              disabled={disabled}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              size="sm"
              variant={u.status === "Active" ? "danger" : "primary"}
              onClick={() => void vm.toggleUserStatus(u)}
              disabled={disabled}
            >
              {u.status === "Active" ? "Disable" : "Enable"}
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => setRemovingUser(u)}
              disabled={disabled}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        );
      },
    },
//     {
//   key: 'testBackground',
//   header: 'New Column Test',
//   className: 'min-w-[450px] whitespace-nowrap',
//   render: () => <span>Testing background overflow</span>,
// },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users & Staff Access"
        subtitle="Manage organization and store staff accounts and their assigned roles."
        actions={
          <Button
            size="sm"
            disabled={!vm.canReadOrg && !vm.canReadStore}
            onClick={openAddStaff}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Staff
          </Button>
        }
      />

      <DataTable
        columns={columns}
        data={vm.users}
        rowKey={(u) => u.id}
        stickyHeader
        pageSize={20}
        serverPagination={
          vm.members.currentData && {
            page: vm.page,
            totalPages: vm.members.currentData.meta.totalPages,
            totalItems: vm.members.currentData.meta.total,
            onPageChange: vm.setPage,
          }
        }
        searchPlaceholder="Search user name, email, or role..."
        searchKeys={["name", "email", "role", "storeScope"]}
      />

      {vm.members.isError && <p role="alert">Could not load staff accounts.</p>}

      <Modal
        open={vm.userModalOpen}
        onClose={() => vm.setUserModalOpen(false)}
        title="Add Staff"
        subtitle={
          sendInviteEmail
            ? "Access begins after the staff member accepts the invitation."
            : "Create a staff account directly with an initial password."
        }
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void handleCreate();
          }}
        >
          <Tabs
            value={method}
            onChange={(value) =>
              setMethod(value === "invite" ? "invite" : "create")
            }
            options={[
              { id: "create", label: "Create directly" },
              { id: "invite", label: "Invite by email" },
            ]}
          />
          <FormField label="Staff Email" required>
            <Input
              type="email"
              aria-label="Staff Email"
              placeholder="name@example.com"
              autoComplete="off"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              maxLength={254}
            />
          </FormField>
          {!sendInviteEmail && (
            <FormField label="Initial Password" required>
              <Input
                type="password"
                aria-label="Initial Password"
                placeholder="Minimum 8 characters"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={8}
                maxLength={72}
              />
            </FormField>
          )}
          <FormField label="Staff Name">
            <Input
              aria-label="Staff Name"
              placeholder="e.g. Aarav Sharma"
              autoComplete="off"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              maxLength={120}
            />
          </FormField>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Role" required>
              <Dropdown
                fullWidth
                ariaLabel="Staff role"
                value={role}
                onChange={(v) => setRole(v as RoleGrant)}
                options={roleOptions}
              />
            </FormField>
            <FormField label="Store access" required={!orgRole}>
              <Dropdown
                fullWidth
                ariaLabel="Store access"
                placeholder="Select a store"
                value={orgRole ? "all" : (selectedStore?.id ?? "")}
                onChange={setStoreId}
                disabled={orgRole}
                options={
                  orgRole
                    ? [{ label: "All stores", value: "all" }]
                    : vm.stores.map(({ id, name }) => ({
                        label: name,
                        value: id,
                      }))
                }
              />
            </FormField>
          </div>
          {noStore && (
            <p role="status" className="typo-caption">
              A store is required for this role.
            </p>
          )}
          {sendInviteEmail && import.meta.env.DEV && (
            <p className="typo-caption">
              With development link logging enabled, the invitation URL appears
              in the backend console.
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => vm.setUserModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={vm.busy || noStore || !vm.canAssign(role)}
            >
              {vm.busy
                ? sendInviteEmail
                  ? "Creating invitation…"
                  : "Creating staff…"
                : sendInviteEmail
                  ? "Send Invitation"
                  : "Create Staff"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="Edit Staff"
        subtitle={
          editingUser
            ? `Update name, position, and store scope for ${editingUser.email}`
            : ""
        }
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void handleUpdate();
          }}
        >
          <FormField label="Staff Name">
            <Input
              aria-label="Edit Staff Name"
              placeholder="e.g. Aarav Sharma"
              autoComplete="off"
              value={editName}
              onChange={(event) => setEditName(event.target.value)}
              maxLength={120}
            />
          </FormField>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Role" required>
              <Dropdown
                fullWidth
                ariaLabel="Edit staff role"
                value={editRole}
                onChange={(v) => setEditRole(v as RoleGrant)}
                options={roleOptions}
              />
            </FormField>
            <FormField label="Store access" required={!editOrgRole}>
              <Dropdown
                fullWidth
                ariaLabel="Edit store access"
                placeholder="Select a store"
                value={editOrgRole ? "all" : (selectedEditStore?.id ?? "")}
                onChange={setEditStoreId}
                disabled={editOrgRole}
                options={
                  editOrgRole
                    ? [{ label: "All stores", value: "all" }]
                    : vm.stores.map(({ id, name }) => ({
                        label: name,
                        value: id,
                      }))
                }
              />
            </FormField>
          </div>
          {noEditStore && (
            <p role="status" className="typo-caption">
              A store is required for this role.
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditingUser(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={vm.busy || noEditStore || !vm.canAssign(editRole)}
            >
              {vm.busy ? "Saving…" : "Save Changes"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(removingUser)}
        onClose={() => setRemovingUser(null)}
        title="Remove Staff Access"
        subtitle={
          removingUser
            ? `Revoke ${removingUser.role} access for ${removingUser.name} (${removingUser.email})?`
            : ""
        }
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setRemovingUser(null)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={() => void handleRemove()}
            disabled={vm.busy}
          >
            {vm.busy ? "Removing…" : "Delete Staff"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
