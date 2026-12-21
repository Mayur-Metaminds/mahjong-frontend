
import { Badge, Card, PageHeader } from '@/components';
import { useAccess } from '@/modules/access';

const PERMISSION_SECTIONS = [
  {
    id: 'tables',
    title: 'Tables & Inventory',
    items: [
      { key: 'read:Table', label: 'View Seat Map & Tables' },
      { key: 'manage:Table', label: 'Create, Edit, Block Tables & Pricing' },
    ],
  },
  {
    id: 'bookings',
    title: 'Bookings & Matchmaking',
    items: [
      { key: 'read:Booking', label: 'View Bookings' },
      { key: 'create:Booking', label: 'Create / Allot Bookings' },
      { key: 'update:Booking', label: 'Check-in, Cancel & Record Payment' },
      { key: 'manage:Booking', label: 'Full Booking & Override Control' },
    ],
  },
  {
    id: 'events',
    title: 'Events & Ticketing',
    items: [
      {
        key: 'manage:Event',
        label: 'Create, Publish, Cancel & Book Events',
      },
    ],
  },
  {
    id: 'customers',
    title: 'Customers & Reports',
    items: [
      {
        key: 'read:Customer',
        label: 'View Customer Profiles & Wallets',
      },
      { key: 'read:Report', label: 'View & Export Reports' },
    ],
  },
  {
    id: 'admin',
    title: 'Organization, Store & Users',
    items: [
      { key: 'Store', label: 'View Store Details' },
      { key: 'manage:Store', label: 'Manage Store Settings' },
      { key: 'manage:Organization', label: 'Manage Organization' },
      { key: 'manage:User', label: 'Manage Users & Roles' },
    ],
  },
];

const ROLE_COLUMNS = [
  { label: 'Customer', aliases: ['customer'] },
  { label: 'OrgOwner', aliases: ['orgowner'] },
  { label: 'OrgAdmin', aliases: ['orgadmin'] },
  {
    label: 'Store Manager',
    aliases: ['storemanager'],
  },
  {
    label: 'Store Staff',
    aliases: ['storestaff'],
  },
];

const normalizeRole = (role: string) =>
  role.toLowerCase().replace(/[\s_-]/g, '');

const getActionLabel = (key: string) => {
  const action = key.split(':')[0];
  console.log(action)

  const labels: Record<string, string> = {
    read: 'Read',
    create: 'Create',
    update: 'Update',
    delete: 'Delete',
    override: 'Override',
    manage: 'Manage',
  };

  return labels[action] ?? action;
};

export default function RolesPermissionsScreen() {
  const vm = useAccess();

  // Resolve the five roles in the required display order.
  const columns = ROLE_COLUMNS.flatMap((column) => {
  const role = vm.roles.find((role) =>
    column.aliases.includes(normalizeRole(role.role)),
  );

  return role ? [{ ...column, role }] : [];
});

  // Collect all permissions available across the roles.
  const allPermissions = new Set(
    vm.roles.flatMap((role) => role.availablePermissions),
  );

  const sections = PERMISSION_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) =>
      allPermissions.has(item.key),
    ),
  }));

  const knownPermissions = new Set(
    PERMISSION_SECTIONS.flatMap((section) =>
      section.items.map((item) => item.key),
    ),
  );

  const additionalPermissions = [
    ...allPermissions,
  ]
    .filter((key) => !knownPermissions.has(key))
    // .map((key) => ({
    //   key,
    //   label: key.replace(':', ' · '),
    .map((key) => ({
    key,
    label: key.includes(':')
      ? key.split(':').slice(1).join(':')
      : key,
    }));

  const permissionSections = [
    ...sections,
    {
      id: 'additional',
      title: 'Additional Permissions',
      items: additionalPermissions,
    },
  ].filter((section) => section.items.length > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Permissions"
        subtitle="Manage permissions across all organization and store roles."
      />

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="typo-h3">Permission Matrix</h3>
            <p className="typo-caption">
              Select or deselect permissions for each role.
            </p>
          </div>

          <Badge tone="accent">
            {allPermissions.size} Permissions
          </Badge>
        </div>

        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border-default)]">
          <table className="w-full min-w-[850px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--border-default)] bg-[var(--bg-surface)] ">
                <th className="sticky left-0 z-10 min-w-[300px] bg-[var(--bg-surface)] card-gradient-one px-4 py-3 text-left font-semibold text-[var(--text-primary)]">
                  Permission
                </th>

                {columns.map((column) => (
                  <th
                    key={column.label}
                    className="min-w-[110px] px-3 py-3 text-center font-semibold card-gradient-one text-[var(--text-primary)]"
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>

            {permissionSections.map((section) => (
              <tbody key={section.id}>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-surface)] card-gradient">
                  <td
                    colSpan={columns.length + 1}
                    className="px-4 py-2.5 font-semibold text-[var(--color-primary)]"
                  >
                    {section.title}
                  </td>
                </tr>

                {section.items.map((item) => (
                  <tr
                    key={item.key}
                    className="border-b border-[var(--border-default)] last:border-b-0 hover:bg-[var(--bg-muted)]/50"
                  >
                    <td className="sticky left-0 z-10 bg-[var(--bg-surface)] card-gradient-one px-4 py-3 white">
                      <div className="flex flex-wrap items-center gap-2">
  <p className="font-medium text-[var(--text-primary)]">
    {item.label}
  </p>

  <Badge tone="info">
    {getActionLabel(item.key)}
  </Badge>
</div>

{/* <p className="typo-caption typo-mono mt-1">
  {item.key}
</p> */}

                    </td>

                    {columns.map(({ role, label }) => {
                      const available =
                        role.availablePermissions.includes(item.key);

                      const enabled =
                        role.permissions.includes(item.key);

                      const disabled =
                        !available ||
                        !vm.canManage ||
                        vm.busy ||
                        normalizeRole(role.role) === 'orgowner';

                      return (
                        <td
                          key={label}
                          className="px-3 py-3 text-center align-middle"
                        >
                          <input
                            type="checkbox"
                            checked={enabled}
                            disabled={disabled}
                            aria-label={`${item.label} - ${label}`}
                            onChange={() =>
                              vm.toggleRolePermission(
                                role.id,
                                item.key,
                              )
                            }
                            className="h-4 w-4 cursor-pointer accent-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-40"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>

        <p className="typo-caption">
          Changes are saved using the existing permission management
          functionality. Unavailable permissions and protected roles
          cannot be edited.
        </p>
      </Card>
    </div>
  );
}
