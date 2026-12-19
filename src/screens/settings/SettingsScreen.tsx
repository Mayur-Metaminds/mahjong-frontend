import { useState } from 'react';
import { useAppSelector } from '@/app/hooks';
import { Tabs, type TabOption } from '@/components';
import { TaxRulesPanel } from '@/modules/taxes/TaxRulesPanel';
import { StoreBookingPolicyPanel } from './StoreBookingPolicyPanel';
import { StoreSettings } from './StoreSettings';

type SettingsTab = 'stores' | 'booking-policy' | 'tax-rules';

const settingsTabs: TabOption<SettingsTab>[] = [
  { id: 'stores', label: 'Stores' },
  { id: 'booking-policy', label: 'Booking Policy' },
  { id: 'tax-rules', label: 'Tax Rules' },
];

export default function SettingsScreen() {
  const { sessionId, organizationId, storeId, authorizedStores } =
    useAppSelector((state) => state.session);
  const [activeTab, setActiveTab] = useState<SettingsTab>('stores');
  const store = authorizedStores.find(({ id }) => id === storeId);
  if (!sessionId || !organizationId) return null;

  return (
    <div className="space-y-6">
      <Tabs
        options={settingsTabs}
        value={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === 'stores' && (
        <StoreSettings
          key={organizationId}
          scope={{ sessionId, organizationId }}
          currentStoreId={storeId ?? undefined}
          subtitle={store?.name}
        />
      )}

      {activeTab === 'booking-policy' && (
        <StoreBookingPolicyPanel
          key={`${sessionId}:${organizationId}:${storeId}`}
          storeName={store?.name}
        />
      )}

      {activeTab === 'tax-rules' && (
        <TaxRulesPanel
          key={`${sessionId}:${organizationId}:${storeId}`}
          storeName={store?.name}
        />
      )}
    </div>
  );
}
