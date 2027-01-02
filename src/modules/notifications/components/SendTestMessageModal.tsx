import { useMemo, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { Button, Dropdown, FormField, Input, Modal } from "@/components";
import { notificationsApi } from "../api/notificationsApi";
import {
  CATEGORY_LABELS,
  CHANNEL_LABELS,
  errorMessage,
  extractPlaceholders,
  readParameterMapping,
  renderPreview,
} from "../catalog";
import type {
  JsonObject,
  NotificationChannel,
  NotificationScope,
  NotificationTemplate,
} from "../types";

export function SendTestMessageModal({
  scope,
  templates,
  initialTemplate,
  onClose,
}: {
  scope: NotificationScope;
  templates: NotificationTemplate[];
  initialTemplate?: NotificationTemplate;
  onClose: () => void;
}) {
  const [channel, setChannel] = useState<NotificationChannel>(
    initialTemplate?.channel ?? "whatsapp",
  );
  const [templateId, setTemplateId] = useState(initialTemplate?.id ?? "");
  const [recipient, setRecipient] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [result, setResult] = useState<string>();
  const [send, sending] = notificationsApi.useSendTestNotificationMutation();

  const channelTemplates = templates.filter(
    (template) => template.channel === channel,
  );
  const template = templates.find((item) => item.id === templateId);

  const fields = useMemo(() => {
    if (!template) return [] as { label: string; key: string }[];
    const mapping = readParameterMapping(template.metadata);
    const seen = new Set<string>();
    const list: { label: string; key: string }[] = [];
    for (const { name, key } of mapping) {
      const payloadKey = key || name;
      if (seen.has(payloadKey)) continue;
      seen.add(payloadKey);
      list.push({ label: `{{${name}}} → ${payloadKey}`, key: payloadKey });
    }
    for (const placeholder of extractPlaceholders(template.bodyPreview)) {
      const mapped = mapping.find((entry) => entry.name === placeholder)?.key;
      const payloadKey = mapped || placeholder;
      if (seen.has(payloadKey)) continue;
      seen.add(payloadKey);
      list.push({ label: `{{${placeholder}}}`, key: payloadKey });
    }
    return list;
  }, [template]);

  const previewValues = useMemo(() => {
    if (!template) return {};
    const mapping = readParameterMapping(template.metadata);
    const out: Record<string, string> = { ...values };
    for (const { name, key } of mapping) {
      if (key && values[key] !== undefined) out[name] = values[key];
    }
    return out;
  }, [template, values]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(undefined);
    const target = recipient.trim();
    if (!target) {
      toast.error(
        channel === "email"
          ? "Enter an email address."
          : "Enter a WhatsApp phone number.",
      );
      return;
    }
    if (channel === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      toast.error("Enter a valid email address.");
      return;
    }
    if (channel === "whatsapp" && target.replace(/\D/g, "").length < 8) {
      toast.error("Enter a valid phone number with country code.");
      return;
    }
    const payload: JsonObject = {};
    for (const [key, value] of Object.entries(values)) {
      if (value !== "") payload[key] = value;
    }
    try {
      const response = await send({
        scope,
        data: {
          channel,
          recipient: target,
          ...(template
            ? {
                templateId: template.id,
                serviceCategory: template.serviceCategory,
                eventKey: template.eventKey || undefined,
              }
            : {}),
          payload,
        },
      }).unwrap();
      const status =
        response && typeof response.status === "string"
          ? response.status
          : "sent";
      if (status === "failed") {
        const message =
          (response && typeof response.errorMessage === "string"
            ? response.errorMessage
            : null) ?? "Test message failed";
        setResult(message);
        toast.error(message);
        return;
      }
      setResult(`Test message ${status}.`);
      toast.success(`Test ${CHANNEL_LABELS[channel]} message ${status}`);
    } catch (error) {
      const message = errorMessage(error, "Could not send test message");
      setResult(message);
      toast.error(message);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Send test message"
      subtitle="Verify the WhatsApp (WATI) or email setup with sample values."
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button
            type="submit"
            form="notification-test-form"
            disabled={sending.isLoading}
          >
            {sending.isLoading ? "Sending…" : "Send test"}
          </Button>
        </>
      }
    >
      <form
        id="notification-test-form"
        className="space-y-4"
        onSubmit={(event) => void submit(event)}
      >
        <div className="grid gap-3 sm:grid-cols-2">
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
                setChannel(value as NotificationChannel);
                setTemplateId("");
                setValues({});
              }}
            />
          </FormField>
          <FormField label="Template">
            <Dropdown
              fullWidth
              ariaLabel="Template"
              value={templateId}
              options={[
                { value: "", label: "Automatic (active default)" },
                ...channelTemplates.map((item) => ({
                  value: item.id,
                  label: `${item.displayName || item.templateName} · ${CATEGORY_LABELS[item.serviceCategory]}`,
                })),
              ]}
              onChange={(value) => {
                setTemplateId(value);
                setValues({});
              }}
            />
          </FormField>
        </div>
        <FormField
          label={channel === "email" ? "Recipient email" : "WhatsApp number"}
          required
          hint={
            channel === "whatsapp"
              ? "Include the country code, e.g. +91 98765 43210."
              : undefined
          }
        >
          <Input
            type={channel === "email" ? "email" : "tel"}
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
            placeholder={
              channel === "email" ? "customer@example.com" : "+91 98765 43210"
            }
            required
          />
        </FormField>

        {template?.bodyPreview && (
          <pre className="whitespace-pre-wrap rounded-[var(--radius-sm)] bg-[var(--bg-muted)] p-2 text-xs text-[var(--text-secondary)]">
            {renderPreview(template.bodyPreview, previewValues)}
          </pre>
        )}

        {fields.length > 0 && (
          <div className="space-y-2">
            <span className="typo-label">Sample payload values</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {fields.map(({ label, key }) => (
                <FormField key={key} label={label}>
                  <Input
                    value={values[key] ?? ""}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        [key]: event.target.value,
                      }))
                    }
                  />
                </FormField>
              ))}
            </div>
          </div>
        )}

        {result && (
          <p role="status" className="text-sm text-[var(--text-secondary)]">
            {result}
          </p>
        )}
      </form>
    </Modal>
  );
}
