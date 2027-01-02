import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Badge, Button, Card, EmptyState } from "@/components";
import { useConfirmation } from "@/lib/confirmation";
import { useStorePath } from "@/modules/session/storePath";
import { notificationsApi } from "../api/notificationsApi";
import {
  CATEGORY_LABELS,
  CHANNEL_LABELS,
  errorMessage,
  readParameterMapping,
} from "../catalog";
import {
  SERVICE_CATEGORIES,
  type NotificationScope,
  type NotificationTemplate,
  type ServiceCategory,
} from "../types";
import { SendTestMessageModal } from "./SendTestMessageModal";
import { TemplatePreviewFrame } from "./TemplatePreviewFrame";

export function NotificationTemplatesPanel({
  scope,
  templates,
  loading,
  canUpdate,
}: {
  scope: NotificationScope;
  templates: NotificationTemplate[];
  loading: boolean;
  canUpdate: boolean;
}) {
  const confirm = useConfirmation();
  const navigate = useNavigate();
  const path = useStorePath();
  const [category, setCategory] = useState<ServiceCategory | "all">("all");
  const [testTarget, setTestTarget] = useState<{
    template?: NotificationTemplate;
  }>();
  const [update, updating] =
    notificationsApi.useUpdateNotificationTemplateMutation();
  const [remove, removing] =
    notificationsApi.useDeleteNotificationTemplateMutation();

  const visible = templates
    .filter((template) => category === "all" || template.serviceCategory === category)
    .sort(
      (a, b) =>
        a.serviceCategory.localeCompare(b.serviceCategory) ||
        a.eventKey.localeCompare(b.eventKey) ||
        a.channel.localeCompare(b.channel) ||
        a.displayName.localeCompare(b.displayName),
    );

  async function patch(
    template: NotificationTemplate,
    data: { isActive?: boolean; isDefault?: boolean },
    message: string,
  ) {
    try {
      await update({ scope, id: template.id, data }).unwrap();
      toast.success(message);
    } catch (error) {
      toast.error(errorMessage(error, "Could not update template"));
    }
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="typo-h3">Templates</h2>
          <p className="typo-caption">
            WATI WhatsApp and email templates available to this store, including
            shared global templates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setTestTarget({})}
            disabled={!canUpdate}
          >
            Send test message
          </Button>
          {canUpdate && (
            <Button
              type="button"
              onClick={() =>
                navigate(
                  path(
                    `settings/notifications/templates/new?category=${
                      category === "all" ? "booking" : category
                    }`,
                  ),
                )
              }
            >
              Add template
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(["all", ...SERVICE_CATEGORIES] as const).map((entry) => (
          <Button
            key={entry}
            type="button"
            size="sm"
            variant={category === entry ? "primary" : "secondary"}
            onClick={() => setCategory(entry)}
          >
            {entry === "all" ? "All" : CATEGORY_LABELS[entry]}
            {entry !== "all" && (
              <span className="opacity-70">
                {templates.filter((t) => t.serviceCategory === entry).length}
              </span>
            )}
          </Button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title={loading ? "Loading templates…" : "No templates yet"}
          description={
            loading
              ? undefined
              : "Add a WATI or email template mapping for this service category."
          }
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {visible.map((template) => {
            const mapping = readParameterMapping(template.metadata);
            const broadcastName =
              typeof template.metadata.broadcastName === "string"
                ? template.metadata.broadcastName
                : null;
            const shared = template.organizationId === null;
            return (
              <div
                key={template.id}
                className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">
                    {template.displayName || template.templateName}
                  </span>
                  <Badge tone={template.channel === "whatsapp" ? "success" : "info"}>
                    {CHANNEL_LABELS[template.channel]}
                  </Badge>
                  <Badge tone="neutral">
                    {CATEGORY_LABELS[template.serviceCategory]}
                  </Badge>
                  {template.isDefault && <Badge tone="accent">Default</Badge>}
                  {!template.isActive && <Badge tone="warning">Inactive</Badge>}
                  {shared && <Badge tone="neutral">Global</Badge>}
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
                  <dt className="text-[var(--text-muted)]">Template name</dt>
                  <dd>
                    <code>{template.templateName}</code>
                  </dd>
                  <dt className="text-[var(--text-muted)]">Event</dt>
                  <dd>
                    <code>{template.eventKey || "—"}</code>
                  </dd>
                  <dt className="text-[var(--text-muted)]">Language</dt>
                  <dd>{template.language}</dd>
                  {broadcastName && (
                    <>
                      <dt className="text-[var(--text-muted)]">Broadcast</dt>
                      <dd>{broadcastName}</dd>
                    </>
                  )}
                </dl>
                {template.bodyPreview && (
                  <TemplatePreviewFrame body={template.bodyPreview} compact />
                )}
                {mapping.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {mapping.map(({ name, key }) => (
                      <Badge key={name} tone="neutral">
                        {name} → {key || "—"}
                      </Badge>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={!canUpdate}
                    onClick={() => setTestTarget({ template })}
                  >
                    Send test
                  </Button>
                  {canUpdate && !shared && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={updating.isLoading}
                        onClick={() =>
                          void patch(
                            template,
                            { isActive: !template.isActive },
                            template.isActive
                              ? "Template deactivated"
                              : "Template activated",
                          )
                        }
                      >
                        {template.isActive ? "Deactivate" : "Activate"}
                      </Button>
                      {!template.isDefault && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={updating.isLoading}
                          onClick={() =>
                            void patch(
                              template,
                              { isDefault: true, isActive: true },
                              "Template set as default",
                            )
                          }
                        >
                          Set default
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          navigate(
                            path(`settings/notifications/templates/${template.id}`),
                          )
                        }
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        disabled={removing.isLoading}
                        onClick={async () => {
                          if (
                            await confirm({
                              title: "Delete template",
                              message: `Delete "${template.displayName || template.templateName}"?`,
                              confirmLabel: "Delete",
                              danger: true,
                            })
                          ) {
                            try {
                              await remove({ scope, id: template.id }).unwrap();
                              toast.success("Template deleted");
                            } catch (error) {
                              toast.error(
                                errorMessage(error, "Could not delete template"),
                              );
                            }
                          }
                        }}
                      >
                        Delete
                      </Button>
                    </>
                  )}
                  {canUpdate && shared && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        navigate(
                          path(
                            `settings/notifications/templates/new?copyFrom=${template.id}`,
                          ),
                        )
                      }
                    >
                      Copy to store
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {testTarget && (
        <SendTestMessageModal
          scope={scope}
          templates={templates}
          initialTemplate={testTarget.template}
          onClose={() => setTestTarget(undefined)}
        />
      )}
    </Card>
  );
}
