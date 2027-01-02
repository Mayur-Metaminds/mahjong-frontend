import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Mail, MessageSquare, Search, X } from "lucide-react";
import { Badge, Button, Card, Checkbox, Dropdown, Input, Tabs } from "@/components";
import { notificationsApi } from "../api/notificationsApi";
import {
  CATEGORY_LABELS,
  CHANNEL_LABELS,
  EVENT_CATALOG,
  categoryForEvent,
  labelForEvent,
  selectedTemplateId,
  templatesFor,
  withTemplateSelection,
} from "../catalog";

import {
  NOTIFICATION_CHANNELS,
  SERVICE_CATEGORIES,
  type NotificationChannel,
  type NotificationRule,
  type NotificationScope,
  type NotificationSettings,
  type NotificationSettingsValues,
  type NotificationTemplate,
  type ServiceCategory,
} from "../types";
import { errorMessage } from "../catalog";
import { ToggleSwitch } from "./ToggleSwitch";

const settingRows: {
  key: keyof NotificationSettingsValues;
  label: string;
}[] = [
  { key: "notificationsEnabled", label: "All Notifications" },
  { key: "emailEnabled", label: "Email (SMTP)" },
  { key: "whatsappEnabled", label: "WhatsApp (WATI)" },
];

interface RuleDraft extends NotificationRule {
  metadataValid: boolean;
}

function buildDrafts(settings: NotificationSettings): RuleDraft[] {
  const byKey = new Map(settings.rules.map((rule) => [rule.eventKey, rule]));
  const drafts: RuleDraft[] = [];
  for (const event of EVENT_CATALOG) {
    const existing = byKey.get(event.eventKey);
    const defaultChannels: NotificationChannel[] =
      event.category === "auth" && settings.emailEnabled
        ? ["email"]
        : settings.whatsappEnabled
          ? ["whatsapp"]
          : settings.emailEnabled
            ? ["email"]
            : [];
    drafts.push({
      eventKey: event.eventKey,
      enabled: existing?.enabled ?? true,
      channels: existing ? existing.channels : defaultChannels,
      templateId: existing?.templateId ?? null,
      templateIds: existing?.templateIds ?? null,
      metadata: existing?.metadata ?? {},
      metadataValid: true,
    });
    byKey.delete(event.eventKey);
  }
  for (const rule of byKey.values()) {
    drafts.push({ ...rule, metadata: rule.metadata ?? {}, metadataValid: true });
  }
  return drafts;
}

export function NotificationSettingsPanel({
  scope,
  settings,
  templates,
  canUpdate,
}: {
  scope: NotificationScope;
  settings: NotificationSettings;
  templates: NotificationTemplate[];
  canUpdate: boolean;
}) {
  const initialValues = useMemo<NotificationSettingsValues>(
    () => ({
      notificationsEnabled: settings.notificationsEnabled,
      emailEnabled: settings.emailEnabled,
      smsEnabled: settings.smsEnabled,
      whatsappEnabled: settings.whatsappEnabled,
    }),
    [settings],
  );

  const [values, setValues] = useState(initialValues);
  const [rules, setRules] = useState<RuleDraft[]>(() => buildDrafts(settings));
  const [category, setCategory] = useState<ServiceCategory | "all">("all");
  const [eventSearch, setEventSearch] = useState("");
  const [save, saving] = notificationsApi.useUpdateNotificationSettingsMutation();
  const locked = !canUpdate || saving.isLoading;

  const dirty =
    JSON.stringify(values) !== JSON.stringify(initialValues) ||
    JSON.stringify(rules.map(stripDraft)) !==
      JSON.stringify(buildDrafts(settings).map(stripDraft));

  function stripDraft({ metadataValid: _valid, ...rule }: RuleDraft) {
    void _valid;
    return rule;
  }

  function changeRule(eventKey: string, patch: Partial<RuleDraft>) {
    setRules((current) =>
      current.map((rule) =>
        rule.eventKey === eventKey ? { ...rule, ...patch } : rule,
      ),
    );
  }

  function toggleChannel(rule: RuleDraft, channel: NotificationChannel) {
    const selected = rule.channels.includes(channel)
      ? rule.channels.filter((entry) => entry !== channel)
      : [...rule.channels, channel];
    changeRule(rule.eventKey, { channels: selected });
  }

  async function submit() {
    if (rules.some((rule) => !rule.metadataValid)) {
      toast.error("Fix the invalid metadata JSON before saving.");
      return;
    }
    try {
      await save({
        scope,
        data: {
          ...values,
          rules: rules.map((rule) => {
            const { metadataValid: _valid, ...rest } = rule;
            void _valid;
            return {
              ...rest,
              templateIds: rest.templateIds ?? undefined,
              metadata: rest.metadata ?? {},
            };
          }),
        },
      }).unwrap();
      toast.success("Notification settings saved");
    } catch (error) {
      toast.error(errorMessage(error, "Could not save notification settings"));
    }
  }

  const visibleCategories = SERVICE_CATEGORIES.filter(
    (entry) => category === "all" || entry === category,
  );

  return (
    <div className="space-y-5">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="typo-h3">Channels</h2>
          <Badge tone={settings.source === "store_override" ? "accent" : "neutral"}>
            {settings.source === "store_override"
              ? "Store overrides"
              : settings.source === "org_default"
                ? "Org defaults"
                : settings.source}
          </Badge>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {settingRows.map(({ key, label }) => (
            <ToggleSwitch
              key={key}
              label={label}
              checked={values[key]}
              disabled={
                locked ||
                (key !== "notificationsEnabled" && !values.notificationsEnabled)
              }
              onChange={(checked) =>
                setValues((current) => ({ ...current, [key]: checked }))
              }
            />
          ))}
        </div>
        {!values.notificationsEnabled && (
          <p className="typo-caption text-[var(--color-warning)]">
            Notifications are paused for this store.
          </p>
        )}
      </Card>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            value={category}
            onChange={(value) => setCategory(value as ServiceCategory | "all")}
            options={[
              { id: "all", label: "All", badge: rules.length },
              ...SERVICE_CATEGORIES.map((entry) => ({
                id: entry,
                label: CATEGORY_LABELS[entry],
                badge: rules.filter((r) => categoryForEvent(r.eventKey) === entry)
                  .length,
              })),
            ]}
          />
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <Input
              value={eventSearch}
              onChange={(event) => setEventSearch(event.target.value)}
              placeholder="Search events..."
              className="pl-8 pr-7"
            />
            {eventSearch && (
              <button
                type="button"
                onClick={() => setEventSearch("")}
                aria-label="Clear event filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="divide-y divide-[var(--border-default)] rounded-[var(--radius-md)] border border-[var(--border-default)]">
          {visibleCategories.flatMap((entry) => {
            const query = eventSearch.trim().toLowerCase();
            const rows = rules.filter(
              (rule) =>
                categoryForEvent(rule.eventKey) === entry &&
                (!query ||
                  rule.eventKey.toLowerCase().includes(query) ||
                  labelForEvent(rule.eventKey).toLowerCase().includes(query)),
            );
            return rows.map((rule) => (
              <RuleEditor
                key={rule.eventKey}
                rule={rule}
                category={entry}
                templates={templates}
                disabled={locked || !values.notificationsEnabled}
                emailEnabled={values.emailEnabled}
                whatsappEnabled={values.whatsappEnabled}
                onChange={(patch) => changeRule(rule.eventKey, patch)}
                onToggleChannel={(channel) => toggleChannel(rule, channel)}
              />
            ));
          })}
        </div>
      </Card>

      {canUpdate && dirty && (
        <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-2.5 shadow-md">
          <span className="text-sm font-medium text-[var(--text-primary)]">
            Unsaved changes
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={saving.isLoading}
              onClick={() => {
                setValues(initialValues);
                setRules(buildDrafts(settings));
              }}
            >
              Reset
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saving.isLoading}
              onClick={() => void submit()}
            >
              {saving.isLoading ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function RuleEditor({
  rule,
  category,
  templates,
  disabled,
  emailEnabled,
  whatsappEnabled,
  onChange,
  onToggleChannel,
}: {
  rule: RuleDraft;
  category: ServiceCategory;
  templates: NotificationTemplate[];
  disabled: boolean;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  onChange: (patch: Partial<RuleDraft>) => void;
  onToggleChannel: (channel: NotificationChannel) => void;
}) {
  const isChannelEnabled = (ch: NotificationChannel) =>
    ch === "email" ? emailEnabled : whatsappEnabled;
  const activeChannels = NOTIFICATION_CHANNELS.filter(
    (channel) => rule.channels.includes(channel) && isChannelEnabled(channel),
  );

  return (
    <div
      className={`space-y-2.5 px-3.5 py-3 transition-colors ${
        rule.enabled ? "bg-[var(--bg-surface)]" : "opacity-60"
      }`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <Checkbox
          checked={rule.enabled}
          disabled={disabled}
          onChange={(enabled) => onChange({ enabled })}
          label={<span className="font-medium">{labelForEvent(rule.eventKey)}</span>}
        />
        <Badge tone="neutral">{CATEGORY_LABELS[category]}</Badge>
        <div className="ml-auto flex flex-wrap items-center gap-1.5 text-xs">
          {NOTIFICATION_CHANNELS.map((channel) => {
            const allowed = isChannelEnabled(channel);
            const active = rule.channels.includes(channel) && allowed;
            return (
              <button
                key={channel}
                type="button"
                disabled={disabled || !rule.enabled || !allowed}
                onClick={() => onToggleChannel(channel)}
                aria-pressed={active}
                title={!allowed ? `${CHANNEL_LABELS[channel]} is turned off above` : undefined}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  active
                    ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]"
                    : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {channel === "email" ? (
                  <Mail className="h-3 w-3" />
                ) : (
                  <MessageSquare className="h-3 w-3" />
                )}
                {CHANNEL_LABELS[channel]}
              </button>
            );
          })}
        </div>
      </div>

      {rule.enabled && activeChannels.length > 0 && (
        <div className="grid gap-3 pl-6 md:grid-cols-2">
          {activeChannels.map((channel) => {
            const options = templatesFor(
              templates,
              category,
              rule.eventKey,
              channel,
            );
            const selected = selectedTemplateId(rule, channel) ?? "";
            const template = templates.find((item) => item.id === selected);
            const dropdownOptions = [
              {
                value: "",
                label: `${CHANNEL_LABELS[channel]}: Automatic (active default)`,
              },
              ...(selected && !template
                ? [{ value: selected, label: "Unavailable template" }]
                : []),
              ...options.map((option) => ({
                value: option.id,
                disabled: !option.isActive,
                label: `${CHANNEL_LABELS[channel]}: ${
                  option.displayName || option.templateName
                }${option.isDefault ? " (default)" : ""}${
                  !option.isActive ? " (inactive)" : ""
                }`,
              })),
            ];
            return (
              <div key={channel} className="space-y-1">
                <Dropdown
                  size="sm"
                  fullWidth
                  ariaLabel={`${CHANNEL_LABELS[channel]} template for ${rule.eventKey}`}
                  options={dropdownOptions}
                  value={selected}
                  disabled={disabled}
                  onChange={(value) =>
                    onChange(
                      withTemplateSelection(rule, channel, value || null),
                    )
                  }
                />
                {template?.bodyPreview && (
                  <p className="line-clamp-2 text-xs text-[var(--text-muted)]">
                    {template.bodyPreview}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
