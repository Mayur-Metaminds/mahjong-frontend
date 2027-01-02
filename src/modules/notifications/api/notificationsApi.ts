import { baseApi, type Page } from "@/lib/http/baseApi";
import { storeHeaders } from "@/modules/session/tenantApi";
import { isServiceCategory } from "../catalog";
import type {
  CreateTemplateInput,
  JsonObject,
  NotificationChannel,
  NotificationLog,
  NotificationRule,
  NotificationScope,
  NotificationSettings,
  NotificationTemplate,
  RuleChannel,
  SendTestInput,
  SendTestResult,
  ServiceCategory,
  TemplateIdMap,
  UpdateNotificationSettingsInput,
  UpdateTemplateInput,
} from "../types";

const settingsPath = "/store/notifications/settings";
const templatesPath = "/store/notifications/templates";
const logsPath = "/store/notifications/logs";
const testPath = "/store/notifications/test";

const settingsTag = (scope: NotificationScope) => ({
  type: "NotificationSettings" as const,
  id: scope.storeId,
});
const templatesTag = (scope: NotificationScope) => ({
  type: "NotificationTemplates" as const,
  id: scope.storeId,
});
const logsTag = (scope: NotificationScope) => ({
  type: "NotificationLogs" as const,
  id: scope.storeId,
});

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const bool = (value: unknown, fallback: boolean) =>
  typeof value === "boolean" ? value : fallback;

function listOf<T>(value: unknown, keys: string[]): T[] {
  if (Array.isArray(value)) return value as T[];
  if (isObject(value)) {
    for (const key of keys) {
      const nested = value[key];
      if (Array.isArray(nested)) return nested as T[];
    }
    // Grouped by category: { booking: [...], cancel: [...] }
    const grouped = Object.entries(value).filter(
      ([key, nested]) => isServiceCategory(key) && Array.isArray(nested),
    );
    if (grouped.length) {
      return grouped.flatMap(([category, nested]) =>
        (nested as Record<string, unknown>[]).map((item) => ({
          serviceCategory: category,
          ...item,
        })),
      ) as T[];
    }
  }
  return [];
}

function normalizeRule(raw: unknown): NotificationRule | null {
  if (!isObject(raw) || typeof raw.eventKey !== "string") return null;
  const channels = Array.isArray(raw.channels)
    ? (raw.channels.filter(
        (channel): channel is RuleChannel =>
          channel === "whatsapp" || channel === "email" || channel === "sms",
      ) as RuleChannel[])
    : [];
  const enabled =
    typeof raw.enabled === "boolean"
      ? raw.enabled
      : typeof raw.isEnabled === "boolean"
        ? raw.isEnabled
        : true;
  let templateIds: TemplateIdMap | null = null;
  if (isObject(raw.templateIds)) templateIds = raw.templateIds as TemplateIdMap;
  return {
    eventKey: raw.eventKey,
    enabled,
    channels,
    templateId: typeof raw.templateId === "string" ? raw.templateId : null,
    templateIds,
    metadata: isObject(raw.metadata) ? (raw.metadata as JsonObject) : {},
  };
}

export function normalizeSettings(raw: unknown): NotificationSettings {
  const source = isObject(raw) ? raw : {};
  // Some responses may nest the effective values under "settings".
  const nested = isObject(source.settings) ? source.settings : {};
  const pick = (key: string) => source[key] ?? nested[key];
  return {
    source: typeof source.source === "string" ? source.source : "org_default",
    // Notifications are enabled by default unless the API says otherwise.
    notificationsEnabled: bool(pick("notificationsEnabled"), true),
    emailEnabled: bool(pick("emailEnabled"), true),
    smsEnabled: bool(pick("smsEnabled"), false),
    whatsappEnabled: bool(pick("whatsappEnabled"), true),
    rules: listOf<unknown>(source.rules ?? nested.rules, ["items", "rules"])
      .map(normalizeRule)
      .filter((rule): rule is NotificationRule => rule !== null),
  };
}

function normalizeTemplate(raw: unknown): NotificationTemplate | null {
  if (!isObject(raw) || raw.id === undefined || raw.id === null) return null;
  const channel: NotificationChannel =
    raw.channel === "email" ? "email" : "whatsapp";
  const eventKey = typeof raw.eventKey === "string" ? raw.eventKey : "";
  const category = isServiceCategory(raw.serviceCategory)
    ? raw.serviceCategory
    : "booking";
  return {
    id: String(raw.id),
    organizationId:
      typeof raw.organizationId === "string" ? raw.organizationId : null,
    serviceCategory: category,
    eventKey,
    channel,
    provider:
      raw.provider === "smtp" || raw.provider === "wati"
        ? raw.provider
        : channel === "email"
          ? "smtp"
          : "wati",
    templateName: typeof raw.templateName === "string" ? raw.templateName : "",
    displayName:
      typeof raw.displayName === "string" && raw.displayName
        ? raw.displayName
        : typeof raw.templateName === "string"
          ? raw.templateName
          : "",
    language: typeof raw.language === "string" ? raw.language : "en",
    bodyPreview: typeof raw.bodyPreview === "string" ? raw.bodyPreview : null,
    metadata: isObject(raw.metadata) ? (raw.metadata as JsonObject) : {},
    isDefault: raw.isDefault === true,
    isActive: raw.isActive !== false,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : undefined,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
  };
}

function normalizeLog(raw: unknown, index: number): NotificationLog | null {
  if (!isObject(raw)) return null;
  const text = (key: string) =>
    typeof raw[key] === "string" ? (raw[key] as string) : null;
  return {
    id: raw.id !== undefined && raw.id !== null ? String(raw.id) : `log-${index}`,
    serviceCategory: text("serviceCategory"),
    eventKey: text("eventKey"),
    channel: text("channel") ?? "",
    provider: text("provider"),
    templateName: text("templateName"),
    recipient: text("recipient"),
    status: text("status") ?? "unknown",
    providerMessageId:
      raw.providerMessageId !== undefined && raw.providerMessageId !== null
        ? String(raw.providerMessageId)
        : null,
    errorMessage: text("errorMessage"),
    metadata: isObject(raw.metadata) ? (raw.metadata as JsonObject) : null,
    createdAt: text("createdAt") ?? "",
  };
}

export interface LogsQuery extends NotificationScope {
  status?: string;
  channel?: string;
  limit?: number;
}

export const notificationsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    notificationSettings: build.query<NotificationSettings, NotificationScope>({
      query: (scope) => ({
        url: settingsPath,
        headers: storeHeaders(scope),
        tenantScope: "store",
      }),
      transformResponse: normalizeSettings,
      providesTags: (_, __, scope) => [settingsTag(scope)],
    }),
    updateNotificationSettings: build.mutation<
      NotificationSettings | null,
      { scope: NotificationScope; data: UpdateNotificationSettingsInput }
    >({
      query: ({ scope, data }) => ({
        url: settingsPath,
        headers: storeHeaders(scope),
        tenantScope: "store",
        method: "PATCH",
        data,
      }),
      transformResponse: (raw: unknown) =>
        raw ? normalizeSettings(raw) : null,
      invalidatesTags: (_, error, { scope }) =>
        error ? [] : [settingsTag(scope)],
    }),
    notificationTemplates: build.query<
      NotificationTemplate[],
      NotificationScope & { serviceCategory?: ServiceCategory }
    >({
      query: ({ serviceCategory, ...scope }) => ({
        url: templatesPath,
        headers: storeHeaders(scope),
        tenantScope: "store",
        params: serviceCategory ? { serviceCategory } : undefined,
      }),
      transformResponse: (raw: unknown) =>
        listOf<unknown>(raw, ["items", "templates", "data"])
          .map(normalizeTemplate)
          .filter((item): item is NotificationTemplate => item !== null),
      providesTags: (_, __, scope) => [templatesTag(scope)],
    }),
    createNotificationTemplate: build.mutation<
      NotificationTemplate | null,
      { scope: NotificationScope; data: CreateTemplateInput }
    >({
      query: ({ scope, data }) => ({
        url: templatesPath,
        headers: storeHeaders(scope),
        tenantScope: "store",
        method: "POST",
        data,
      }),
      transformResponse: normalizeTemplate,
      invalidatesTags: (_, error, { scope }) =>
        error ? [] : [templatesTag(scope), settingsTag(scope)],
    }),
    updateNotificationTemplate: build.mutation<
      NotificationTemplate | null,
      { scope: NotificationScope; id: string; data: UpdateTemplateInput }
    >({
      query: ({ scope, id, data }) => ({
        url: `${templatesPath}/${encodeURIComponent(id)}`,
        headers: storeHeaders(scope),
        tenantScope: "store",
        method: "PATCH",
        data,
      }),
      transformResponse: normalizeTemplate,
      invalidatesTags: (_, error, { scope }) =>
        error ? [] : [templatesTag(scope), settingsTag(scope)],
    }),
    deleteNotificationTemplate: build.mutation<
      { deleted: boolean; id: string },
      { scope: NotificationScope; id: string }
    >({
      query: ({ scope, id }) => ({
        url: `${templatesPath}/${encodeURIComponent(id)}`,
        headers: storeHeaders(scope),
        tenantScope: "store",
        method: "DELETE",
      }),
      invalidatesTags: (_, error, { scope }) =>
        error ? [] : [templatesTag(scope), settingsTag(scope)],
    }),
    sendTestNotification: build.mutation<
      SendTestResult | null,
      { scope: NotificationScope; data: SendTestInput }
    >({
      query: ({ scope, data }) => ({
        url: testPath,
        headers: storeHeaders(scope),
        tenantScope: "store",
        method: "POST",
        data,
      }),
      invalidatesTags: (_, error, { scope }) => (error ? [] : [logsTag(scope)]),
    }),
    notificationLogs: build.query<NotificationLog[], LogsQuery>({
      query: ({ status, channel, limit, ...scope }) => ({
        url: logsPath,
        headers: storeHeaders(scope),
        tenantScope: "store",
        params: {
          ...(status ? { status } : {}),
          ...(channel ? { channel } : {}),
          ...(limit ? { limit } : {}),
        },
      }),
      transformResponse: (raw: unknown) => {
        const page = raw as Page<unknown> | undefined;
        const list = Array.isArray(page?.items)
          ? page.items
          : listOf<unknown>(raw, ["items", "logs", "data"]);
        return list
          .map(normalizeLog)
          .filter((item): item is NotificationLog => item !== null);
      },
      providesTags: (_, __, scope) => [logsTag(scope)],
    }),
  }),
});
