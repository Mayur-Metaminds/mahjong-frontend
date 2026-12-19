import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import { bookingsApi } from '../api/bookingsApi';

export function useCustomDaySlots(date: string) {
  const access = useTenantAccess();
  const scope = { ...access.scope, storeId: access.storeId ?? '' };
  const query = bookingsApi.useCustomWindowsQuery({ ...scope, date }, {
    skip: !access.enabled || !scope.storeId || !date || !access.allows('read', 'Table', 'store'),
    refetchOnMountOrArgChange: true,
    pollingInterval: 10_000,
  });
  return (query.currentData ?? []).map((slot) => ({
    ...slot, key: `${slot.customStartTime}-${slot.customEndTime}`,
  }));
}
