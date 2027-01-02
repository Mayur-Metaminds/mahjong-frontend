import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button, Card, PageHeader, PageSkeleton } from "@/components";
import { useTenantAccess } from "@/modules/access/hooks/useTenantAccess";
import { notificationsApi } from "@/modules/notifications/api/notificationsApi";
import { TemplateEditorForm } from "@/modules/notifications/components/TemplateEditorDrawer";
import {
  SERVICE_CATEGORIES,
  type NotificationScope,
  type ServiceCategory,
} from "@/modules/notifications/types";
import { useStorePath } from "@/modules/session/storePath";

function parseCategory(value: string | null): ServiceCategory {
  return SERVICE_CATEGORIES.includes(value as ServiceCategory)
    ? (value as ServiceCategory)
    : "booking";
}

export default function NotificationTemplateDetailScreen() {
  const access = useTenantAccess();
  const path = useStorePath();
  const navigate = useNavigate();
  const { templateId } = useParams<{ templateId: string }>();
  const [searchParams] = useSearchParams();

  const scope: NotificationScope | null = access.storeId
    ? { ...access.scope, storeId: access.storeId }
    : null;
  const templatesQuery = notificationsApi.useNotificationTemplatesQuery(
    scope!,
    { skip: !scope },
  );

  const isCreate = !templateId || templateId === "new";
  const copyFromId = searchParams.get("copyFrom");
  const defaultCategory = parseCategory(searchParams.get("category"));
  const backUrl = path("settings/notifications?tab=templates");

  if (!scope) {
    return (
      <Card>Select a store from the top bar to manage notification templates.</Card>
    );
  }

  if ((!isCreate || copyFromId) && templatesQuery.isLoading) {
    return <PageSkeleton />;
  }

  const allTemplates = templatesQuery.currentData ?? [];
  const existing = !isCreate
    ? allTemplates.find((t) => t.id === templateId)
    : undefined;
  const copied = copyFromId
    ? allTemplates.find((t) => t.id === copyFromId)
    : undefined;

  if (!isCreate && !existing && !templatesQuery.isLoading) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Template not found"
          actions={
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => navigate(backUrl)}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to templates
            </Button>
          }
        />
        <Card>This notification template does not exist or was deleted.</Card>
      </div>
    );
  }

  const initialTemplate = existing
    ? existing
    : copied
      ? { ...copied, id: "", organizationId: null, isDefault: false }
      : undefined;

  return (
    <div className="space-y-5">
      <PageHeader
        title={existing ? `Edit template: ${existing.displayName || existing.templateName}` : "Add template"}
        subtitle="Map a WATI-approved template or email template to an event."
        actions={
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => navigate(backUrl)}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to templates
          </Button>
        }
      />

      <TemplateEditorForm
        key={initialTemplate?.id || copyFromId || "new"}
        scope={scope}
        template={initialTemplate}
        defaultCategory={initialTemplate?.serviceCategory ?? defaultCategory}
        onClose={() => navigate(backUrl)}
      />
    </div>
  );
}
