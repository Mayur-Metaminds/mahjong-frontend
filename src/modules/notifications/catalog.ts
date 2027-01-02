import {
  SERVICE_CATEGORIES,
  type NotificationChannel,
  type NotificationRule,
  type NotificationTemplate,
  type RuleChannel,
  type ServiceCategory,
  type TemplateIdMap,
} from "./types";

export const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  booking: "Booking",
  cancel: "Cancellation",
  transaction: "Transaction",
  auth: "Auth",
  promotion: "Promotion",
};

export const CHANNEL_LABELS: Record<RuleChannel, string> = {
  whatsapp: "WhatsApp (WATI)",
  email: "Email",
  sms: "SMS",
};

export interface CatalogEvent {
  eventKey: string;
  label: string;
  category: ServiceCategory;
}

/** Known events from the Phase 1 plan; API rules with other keys are appended. */
export const EVENT_CATALOG: CatalogEvent[] = [
  { eventKey: "booking.confirmed", label: "Booking confirmation", category: "booking" },
  { eventKey: "booking.rescheduled", label: "Booking rescheduled", category: "booking" },
  { eventKey: "booking.reminder", label: "Booking reminder", category: "booking" },
  { eventKey: "booking.cancelled", label: "Booking cancelled", category: "cancel" },
  { eventKey: "booking.partially_cancelled", label: "Partial seat cancellation", category: "cancel" },
  { eventKey: "transaction.paid", label: "Payment confirmation", category: "transaction" },
  { eventKey: "transaction.receipt", label: "Receipt", category: "transaction" },
  { eventKey: "transaction.refunded", label: "Refund update", category: "transaction" },
  { eventKey: "auth.otp", label: "OTP / verification", category: "auth" },
  { eventKey: "auth.password_reset", label: "Password reset", category: "auth" },
  { eventKey: "auth.password_changed", label: "Password changed", category: "auth" },
  { eventKey: "auth.staff_invitation", label: "Staff invitation", category: "auth" },
  { eventKey: "promotion.campaign", label: "Offers & announcements", category: "promotion" },
];

export interface PayloadFieldOption {
  key: string;
  label: string;
}

export const EVENT_PAYLOAD_FIELDS: Record<
  ServiceCategory,
  PayloadFieldOption[]
> = {
  booking: [
    { key: "customerName", label: "Customer name" },
    { key: "customerPhone", label: "Customer phone" },
    { key: "bookingRef", label: "Booking ref (BO-...)" },
    { key: "storeName", label: "Store / branch name" },
    { key: "areaName", label: "Area name (e.g. Grand Salon)" },
    { key: "tableName", label: "Table name" },
    { key: "bookingDate", label: "Booking date (e.g. 31 Dec 2026)" },
    { key: "bookingTime", label: "Booking time (e.g. 5:00 PM – 7:30 PM)" },
    { key: "slotTime", label: "Date & time slot" },
    { key: "seatCount", label: "Seat count" },
    { key: "totalAmount", label: "Total amount" },
    { key: "paymentStatus", label: "Payment status" },
  ],
  cancel: [
    { key: "customerName", label: "Customer name" },
    { key: "bookingRef", label: "Booking ref (BO-...)" },
    { key: "storeName", label: "Store / branch name" },
    { key: "tableName", label: "Table name" },
    { key: "bookingDate", label: "Booking date (e.g. 31 Dec 2026)" },
    { key: "bookingTime", label: "Booking time (e.g. 5:00 PM – 7:30 PM)" },
    { key: "slotTime", label: "Date & time slot" },
    { key: "refundAmount", label: "Refund amount" },
    { key: "reason", label: "Cancellation reason" },
  ],
  transaction: [
    { key: "customerName", label: "Customer name" },
    { key: "reference", label: "Reference (BO-/FO-/BL-)" },
    { key: "amount", label: "Amount" },
    { key: "paymentMethod", label: "Payment method" },
    { key: "paymentStatus", label: "Payment status" },
    { key: "paymentLink", label: "Razorpay payment link" },
    { key: "expiryMinutes", label: "Link expiry (minutes)" },
  ],
  auth: [
    { key: "customerName", label: "User / customer name" },
    { key: "resetUrl", label: "Password reset link" },
    { key: "inviteUrl", label: "Staff invitation link" },
    { key: "otp", label: "OTP verification code" },
    { key: "expiryMinutes", label: "Expiry (minutes)" },
    { key: "storeName", label: "Store / org name" },
  ],
  promotion: [
    { key: "customerName", label: "Customer name" },
    { key: "storeName", label: "Store / branch name" },
    { key: "offerTitle", label: "Offer title" },
    { key: "promoCode", label: "Promo code" },
    { key: "promoLink", label: "Promo / booking link" },
    { key: "expiryDate", label: "Offer expiry date" },
  ],
};

export function payloadFieldsFor(
  category: ServiceCategory,
): PayloadFieldOption[] {
  return EVENT_PAYLOAD_FIELDS[category] ?? [];
}

export function isServiceCategory(value: unknown): value is ServiceCategory {
  return (
    typeof value === "string" &&
    (SERVICE_CATEGORIES as readonly string[]).includes(value)
  );
}

export function categoryForEvent(eventKey: string): ServiceCategory {
  const known = EVENT_CATALOG.find((event) => event.eventKey === eventKey);
  if (known) return known.category;
  const prefix = eventKey.split(".")[0] ?? "";
  if (isServiceCategory(prefix)) return prefix;
  if (prefix === "cancellation" || prefix === "cancelled") return "cancel";
  if (prefix === "payment" || prefix === "refund" || prefix === "bill")
    return "transaction";
  if (prefix === "food_order") return "transaction";
  if (prefix === "promo") return "promotion";
  return "booking";
}

export function labelForEvent(eventKey: string): string {
  return (
    EVENT_CATALOG.find((event) => event.eventKey === eventKey)?.label ?? eventKey
  );
}

export function defaultProvider(channel: NotificationChannel) {
  return channel === "whatsapp" ? ("wati" as const) : ("smtp" as const);
}

/** Resolves the template selected for a rule + channel (templateIds wins over templateId). */
export function selectedTemplateId(
  rule: NotificationRule,
  channel: NotificationChannel,
): string | null {
  const mapped = rule.templateIds?.[channel];
  if (mapped) return mapped;
  if (rule.templateId && rule.channels.length <= 1) return rule.templateId;
  return rule.templateId ?? null;
}

export function withTemplateSelection(
  rule: NotificationRule,
  channel: NotificationChannel,
  templateId: string | null,
): NotificationRule {
  const templateIds: TemplateIdMap = { ...(rule.templateIds ?? {}) };
  if (templateId) templateIds[channel] = templateId;
  else delete templateIds[channel];
  const remaining = Object.values(templateIds).filter(Boolean);
  return {
    ...rule,
    templateIds,
    templateId: remaining.length === 1 ? (remaining[0] ?? null) : null,
  };
}

export function templatesFor(
  templates: NotificationTemplate[],
  category: ServiceCategory,
  eventKey: string,
  channel: NotificationChannel,
) {
  return templates.filter(
    (template) =>
      template.channel === channel &&
      (template.eventKey === eventKey ||
        (!template.eventKey && template.serviceCategory === category) ||
        template.serviceCategory === category),
  ).sort((a, b) => {
    const aExact = a.eventKey === eventKey ? 0 : 1;
    const bExact = b.eventKey === eventKey ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
    return a.displayName.localeCompare(b.displayName);
  });
}

export function extractPlaceholders(body: string | null | undefined): string[] {
  if (!body) return [];
  const found = new Set<string>();
  for (const match of body.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)) {
    if (match[1]) found.add(match[1]);
  }
  return [...found];
}

export function renderPreview(
  body: string | null | undefined,
  values: Record<string, string>,
): string {
  if (!body) return "";
  return body.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (whole, key: string) =>
    values[key] !== undefined && values[key] !== "" ? values[key] : whole,
  );
}

/** Reads the WATI parameter mapping from template metadata (object or legacy array). */
export function readParameterMapping(
  metadata: Record<string, unknown> | null | undefined,
): { name: string; key: string }[] {
  if (!metadata) return [];
  const raw = metadata.parameters ?? metadata.parameterMapping;
  if (Array.isArray(raw)) {
    return raw.map((entry, index) => {
      if (entry && typeof entry === "object") {
        const record = entry as Record<string, unknown>;
        return {
          name: String(record.name ?? index + 1),
          key: String(record.key ?? record.value ?? ""),
        };
      }
      return { name: String(index + 1), key: String(entry ?? "") };
    });
  }
  if (raw && typeof raw === "object") {
    return Object.entries(raw as Record<string, unknown>).map(([name, key]) => ({
      name,
      key: String(key ?? ""),
    }));
  }
  return [];
}

export function errorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return fallback;
}
