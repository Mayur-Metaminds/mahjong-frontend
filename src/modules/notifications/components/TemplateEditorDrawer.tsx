import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { Badge, Button, Card, Checkbox, Drawer, Dropdown, FormField, Input } from "@/components";
import { notificationsApi } from "../api/notificationsApi";
import {
  CATEGORY_LABELS,
  EVENT_CATALOG,
  defaultProvider,
  errorMessage,
  extractPlaceholders,
  payloadFieldsFor,
  readParameterMapping,
} from "../catalog";
import {
  SERVICE_CATEGORIES,
  type JsonObject,
  type NotificationChannel,
  type NotificationScope,
  type NotificationTemplate,
  type ServiceCategory,
  type TemplateProvider,
} from "../types";
import { JsonMetadataField } from "./JsonMetadataField";
import { TemplatePreviewFrame } from "./TemplatePreviewFrame";

interface ParamRow {
  rowId: number;
  name: string;
  key: string;
}

export function TemplateEditorForm({
  scope,
  template,
  defaultCategory,
  onClose,
}: {
  scope: NotificationScope;
  /** Existing template to edit; a template with an empty id is copied as a new one. */
  template?: NotificationTemplate;
  defaultCategory: ServiceCategory;
  onClose: () => void;
}) {
  const editing = !!template?.id;
  const [serviceCategory, setServiceCategory] = useState<ServiceCategory>(
    template?.serviceCategory ?? defaultCategory,
  );
  const [eventKey, setEventKey] = useState(
    template?.eventKey ??
      EVENT_CATALOG.find((event) => event.category === defaultCategory)
        ?.eventKey ??
      "",
  );
  const [channel, setChannel] = useState<NotificationChannel>(
    template?.channel ?? "whatsapp",
  );
  const [provider, setProvider] = useState<TemplateProvider>(
    template?.provider ?? "wati",
  );
  const [templateName, setTemplateName] = useState(template?.templateName ?? "");
  const [displayName, setDisplayName] = useState(template?.displayName ?? "");
  const [language, setLanguage] = useState(template?.language ?? "en");
  const [bodyPreview, setBodyPreview] = useState(template?.bodyPreview ?? "");
  const [broadcastName, setBroadcastName] = useState(
    typeof template?.metadata.broadcastName === "string"
      ? template.metadata.broadcastName
      : "",
  );
  const [params, setParams] = useState<ParamRow[]>(() =>
    readParameterMapping(template?.metadata).map((entry, rowId) => ({
      rowId,
      ...entry,
    })),
  );
  const [extraMetadata, setExtraMetadata] = useState<JsonObject>(() => {
    const rest = { ...(template?.metadata ?? {}) };
    delete rest.broadcastName;
    delete rest.parameters;
    delete rest.parameterMapping;
    return rest;
  });
  const [extraValid, setExtraValid] = useState(true);
  const [isDefault, setIsDefault] = useState(template?.isDefault ?? false);
  const [isActive, setIsActive] = useState(template?.isActive ?? true);
  const [error, setError] = useState("");

  const [create, creating] =
    notificationsApi.useCreateNotificationTemplateMutation();
  const [update, updating] =
    notificationsApi.useUpdateNotificationTemplateMutation();
  const busy = creating.isLoading || updating.isLoading;
  const placeholders = extractPlaceholders(bodyPreview);

  function addParam(name?: string, key?: string) {
    setParams((current) => [
      ...current,
      {
        rowId: current.reduce((max, row) => Math.max(max, row.rowId), -1) + 1,
        name: name ?? "",
        key: key ?? "",
      },
    ]);
  }

  function addParamsFromPreview() {
    const available = payloadFieldsFor(serviceCategory);
    setParams((current) => {
      const missing = placeholders.filter(
        (placeholder) => !current.some((row) => row.name === placeholder),
      );
      if (!missing.length) return current;
      let nextId = current.reduce((max, row) => Math.max(max, row.rowId), -1) + 1;
      return [
        ...current,
        ...missing.map((placeholder) => {
          const match = available.find(
            (field) => field.key.toLowerCase() === placeholder.toLowerCase(),
          );
          return {
            rowId: nextId++,
            name: placeholder,
            key: match?.key ?? "",
          };
        }),
      ];
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!templateName.trim() || !eventKey.trim()) {
      setError("Template name and event key are required.");
      return;
    }
    if (!extraValid) {
      setError("Fix the invalid metadata JSON before saving.");
      return;
    }
    const parameters: Record<string, string> = {};
    for (const row of params) {
      const name = row.name.trim();
      if (!name) continue;
      if (name in parameters) {
        setError(`Duplicate parameter name "${name}".`);
        return;
      }
      parameters[name] = row.key.trim();
    }
    const metadata: JsonObject = { ...extraMetadata };
    if (broadcastName.trim()) metadata.broadcastName = broadcastName.trim();
    if (Object.keys(parameters).length) metadata.parameters = parameters;

    const data = {
      serviceCategory,
      eventKey: eventKey.trim(),
      channel,
      provider,
      templateName: templateName.trim(),
      displayName: displayName.trim() || templateName.trim(),
      language: language.trim() || "en",
      bodyPreview: bodyPreview.trim() || null,
      metadata,
      isDefault,
      isActive,
    };
    try {
      if (editing && template) {
        const { channel: _channel, provider: _provider, ...updateData } = data;
        void _channel;
        void _provider;
        await update({ scope, id: template.id, data: updateData }).unwrap();
        toast.success("Template updated");
      } else {
        await create({ scope, data }).unwrap();
        toast.success("Template created");
      }
      onClose();
    } catch (failure) {
      const message = errorMessage(failure, "Could not save template");
      setError(message);
      toast.error(message);
    }
  }

  return (
    <form
      id="notification-template-form"
      className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(380px,460px)]"
      onSubmit={(event) => void submit(event)}
    >
      <Card className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Service category" required>
            <Dropdown
              fullWidth
              ariaLabel="Service category"
              value={serviceCategory}
              options={SERVICE_CATEGORIES.map((entry) => ({
                value: entry,
                label: CATEGORY_LABELS[entry],
              }))}
              onChange={(value) => {
                const nextCategory = value as ServiceCategory;
                setServiceCategory(nextCategory);
                const categoryEvents = EVENT_CATALOG.filter(
                  (event) => event.category === nextCategory,
                );
                if (!categoryEvents.some((event) => event.eventKey === eventKey)) {
                  setEventKey(categoryEvents[0]?.eventKey ?? "");
                }
              }}
            />
          </FormField>
          <FormField label="Channel" required>
            <Dropdown
              fullWidth
              ariaLabel="Channel"
              value={channel}
              options={[
                { value: "whatsapp", label: "WhatsApp (WATI)" },
                { value: "email", label: "Email" },
              ]}
              onChange={(value) => {
                const next = value as NotificationChannel;
                setChannel(next);
                setProvider(defaultProvider(next));
              }}
            />
          </FormField>
        </div>
        <FormField
          label="Event key"
          required
          hint="Which event triggers this template."
        >
          <Dropdown
            fullWidth
            ariaLabel="Event key"
            value={eventKey}
            options={EVENT_CATALOG.filter(
              (event) => event.category === serviceCategory,
            ).map((event) => ({
              value: event.eventKey,
              label: `${event.label} (${event.eventKey})`,
            }))}
            onChange={setEventKey}
          />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            label="Template name"
            required
            hint={
              channel === "whatsapp"
                ? "Exact WATI-approved template name."
                : "Email template identifier."
            }
          >
            <Input
              value={templateName}
              maxLength={128}
              placeholder="mahjerie_booking_confirmed_v1"
              onChange={(event) => setTemplateName(event.target.value)}
              required
            />
          </FormField>
          <FormField label="Display name">
            <Input
              value={displayName}
              maxLength={128}
              placeholder="Booking confirmation"
              onChange={(event) => setDisplayName(event.target.value)}
            />
          </FormField>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Provider">
            <Dropdown
              fullWidth
              ariaLabel="Provider"
              value={provider}
              options={[
                { value: "wati", label: "WATI" },
                { value: "smtp", label: "SMTP" },
              ]}
              onChange={(value) => setProvider(value as TemplateProvider)}
            />
          </FormField>
          <FormField label="Language">
            <Input
              value={language}
              maxLength={16}
              onChange={(event) => setLanguage(event.target.value)}
            />
          </FormField>
        </div>
        {channel === "whatsapp" && (
          <FormField
            label="Broadcast name"
            hint="Optional WATI broadcast_name; defaults to the template name."
          >
            <Input
              value={broadcastName}
              maxLength={128}
              onChange={(event) => setBroadcastName(event.target.value)}
            />
          </FormField>
        )}
        <FormField
          label="Body preview"
          hint="Use placeholders such as {{1}}, {{2}} or {{customerName}}."
        >
          <textarea
            className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs leading-relaxed"
            rows={10}
            value={bodyPreview}
            onChange={(event) => setBodyPreview(event.target.value)}
            placeholder="Hi {{1}}, your booking {{2}} is confirmed."
          />
        </FormField>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="typo-label">Parameter mapping</span>
            <div className="flex gap-2">
              {placeholders.some(
                (placeholder) => !params.some((row) => row.name === placeholder),
              ) && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={addParamsFromPreview}
                >
                  Add from preview
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => addParam()}
              >
                Add parameter
              </Button>
            </div>
          </div>
          <p className="typo-caption">
            {channel === "whatsapp"
              ? "Variable name (e.g. storeName) → event payload key."
              : "Placeholder name (e.g. storeName) → event payload key."}
          </p>
          {params.map((row) => (
            <div
              key={row.rowId}
              className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-2"
            >
              <Input
                aria-label="Parameter name"
                placeholder="storeName"
                value={row.name}
                onChange={(event) =>
                  setParams((current) =>
                    current.map((item) =>
                      item.rowId === row.rowId
                        ? { ...item, name: event.target.value }
                        : item,
                    ),
                  )
                }
              />
              <span aria-hidden>→</span>
              <Dropdown
                size="sm"
                fullWidth
                searchable
                ariaLabel="Payload key"
                placeholder="Select payload field"
                value={row.key}
                options={[
                  ...(row.key &&
                  !payloadFieldsFor(serviceCategory).some(
                    (f) => f.key === row.key,
                  )
                    ? [{ value: row.key, label: `${row.key} (custom)` }]
                    : []),
                  ...payloadFieldsFor(serviceCategory).map((field) => ({
                    value: field.key,
                    label: `${field.key} — ${field.label}`,
                  })),
                ]}
                onChange={(value) =>
                  setParams((current) =>
                    current.map((item) =>
                      item.rowId === row.rowId ? { ...item, key: value } : item,
                    ),
                  )
                }
              />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-label="Remove parameter"
                onClick={() =>
                  setParams((current) =>
                    current.filter((item) => item.rowId !== row.rowId),
                  )
                }
              >
                Remove
              </Button>
            </div>
          ))}
        </div>

        <JsonMetadataField
          label="Additional metadata (JSON)"
          value={extraMetadata}
          onChange={setExtraMetadata}
          onValidityChange={setExtraValid}
          hint="Optional header image URL, button URL suffix, custom tags, etc."
        />

        <div className="flex flex-wrap gap-4 text-sm">
          <Checkbox
            checked={isActive}
            onChange={setIsActive}
            label="Active"
          />
          <Checkbox
            checked={isDefault}
            onChange={setIsDefault}
            label="Default for this event"
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {error}
          </p>
        )}
      </Card>

      <div className="space-y-4">
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="typo-h3">Preview</h3>
            <Badge tone="neutral">
              {channel === "whatsapp" ? "WhatsApp (WATI)" : "Email"}
            </Badge>
          </div>
          {bodyPreview.trim() ? (
            <TemplatePreviewFrame body={bodyPreview} />
          ) : (
            <p className="typo-caption text-[var(--text-muted)]">
              Enter a body preview to see how the message will look.
            </p>
          )}
          {params.length > 0 && (
            <div className="space-y-1.5">
              <p className="typo-caption font-medium text-[var(--text-secondary)]">
                Mapped parameters
              </p>
              <div className="flex flex-wrap gap-1.5">
                {params
                  .filter((p) => p.name.trim())
                  .map((p) => (
                    <Badge key={p.rowId} tone="neutral">
                      {`{{${p.name.trim()}}}`} → {p.key.trim() || "—"}
                    </Badge>
                  ))}
              </div>
            </div>
          )}
        </Card>

        <Card className="flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : editing ? "Save changes" : "Create template"}
          </Button>
        </Card>
      </div>
    </form>
  );
}

export function TemplateEditorDrawer(props: {
  scope: NotificationScope;
  template?: NotificationTemplate;
  defaultCategory: ServiceCategory;
  onClose: () => void;
}) {
  return (
    <Drawer
      open
      onClose={props.onClose}
      title={props.template?.id ? "Edit template" : "Add template"}
      subtitle="Map a WATI-approved template or email template to an event."
    >
      <TemplateEditorForm {...props} />
    </Drawer>
  );
}
