import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Send } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  PageHeader,
  PageSkeleton,
  Tabs,
  type TabOption,
} from "@/components";
import { useTenantAccess } from "@/modules/access/hooks/useTenantAccess";
import { useStorePath } from "@/modules/session/storePath";
import { notificationsApi } from "@/modules/notifications/api/notificationsApi";
import { NotificationLogsPanel } from "@/modules/notifications/components/NotificationLogsPanel";
import { NotificationSettingsPanel } from "@/modules/notifications/components/NotificationSettingsPanel";
import { NotificationTemplatesPanel } from "@/modules/notifications/components/NotificationTemplatesPanel";
import { SendTestMessageModal } from "@/modules/notifications/components/SendTestMessageModal";
import type { NotificationScope } from "@/modules/notifications/types";

type NotificationsTab = "settings" | "templates" | "logs";

export default function NotificationsSettingsScreen() {
  const access = useTenantAccess();
  const path = useStorePath();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramTab = searchParams.get("tab");
  const tab: NotificationsTab =
    paramTab === "templates" || paramTab === "logs" ? paramTab : "settings";
  const setTab = (next: NotificationsTab) => {
    setSearchParams(next === "settings" ? {} : { tab: next }, { replace: true });
  };
  const [testOpen, setTestOpen] = useState(false);
  const scope: NotificationScope | null = access.storeId
    ? { ...access.scope, storeId: access.storeId }
    : null;
  const canUpdate =
    access.allows("manage", "Store", "store") ||
    access.allows("update", "Store", "store") ||
    access.allows("manage", "Store");

  const settingsQuery = notificationsApi.useNotificationSettingsQuery(scope!, {
    skip: !scope,
  });
  const templatesQuery = notificationsApi.useNotificationTemplatesQuery(
    scope!,
    { skip: !scope },
  );

  if (!scope) {
    return (
      <Card>Select a store from the top bar to configure its notifications.</Card>
    );
  }

  const settingsData = settingsQuery.currentData;
  const templatesData = templatesQuery.currentData ?? [];

  const tabs: TabOption<NotificationsTab>[] = [
    { id: "settings", label: "Rules & Channels" },
    {
      id: "templates",
      label: "Templates",
      badge: templatesData.length || undefined,
    },
    { id: "logs", label: "Logs" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {settingsData && (
              <Badge
                tone={settingsData.notificationsEnabled ? "success" : "warning"}
              >
                {settingsData.notificationsEnabled ? "Active" : "Paused"}
              </Badge>
            )}
            {canUpdate && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setTestOpen(true)}
              >
                <Send className="h-3.5 w-3.5" />
                Send test
              </Button>
            )}
            <Link to={path("settings")}>
              <Button type="button" size="sm" variant="ghost">
                <ArrowLeft className="h-3.5 w-3.5" />
                Settings
              </Button>
            </Link>
          </div>
        }
      />

      <Tabs options={tabs} value={tab} onChange={setTab} />
      {tab === "settings" && (
        <SettingsTab scope={scope} canUpdate={canUpdate} />
      )}
      {tab === "templates" && (
        <TemplatesTab scope={scope} canUpdate={canUpdate} />
      )}
      {tab === "logs" && <NotificationLogsPanel scope={scope} />}

      {testOpen && (
        <SendTestMessageModal
          scope={scope}
          templates={templatesData}
          onClose={() => setTestOpen(false)}
        />
      )}
    </div>
  );
}

function useTemplates(scope: NotificationScope) {
  return notificationsApi.useNotificationTemplatesQuery(scope);
}

function SettingsTab({
  scope,
  canUpdate,
}: {
  scope: NotificationScope;
  canUpdate: boolean;
}) {
  const settings = notificationsApi.useNotificationSettingsQuery(scope);
  const templates = useTemplates(scope);

  if (settings.isError) {
    return (
      <Card className="space-y-2">
        <p role="alert">
          Could not load notification settings
          {settings.error && "message" in settings.error
            ? `: ${settings.error.message}`
            : "."}
        </p>
        <Button
          type="button"
          variant="secondary"
          onClick={() => void settings.refetch()}
        >
          Retry
        </Button>
      </Card>
    );
  }
  if (!settings.currentData) return <PageSkeleton />;
  return (
    <div className="space-y-3">
      {!canUpdate && (
        <Card className="typo-caption">
          You can view notification settings, but your role cannot change them.
        </Card>
      )}
      {templates.isError && (
        <Card className="typo-caption">
          Templates could not be loaded, so template pickers may be empty.
        </Card>
      )}
      <NotificationSettingsPanel
        key={`${scope.storeId}:${JSON.stringify(settings.currentData)}`}
        scope={scope}
        settings={settings.currentData}
        templates={templates.currentData ?? []}
        canUpdate={canUpdate}
      />
    </div>
  );
}

function TemplatesTab({
  scope,
  canUpdate,
}: {
  scope: NotificationScope;
  canUpdate: boolean;
}) {
  const templates = useTemplates(scope);
  if (templates.isError) {
    return (
      <Card className="space-y-2">
        <p role="alert">
          Could not load notification templates
          {templates.error && "message" in templates.error
            ? `: ${templates.error.message}`
            : "."}
        </p>
        <Button
          type="button"
          variant="secondary"
          onClick={() => void templates.refetch()}
        >
          Retry
        </Button>
      </Card>
    );
  }
  return (
    <NotificationTemplatesPanel
      scope={scope}
      templates={templates.currentData ?? []}
      loading={templates.isFetching && !templates.currentData}
      canUpdate={canUpdate}
    />
  );
}
