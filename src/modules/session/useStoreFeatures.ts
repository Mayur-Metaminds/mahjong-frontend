import { useAppSelector } from '@/app/hooks';
import { tenantApi, type StoreFeatureKey } from './tenantApi';

export function useStoreFeatures() {
  const { sessionId, organizationId, storeId, portalRole } = useAppSelector(
    (state) => state.session,
  );
  const features = tenantApi.useStoreFeaturesQuery(
    {
      sessionId: sessionId ?? '',
      organizationId: organizationId ?? '',
      storeId: storeId ?? '',
    },
    {
      skip:
        !sessionId || !organizationId || !storeId || portalRole !== 'tenant',
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
    },
  );
  return {
    ...features,
    enabled: (key: StoreFeatureKey) =>
      features.currentData?.flags.some(
        (flag) => flag.key === key && flag.enabled,
      ) ?? false,
  };
}
