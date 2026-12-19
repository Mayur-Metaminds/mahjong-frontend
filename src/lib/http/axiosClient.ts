import axios, { type AxiosError } from "axios";
import type { SessionTokens } from "@/modules/session/sessionSlice";

declare module "axios" {
  interface AxiosRequestConfig {
    retrySession?: { id: string; accessToken: string; retried?: boolean };
    tenantScope?: "none" | "organization" | "store";
  }
}

const configuredApi = new URL(
  import.meta.env.VITE_API_URL ?? "http://localhost:3000",
  globalThis.location?.origin,
);
const basePath = configuredApi.pathname.replace(/(\/api(\/v\d+)?)?\/?$/, "");
configuredApi.pathname = `${basePath}/api`;
const apiUrl = configuredApi.toString().replace(/\/$/, "");

export interface ApiError {
  statusCode: number;
  message: string;
  requestId?: string;
  errorCode?: string;
  details?: unknown;
}

export const axiosClient = axios.create({
  baseURL: apiUrl,
  timeout: 15_000,
  headers: {
    "Content-Type": "application/json",
  },
});

axiosClient.interceptors.request.use((config) => {
  if (
    config.url &&
    !/^https?:\/\//i.test(config.url) &&
    !/^\/?v\d+\//.test(config.url)
  ) {
    const normalized = config.url.startsWith("/") ? config.url : `/${config.url}`;
    config.url = `/v1${normalized}`;
  }
  return config;
});

type Session = {
  tokens: SessionTokens | null;
  sessionId: string | null;
  organizationId: string | null;
  storeId: string | null;
};

let session:
  | {
      read: () => Session;
      rotate: (tokens: SessionTokens) => void;
      end: () => void;
    }
  | undefined;
let refresh: { id: string; promise: Promise<SessionTokens> } | undefined;

export function bindHttpSession(access: NonNullable<typeof session>) {
  session = access;
}

function defaultTenantScope(path: string, audience: string | null) {
  if (
    path === "/organizations" ||
    path.startsWith("/organizations/") ||
    path.startsWith("/platform/") ||
    path.startsWith("/super-admin/") ||
    path === "/auth/me"
  )
    return "none";
  if (
    path === "/stores" ||
    path === "/me/bookings" ||
    path === "/me/memberships" ||
    path === "/me/profile" ||
    path === "/organization" ||
    path.startsWith("/organization/") ||
    (path === "/me/permissions" && audience === "customer")
  )
    return "organization";
  return "store";
}

axiosClient.interceptors.request.use(
  (config) => {
    const api = new URL(apiUrl, globalThis.location?.origin);
    const target = new URL(
      axiosClient.getUri(config),
      globalThis.location?.href,
    );
    const prefix = api.pathname.replace(/\/$/, "");
    if (
      target.origin !== api.origin ||
      !(target.pathname === prefix || target.pathname.startsWith(`${prefix}/`))
    )
      return config;

    const path = target.pathname.slice(prefix.length).replace(/\/$/, "");
    if (path.startsWith("/auth/") && path !== "/auth/me") return config;

    const current = session?.read();
    if (!current || config.retrySession) return config;
    const { tokens, organizationId, storeId, sessionId } = current;
    if (tokens && sessionId && !config.headers.has("Authorization"))
      config.retrySession = { id: sessionId, accessToken: tokens.accessToken };
    if (tokens)
      config.headers.set(
        "Authorization",
        `Bearer ${tokens.accessToken}`,
        false,
      );
    const tenantScope =
      config.tenantScope ??
      defaultTenantScope(path, target.searchParams.get("audience"));
    if (tenantScope !== "none" && organizationId)
      config.headers.set("X-Organization-Id", organizationId, false);
    if (tenantScope === "store" && organizationId && storeId)
      config.headers.set("X-Store-Id", storeId, false);
    return config;
  },
  undefined,
  { synchronous: true },
);

axiosClient.interceptors.response.use(undefined, async (error: unknown) => {
  if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error;
  const config = error.config;
  const attempt = config?.retrySession;
  const current = session?.read();
  if (
    !config ||
    !attempt ||
    attempt.retried ||
    config.signal?.aborted ||
    !current?.tokens ||
    current.sessionId !== attempt.id
  )
    throw error;

  const method = config.method?.toUpperCase() ?? "GET";
  const canReplay =
    ["GET", "HEAD"].includes(method) || config.headers.has("Idempotency-Key");
  let tokens = current.tokens;
  if (tokens.accessToken === attempt.accessToken) {
    const active = refresh?.id === attempt.id ? refresh : undefined;
    const flight = active ?? {
      id: attempt.id,
      promise: axiosClient
        .post<{ data: SessionTokens }>("/auth/refresh", {
          refreshToken: tokens.refreshToken,
        })
        .then(({ data }) => {
          if (session?.read().sessionId === attempt.id)
            session.rotate(data.data);
          return data.data;
        }),
    };
    refresh = flight;
    try {
      tokens = await flight.promise;
    } catch (failure) {
      const status = axios.isAxiosError(failure)
        ? failure.response?.status
        : undefined;
      if (status === 400 || status === 401 || status === 403) {
        if (session?.read().sessionId === attempt.id) session.end();
        throw error;
      }
      throw failure;
    } finally {
      if (refresh === flight) refresh = undefined;
    }
  }
  if (
    !canReplay ||
    config.signal?.aborted ||
    session?.read().sessionId !== attempt.id
  )
    throw error;
  config.retrySession = { ...attempt, retried: true };
  config.headers.set("Authorization", `Bearer ${tokens.accessToken}`, true);
  return axiosClient.request(config);
});

export function normalizeApiError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{
      message?: string | string[];
      requestId?: string;
      statusCode?: number;
      errorCode?: string;
      details?: unknown;
    }>;
    const statusCode = axiosErr.response?.status ?? 0;
    const rawMessage = axiosErr.response?.data?.message;
    const message = Array.isArray(rawMessage)
      ? rawMessage.join(", ")
      : rawMessage || axiosErr.message || "An unexpected error occurred";

    return {
      statusCode,
      message,
      requestId: axiosErr.response?.data?.requestId,
      errorCode: axiosErr.response?.data?.errorCode,
      details: axiosErr.response?.data?.details,
    };
  }

  return {
    statusCode: 0,
    message: error instanceof Error ? error.message : "Unexpected error",
  };
}
