import { baseApi, type Page } from '@/lib/http/baseApi';
import type { AuthorizedStore } from '@/modules/session/sessionSlice';
import type { StoreFeature } from '@/modules/session/tenantApi';

export type OrganizationStatus = 'active' | 'archived';
export type Channel = 'email' | 'sms' | 'whatsapp';
export type MembershipFilter = 'active' | 'paused' | 'none';
export type NotificationSettings = Record<
  'notificationsEnabled' | 'emailEnabled' | 'smsEnabled' | 'whatsappEnabled',
  boolean
>;
export interface NotificationRule {
  eventKey: string;
  enabled: boolean;
  channels: Channel[];
}
export interface NotificationInput {
  settings: Partial<NotificationSettings>;
  rules: NotificationRule[];
}
export interface NotificationConfig extends NotificationSettings {
  source: 'org_default' | 'store_override';
  rules: NotificationRule[];
  override?: NotificationInput;
}
export interface Overview {
  organizations: number;
  archivedOrganizations: number;
  stores: number;
  failedWebhooks: number;
  failedNotificationJobs: number | null;
}
export interface Organization {
  id: string;
  name: string;
  status: OrganizationStatus;
}
export interface OwnerAccessRecord {
  id: string;
  email: string;
  purpose: 'recovery' | 'invitation';
  expiresAt: string;
  consumedAt: string | null;
  cancelledAt: string | null;
}
export interface OrganizationDetail extends Organization {
  storeCount: number;
  owner: { userId: string; email: string | null; enabled: boolean } | null;
  ownerAccessLinks: OwnerAccessRecord[];
}
export interface StoreSummary extends AuthorizedStore {
  status: OrganizationStatus;
  timeZone: string;
  featureFlags: StoreFeature[];
}
export interface StoreDetail extends StoreSummary {
  notifications: NotificationConfig;
}
export interface Employee {
  id: string;
  userId: string | null;
  displayName: string | null;
  email: string | null;
  mobileNumber: string | null;
  roles: string[];
  status: 'active' | 'disabled' | 'invited';
  expiresAt: string | null;
}
export interface CustomerActivity {
  id: string;
  displayName: string;
  phone: string;
  email: string | null;
  bookingCount: number;
  visitCount: number;
  foodOrderCount: number;
  membership: {
    id: string;
    planName: string;
    status: Exclude<MembershipFilter, 'none'>;
    endsAt: string;
  } | null;
}
export interface WebhookEvent {
  id: string;
  provider: string;
  eventId: string;
  eventType: string;
  signatureValid: boolean;
  errorMessage: string | null;
  processedAt: string | null;
  createdAt: string;
}
export interface PlatformAuditEntry {
  id: string;
  organizationId: string;
  storeId: string | null;
  actorId: string;
  resourceId: string;
  action: string;
  requestId: string;
  createdAt: string;
}
interface Paging {
  page: number;
}
interface StoreRef {
  orgId: string;
  storeId: string;
}
interface NotificationRef {
  orgId: string;
  storeId?: string;
}
const orgPath = (orgId: string) =>
  `/organizations/${encodeURIComponent(orgId)}`;
const storePath = ({ orgId, storeId }: StoreRef) =>
  `${orgPath(orgId)}/stores/${encodeURIComponent(storeId)}`;
const notificationPath = ({ orgId, storeId }: NotificationRef) =>
  `${storeId ? storePath({ orgId, storeId }) : orgPath(orgId)}/notifications`;
const platform = (path: string) => ({
  url: `/super-admin${path}`,
  tenantScope: 'none' as const,
});
const storeTag = (id: string) => ({ type: 'PlatformStore' as const, id });
const orgNotificationTag = (id: string) => ({
  type: 'PlatformNotifications' as const,
  id,
});

export const platformApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    platformOverview: build.query<Overview, void>({
      query: () => platform('/overview'),
      providesTags: ['PlatformOrganizations'],
    }),
    platformOrganizations: build.query<
      Page<Organization>,
      Paging & { search?: string; status?: OrganizationStatus }
    >({
      query: (params) => ({ ...platform('/organizations'), params }),
      providesTags: ['PlatformOrganizations'],
    }),
    platformOrganization: build.query<OrganizationDetail, string>({
      query: (id) => platform(orgPath(id)),
      providesTags: ['PlatformOrganizations'],
    }),
    setPlatformOrganizationStatus: build.mutation<
      Organization,
      { orgId: string; status: OrganizationStatus }
    >({
      query: ({ orgId, status }) => ({
        ...platform(`${orgPath(orgId)}/status`),
        method: 'PUT',
        data: { status },
      }),
      invalidatesTags: (_, error) =>
        error ? [] : ['PlatformOrganizations', 'PlatformAudit'],
    }),
    platformStores: build.query<Page<StoreSummary>, Paging & { orgId: string }>(
      {
        query: ({ orgId, ...params }) => ({
          ...platform(`${orgPath(orgId)}/stores`),
          params,
        }),
        providesTags: (_, __, { orgId }) => [storeTag(orgId)],
      },
    ),
    platformStore: build.query<StoreDetail, StoreRef>({
      query: (ref) => platform(storePath(ref)),
      providesTags: (_, __, { orgId, storeId }) => [
        storeTag(storeId),
        orgNotificationTag(orgId),
        'PlatformOrganizations',
      ],
    }),
    setPlatformStoreStatus: build.mutation<
      Omit<StoreSummary, 'featureFlags'>,
      StoreRef & { status: StoreSummary['status'] }
    >({
      query: ({ status, ...ref }) => ({
        ...platform(`${storePath(ref)}/status`),
        method: 'PUT',
        data: { status },
      }),
      invalidatesTags: (_, error, { orgId, storeId }) =>
        error
          ? []
          : [storeTag(orgId), storeTag(storeId), 'PlatformOrganizations', 'PlatformAudit'],
    }),
    platformEmployees: build.query<Page<Employee>, Paging & StoreRef>({
      query: ({ orgId, storeId, ...params }) => ({
        ...platform(`${storePath({ orgId, storeId })}/employees`),
        params,
      }),
    }),
    platformCustomers: build.query<
      Page<CustomerActivity>,
      Paging & StoreRef & { search?: string; membership?: MembershipFilter }
    >({
      query: ({ orgId, storeId, ...params }) => ({
        ...platform(`${storePath({ orgId, storeId })}/customers`),
        params,
      }),
    }),
    setPlatformStoreFlags: build.mutation<
      { flags: StoreFeature[] },
      StoreRef & { flags: Pick<StoreFeature, 'key' | 'enabled'>[] }
    >({
      query: ({ flags, ...ref }) => ({
        ...platform(`${storePath(ref)}/feature-flags`),
        method: 'PUT',
        data: { flags },
      }),
      invalidatesTags: (_, error, { orgId, storeId }) =>
        error
          ? []
          : [
              storeTag(orgId),
              storeTag(storeId),
              { type: 'StoreFeatures', id: storeId },
              'PlatformAudit',
            ],
    }),
    platformOrganizationNotifications: build.query<NotificationConfig, string>({
      query: (orgId) => platform(notificationPath({ orgId })),
      providesTags: (_, __, orgId) => [
        orgNotificationTag(orgId),
        'PlatformOrganizations',
      ],
    }),
    setPlatformNotifications: build.mutation<
      NotificationConfig,
      NotificationRef & {
        data: NotificationInput | { inheritOrgDefault: true };
      }
    >({
      query: ({ data, ...ref }) => ({
        ...platform(notificationPath(ref)),
        method: 'PUT',
        data,
      }),
      invalidatesTags: (_, error, { orgId, storeId }) =>
        error
          ? []
          : [
              storeId ? storeTag(storeId) : orgNotificationTag(orgId),
              'PlatformAudit',
            ],
    }),
    platformWebhooks: build.query<Page<WebhookEvent>, Paging>({
      query: (params) => ({ ...platform('/monitoring/webhooks'), params }),
    }),
    platformAudit: build.query<Page<PlatformAuditEntry>, Paging>({
      query: (params) => ({ ...platform('/audit-logs'), params }),
      providesTags: ['PlatformAudit'],
    }),
  }),
});
