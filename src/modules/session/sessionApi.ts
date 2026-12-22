import { axiosClient } from "@/lib/http/axiosClient";
import type { AccountRole, AuthorizedStore, PortalRole, SessionTokens } from "./sessionSlice";

export interface TenantOption {
  id: string;
  name: string;
}

type Envelope<T> = { success: true; data: T };
type TenantPage<T> = { items: T[]; meta: { totalPages: number } };

export async function signIn(email: string, password: string) {
  const response = await axiosClient.post<Envelope<SessionTokens>>(
    "/auth/login",
    { email, password },
  );
  return response.data.data;
}

export async function signOut(refreshToken: string) {
  await axiosClient.post("/auth/logout", { refreshToken });
}

async function listTenants<T extends TenantOption>(
  path: "/organizations" | "/stores",
  signal: AbortSignal,
  organizationId?: string,
) {
  const options: T[] = [];
  let page = 1;
  while (!signal.aborted) {
    const response = await axiosClient.get<Envelope<TenantPage<T>>>(path, {
      signal,
      tenantScope: organizationId ? 'organization' : 'none',
      headers: organizationId
        ? { "X-Organization-Id": organizationId }
        : undefined,
      params: { page, limit: 100 },
    });
    const { items, meta } = response.data.data;
    options.push(...items);
    if (page >= meta.totalPages) break;
    page += 1;
  }
  return options;
}

export function listOrganizations(signal: AbortSignal) {
  return listTenants("/organizations", signal);
}

export function listStores(organizationId: string, signal: AbortSignal) {
  return listTenants<AuthorizedStore>("/stores", signal, organizationId);
}

let sessionCounter = 0;
export const nextSessionId = () => String(++sessionCounter);

export async function authenticate(
  mode: "email" | "mobile",
  identifier: string,
  password: string,
) {
  const tokens =
    mode === "email"
      ? await signIn(identifier, password)
      : (
          await axiosClient.post<Envelope<SessionTokens>>(
            "/auth/login/mobile",
            { mobileNumber: identifier, password },
          )
        ).data.data;
  try {
    return {
      ...tokens,
      sessionId: nextSessionId(),
      ...(await getSessionIdentity(tokens.accessToken)),
    };
  } catch (error) {
    void signOut(tokens.refreshToken).catch(() => undefined);
    throw error;
  }
}

export async function getSessionIdentity(
  accessToken?: string,
  signal?: AbortSignal,
) {
  const options = {
    tenantScope: "none" as const,
    signal,
    headers: accessToken
      ? { Authorization: `Bearer ${accessToken}` }
      : undefined,
  };
  const [profile, access] = await Promise.all([
    axiosClient.get<Envelope<{ email: string | null; stores: AuthorizedStore[]; roles: AccountRole[] }>>("/auth/me", options),
    axiosClient.get<
      Envelope<{ permissions: { action: string; resource: string }[] }>
    >("/me/permissions", options),
  ]);
  const platformPermissions = access.data.data.permissions.map(
    ({ action, resource }) => `${action}:${resource}`,
  );
  const portalRole: PortalRole = platformPermissions.includes(
    "read:PlatformOperations",
  )
    ? "super_admin"
    : "tenant";
  return {
    userEmail: profile.data.data.email,
    authorizedStores: profile.data.data.stores ?? [],
    roles: profile.data.data.roles ?? [],
    platformPermissions,
    portalRole,
  };
}

export async function registerAccount(email: string, password: string) {
  await axiosClient.post("/auth/register", { email, password });
}

export async function changeAccountPassword(
  currentPassword: string,
  newPassword: string,
) {
  await axiosClient.post(
    "/auth/change-password",
    { currentPassword, newPassword },
    { tenantScope: "none" },
  );
}

export async function submitAccountAccess(
  mode: "forgot" | "reset" | "invitation" | "recovery" | "staffInvitation",
  values: {
    email: string;
    token: string | null;
    password: string;
  },
) {
  const { email, token, password } = values;
  if (mode === "forgot")
    return axiosClient.post("/auth/forgot-password", { email });
  if (mode === "staffInvitation")
    return axiosClient.post("/auth/staff-invitations/accept", {
      token,
      password,
    });
  if (mode === "invitation")
    return axiosClient.post("/auth/owner-invitations/accept", {
      token,
      password,
    });
  return axiosClient.post(
    mode === "reset"
      ? "/auth/reset-password"
      : "/auth/owner-recoveries/complete",
    { token, newPassword: password },
  );
}
