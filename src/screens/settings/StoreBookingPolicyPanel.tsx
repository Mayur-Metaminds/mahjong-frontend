import { useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import {
  Button,
  Card,
  FormField,
  Input,
  PageHeader,
  PageSkeleton,
} from '@/components';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import { storeSettingsApi } from '@/modules/tables/api/storeSettingsApi';

export function StoreBookingPolicyPanel({ storeName }: { storeName?: string }) {
  const access = useTenantAccess();
  const canRead =
    Boolean(access.storeId) && access.allows('read', 'BookingPolicy', 'store');
  const canUpdate =
    Boolean(access.storeId) && access.allows('update', 'BookingPolicy', 'store');
  const [savedNotice, setSavedNotice] = useState(false);

  const scope = access.storeId
    ? { ...access.scope, storeId: access.storeId }
    : null;

  const query = storeSettingsApi.usePolicyQuery(scope!, {
    skip: !access.enabled || !scope || !canRead,
  });
  const [save, saving] = storeSettingsApi.useUpdateSettingsMutation();
  const policy = query.currentData;

  if (!access.storeId) {
    return (
      <Card>
        Select a store from the top bar to configure its booking policy.
      </Card>
    );
  }

  if (!canRead) {
    return (
      <Card>
        Your account does not have permission to view booking policies for this
        store.
      </Card>
    );
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!scope || !policy || !canUpdate || saving.isLoading) return;
    const fields = new FormData(event.currentTarget);
    setSavedNotice(false);
    try {
      await save({
        scope,
        resource: 'policy',
        data: {
          maxBookingsPerUserPerDay: Number(
            fields.get('maxBookingsPerUserPerDay'),
          ),
          cancellationCutoffHours: Number(
            fields.get('cancellationCutoffHours'),
          ),
          holdTtlMinutes: Number(fields.get('holdTtlMinutes')),
        },
      }).unwrap();
      setSavedNotice(true);
      toast.success('Store booking policy saved');
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ??
          'Could not save store booking policy',
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Booking policy"
        subtitle={storeName ? `${storeName} • Per-user limits & hold rules` : 'Per-user limits & hold rules'}
      />
      {query.isError ? (
        <Card className="space-y-2">
          <p role="alert">Could not load store booking policy.</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </Card>
      ) : !policy ? (
        <PageSkeleton />
      ) : (
        <Card className="max-w-xl">
          <form
            key={`${access.storeId}:${policy.maxBookingsPerUserPerDay}:${policy.cancellationCutoffHours}:${policy.holdTtlMinutes}`}
            className="space-y-4"
            onSubmit={(event) => void handleSubmit(event)}
          >
            <FormField
              label="Max bookings per user per day"
              hint="Maximum active bookings a single customer can hold on the same date at this store."
              required
            >
              <Input
                type="number"
                aria-label="Max bookings per user per day"
                name="maxBookingsPerUserPerDay"
                min={1}
                max={32767}
                required
                disabled={!canUpdate}
                defaultValue={policy.maxBookingsPerUserPerDay}
              />
            </FormField>

            <FormField
              label="Cancellation cutoff (hours)"
              hint="Hours before session start when standard customer cancellation closes."
              required
            >
              <Input
                type="number"
                aria-label="Cancellation cutoff (hours)"
                name="cancellationCutoffHours"
                min={0}
                max={32767}
                required
                disabled={!canUpdate}
                defaultValue={policy.cancellationCutoffHours}
              />
            </FormField>

            <FormField
              label="Seat hold TTL (minutes)"
              hint="Maximum minutes a temporary seat hold stays reserved before expiring."
              required
            >
              <Input
                type="number"
                aria-label="Seat hold TTL (minutes)"
                name="holdTtlMinutes"
                min={1}
                max={32767}
                required
                disabled={!canUpdate}
                defaultValue={policy.holdTtlMinutes}
              />
            </FormField>

            <div className="flex items-center gap-3 pt-1">
              {canUpdate && (
                <Button type="submit" disabled={saving.isLoading}>
                  {saving.isLoading ? 'Saving…' : 'Save booking policy'}
                </Button>
              )}
              {savedNotice && (
                <span className="text-xs text-[var(--color-success)]">
                  Saved
                </span>
              )}
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
