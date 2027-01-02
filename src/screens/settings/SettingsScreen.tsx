import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAppSelector } from '@/app/hooks';
import {
  Button,
  Card,
  FormField,
  Input,
  PageHeader,
  Tabs,
  type TabOption,
} from '@/components';
import { normalizeApiError } from '@/lib/http/axiosClient';
import { changeAccountPassword } from '@/modules/session/sessionApi';
import { TaxRulesPanel } from '@/modules/taxes/TaxRulesPanel';
import { StoreBookingPolicyPanel } from './StoreBookingPolicyPanel';
import { StoreSettings } from './StoreSettings';
import { useStorePath } from '@/modules/session/storePath';

type SettingsTab = 'stores' | 'booking-policy' | 'tax-rules' | 'account';

const settingsTabs: TabOption<SettingsTab>[] = [
  { id: 'stores', label: 'Stores' },
  { id: 'booking-policy', label: 'Booking Policy' },
  { id: 'tax-rules', label: 'Tax Rules' },
  { id: 'account', label: 'Account' },
];

export default function SettingsScreen() {
  const { sessionId, organizationId, storeId, authorizedStores } =
    useAppSelector((state) => state.session);
  const [activeTab, setActiveTab] = useState<SettingsTab>('stores');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const store = authorizedStores.find(({ id }) => id === storeId);
  const path = useStorePath();
  if (!sessionId || !organizationId) return null;

  const handlePasswordSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (changingPassword) return;
    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    setChangingPassword(true);
    try {
      await changeAccountPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated');
    } catch (error) {
      toast.error(normalizeApiError(error).message);
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <Tabs
        options={settingsTabs}
        value={activeTab}
        onChange={setActiveTab}
        rightSlot={
          <Link
            to={path('settings/notifications')}
            className="typo-label text-[var(--color-primary)] underline"
          >
            Notifications
          </Link>
        }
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

      {activeTab === 'account' && (
        <div className="space-y-6">
          <PageHeader
            title="Account Password"
            subtitle="Optional: change your sign-in password at any time."
          />
          <Card className="max-w-lg">
            <form
              className="space-y-4"
              onSubmit={(event) => void handlePasswordSubmit(event)}
            >
              <FormField label="Current Password" required>
                <Input
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  required
                  maxLength={72}
                />
              </FormField>
              <FormField label="New Password" required>
                <Input
                  type="password"
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  required
                  minLength={8}
                  maxLength={72}
                />
              </FormField>
              <FormField label="Confirm New Password" required>
                <Input
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                  minLength={8}
                  maxLength={72}
                />
              </FormField>
              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={changingPassword}>
                  {changingPassword ? 'Updating…' : 'Change Password'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
