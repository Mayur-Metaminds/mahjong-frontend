import type { StoreScope } from "@/modules/session/tenantApi";

export type NotificationScope = StoreScope;

export const SERVICE_CATEGORIES = [
  "booking",
  "cancel",
  "transaction",
  "auth",
  "promotion",
] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export const NOTIFICATION_CHANNELS = ["whatsapp", "email"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];
export type RuleChannel = NotificationChannel | "sms";

export type TemplateProvider = "wati" | "smtp";

export type JsonObject = Record<string, unknown>;

/** Per-channel template selection, e.g. { whatsapp: "<uuid>", email: "<uuid>" }. */
export type TemplateIdMap = Partial<Record<RuleChannel, string | null>>;

export interface NotificationRule {
  eventKey: string;
  enabled: boolean;
  channels: RuleChannel[];
  templateId?: string | null;
  templateIds?: TemplateIdMap | null;
  metadata?: JsonObject | null;
}

export interface NotificationSettingsValues {
  notificationsEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  whatsappEnabled: boolean;
}

export interface NotificationSettings extends NotificationSettingsValues {
  source: "org_default" | "store_override" | string;
  rules: NotificationRule[];
}

export interface UpdateNotificationSettingsInput
  extends Partial<NotificationSettingsValues> {
  inheritOrgDefault?: boolean;
  rules?: NotificationRule[];
}

export interface NotificationTemplate {
  id: string;
  organizationId: string | null;
  serviceCategory: ServiceCategory;
  eventKey: string;
  channel: NotificationChannel;
  provider: TemplateProvider;
  templateName: string;
  displayName: string;
  language: string;
  bodyPreview: string | null;
  metadata: JsonObject;
  isDefault: boolean;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateTemplateInput {
  serviceCategory: ServiceCategory;
  eventKey: string;
  channel: NotificationChannel;
  provider: TemplateProvider;
  templateName: string;
  displayName: string;
  language: string;
  bodyPreview?: string | null;
  metadata?: JsonObject;
  isDefault?: boolean;
  isActive?: boolean;
}

export type UpdateTemplateInput = Partial<CreateTemplateInput>;

export type NotificationLogStatus = "sent" | "failed" | "skipped_disabled" | string;

export interface NotificationLog {
  id: string;
  serviceCategory: ServiceCategory | string | null;
  eventKey: string | null;
  channel: string;
  provider: string | null;
  templateName: string | null;
  recipient: string | null;
  status: NotificationLogStatus;
  providerMessageId: string | null;
  errorMessage: string | null;
  metadata: JsonObject | null;
  createdAt: string;
}

export interface SendTestInput {
  channel: NotificationChannel;
  recipient: string;
  templateId?: string;
  serviceCategory?: ServiceCategory;
  eventKey?: string;
  payload?: JsonObject;
}

export interface SendTestResult {
  status?: string;
  providerMessageId?: string | null;
  errorMessage?: string | null;
  [key: string]: unknown;
}
