import { Link, useParams } from "react-router-dom";
import { Badge, Card, PageHeader, PageSkeleton } from "@/components";
import { accessApi } from "@/modules/access/api/accessApi";
import { useTenantAccess } from "@/modules/access/hooks/useTenantAccess";
import { useStorePath } from "@/modules/session/storePath";

const display = (value: string) => value.replace(/([a-z])([A-Z])/g, "$1 $2");

export default function StaffProfileScreen() {
  const { userId = "" } = useParams<{ userId: string }>();
  const path = useStorePath();
  const access = useTenantAccess();
  const canRead = access.allows("read", "RoleAssignment", "organization");
  const profile = accessApi.useMemberProfileQuery(
    { ...access.scope, userId },
    {
      skip: !canRead || !userId,
    },
  );
  if (access.loading || profile.isLoading) return <PageSkeleton />;

  const user = profile.currentData;
  return (
    <div className="space-y-4">
      <PageHeader
        title={
          user?.displayName ||
          user?.email ||
          user?.mobileNumber ||
          "Staff Profile"
        }
        subtitle={user?.email ?? undefined}
        actions={
          <Link className="underline" to={path("access/users")}>
            Back to Users
          </Link>
        }
      />
      {!user ? (
        <p role="alert">
          {canRead
            ? "Could not load the staff profile."
            : "Organization staff access is required."}
        </p>
      ) : (
        <>
          <Card className="space-y-3">
            <div className="flex items-center gap-3">
              <h2 className="typo-h3">Assigned Roles</h2>
              <Badge tone={user.enabled ? "success" : "neutral"}>
                {user.enabled ? "Active" : "Disabled"}
              </Badge>
            </div>
            {user.mobileNumber && (
              <p className="typo-caption">{user.mobileNumber}</p>
            )}
            <ul className="space-y-1 text-sm">
              {user.roles.map(({ name, storeId, storeName }) => (
                <li key={`${name}:${storeId ?? ""}`}>
                  {name} · {storeName ?? "Organization"}
                </li>
              ))}
            </ul>
          </Card>
          <Card className="space-y-4">
            <h2 className="typo-h3">Effective Permissions</h2>
            {!user.enabled && (
              <p className="typo-caption">
                This account’s organization access is disabled.
              </p>
            )}
            {user.effective.map(({ storeId, storeName, permissions }) => (
              <section className="space-y-2" key={storeId ?? "organization"}>
                <h3 className="typo-label">
                  {storeName ?? "Organization-wide"}
                </h3>
                {permissions.length ? (
                  <ul className="divide-y divide-[var(--border-default)] text-sm">
                    {[...permissions]
                      .sort(
                        (a, b) =>
                          a.resource.localeCompare(b.resource) ||
                          a.action.localeCompare(b.action),
                      )
                      .map(({ action, resource, fields }) => (
                        <li
                          className="flex flex-wrap items-center gap-2 py-2"
                          key={`${action}:${resource}`}
                        >
                          {display(resource)}
                          <Badge tone="info">{display(action)}</Badge>
                          {fields?.length ? (
                            <span className="typo-caption">
                              {fields.map(display).join(", ")}
                            </span>
                          ) : null}
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="typo-caption">
                    No permissions are enabled for this scope.
                  </p>
                )}
              </section>
            ))}
          </Card>
        </>
      )}
    </div>
  );
}
