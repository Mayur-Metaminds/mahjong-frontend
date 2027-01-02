import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import { Memberships } from '@/modules/customers/components/Memberships';

export default function MembershipsScreen() {
  const access = useTenantAccess();
  if (!access.allows('read', 'Membership', 'organization'))
    return <p>Organization membership access is required.</p>;
  return (
    <Memberships
      key={`${access.scope.sessionId}:${access.scope.organizationId}`}
      scope={access.scope}
      storeId={access.storeId ?? undefined}
      create={access.allows('create', 'Membership', 'organization')}
      edit={access.allows('update', 'Membership', 'organization')}
    />
  );
}
