import { useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  DataTable,
  Dropdown,
  type DataTableColumn,
} from "@/components";
import { notificationsApi } from "../api/notificationsApi";
import { CATEGORY_LABELS, isServiceCategory } from "../catalog";
import type { NotificationLog, NotificationScope } from "../types";

const statusOptions = [
  { label: "All statuses", value: "" },
  { label: "Sent", value: "sent" },
  { label: "Failed", value: "failed" },
  { label: "Skipped (disabled)", value: "skipped_disabled" },
];

function statusTone(status: string) {
  if (status === "sent") return "success" as const;
  if (status === "failed") return "danger" as const;
  if (status === "skipped_disabled") return "warning" as const;
  return "neutral" as const;
}

function statusLabel(status: string) {
  return status === "skipped_disabled" ? "skipped (disabled)" : status;
}

function formatTime(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function NotificationLogsPanel({ scope }: { scope: NotificationScope }) {
  const [status, setStatus] = useState("");
  const [channel, setChannel] = useState("");
  const logs = notificationsApi.useNotificationLogsQuery({
    ...scope,
    status: status || undefined,
    channel: channel || undefined,
    limit: 100,
  });
  const rows = logs.currentData ?? [];

  const columns: DataTableColumn<NotificationLog>[] = [
    {
      key: "createdAt",
      header: "Time",
      sortValue: (row) => row.createdAt,
      render: (row) => (
        <span className="whitespace-nowrap text-xs">{formatTime(row.createdAt)}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>
      ),
    },
    {
      key: "channel",
      header: "Channel",
      render: (row) => (
        <span className="text-xs">
          {row.channel || "—"}
          {row.provider ? (
            <span className="text-[var(--text-muted)]"> · {row.provider}</span>
          ) : null}
        </span>
      ),
    },
    {
      key: "event",
      header: "Category / event",
      render: (row) => (
        <div className="text-xs">
          <div>
            {isServiceCategory(row.serviceCategory)
              ? CATEGORY_LABELS[row.serviceCategory]
              : (row.serviceCategory ?? "—")}
          </div>
          <code className="text-[var(--text-muted)]">{row.eventKey ?? ""}</code>
        </div>
      ),
    },
    {
      key: "templateName",
      header: "Template",
      render: (row) => <code className="text-xs">{row.templateName ?? "—"}</code>,
    },
    {
      key: "recipient",
      header: "Recipient",
      render: (row) => <span className="text-xs">{row.recipient ?? "—"}</span>,
    },
    {
      key: "details",
      header: "Details",
      render: (row) => (
        <div className="max-w-xs text-xs">
          {row.errorMessage ? (
            <span className="text-[var(--color-danger)]">{row.errorMessage}</span>
          ) : row.providerMessageId ? (
            <span className="text-[var(--text-muted)]">
              ID: {row.providerMessageId}
            </span>
          ) : (
            "—"
          )}
          {row.status === "skipped_disabled" &&
            row.metadata &&
            typeof row.metadata.reason === "string" && (
              <div className="text-[var(--text-muted)]">{row.metadata.reason}</div>
            )}
        </div>
      ),
    },
  ];

  const sentCount = rows.filter((r) => r.status === "sent").length;
  const failedCount = rows.filter((r) => r.status === "failed").length;
  const skippedCount = rows.filter((r) => r.status === "skipped_disabled").length;

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="typo-h3">Delivery logs</h2>
            <Badge tone="success">{sentCount} sent</Badge>
            {failedCount > 0 && <Badge tone="danger">{failedCount} failed</Badge>}
            {skippedCount > 0 && (
              <Badge tone="warning">{skippedCount} skipped</Badge>
            )}
          </div>
          <p className="typo-caption">
            Recent sent, failed, and skipped notifications for this store.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Dropdown
            size="sm"
            ariaLabel="Filter by status"
            value={status}
            onChange={setStatus}
            options={statusOptions}
          />
          <Dropdown
            size="sm"
            ariaLabel="Filter by channel"
            value={channel}
            onChange={setChannel}
            options={[
              { label: "All channels", value: "" },
              { label: "WhatsApp", value: "whatsapp" },
              { label: "Email", value: "email" },
            ]}
          />
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={logs.isFetching}
            onClick={() => void logs.refetch()}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${logs.isFetching ? "animate-spin" : ""}`}
            />
            {logs.isFetching ? "Refreshing…" : "Refresh"}
          </Button>
        </div>
      </div>
      {logs.isError ? (
        <div role="alert" className="space-y-2">
          <p>
            Could not load notification logs
            {logs.error && "message" in logs.error
              ? `: ${logs.error.message}`
              : "."}
          </p>
          <Button type="button" variant="secondary" onClick={() => void logs.refetch()}>
            Retry
          </Button>
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          rowKey={(row) => row.id}
          searchPlaceholder="Search recipient, template, or event..."
          searchKeys={["recipient", "templateName", "eventKey"]}
          stickyHeader
          paginated
          pageSize={20}
          pageSizeOptions={[10, 20, 50, 100]}
          dense
          emptyTitle={logs.isFetching ? "Loading logs…" : "No notification logs yet"}
          emptyDescription="Deliveries appear here once notifications are sent."
        />
      )}
    </Card>
  );
}
