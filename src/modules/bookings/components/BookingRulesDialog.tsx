import type { FormEvent } from 'react';
import toast from 'react-hot-toast';
import { Button, FormField, Input, Modal } from '@/components';
import type { StoreScope } from '@/modules/session/tenantApi';
import { storeSettingsApi } from '@/modules/tables/api/storeSettingsApi';

export function BookingRulesDialog({
  scope,
  editable,
  onClose,
}: {
  scope: StoreScope;
  editable: boolean;
  onClose: () => void;
}) {
  const query = storeSettingsApi.usePolicyQuery(scope);
  const [save, saving] = storeSettingsApi.useUpdateSettingsMutation();
  const policy = query.currentData;

  const saveRules = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!policy || !editable || saving.isLoading) return;
    const fields = new FormData(event.currentTarget);
    try {
      await save({
        scope,
        resource: 'policy',
        data: {
          holdTtlMinutes: policy.holdTtlMinutes,
          cancellationCutoffHours: Number(
            fields.get('cancellationCutoffHours'),
          ),
          maxBookingsPerUserPerDay: Number(
            fields.get('maxBookingsPerUserPerDay'),
          ),
        },
      }).unwrap();
      toast.success('Booking rules saved');
      onClose();
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ??
          'Could not save booking rules',
      );
    }
  };

  return (
    <Modal open trapFocus title="Booking rules" onClose={onClose}>
      {query.isError ? (
        <div role="alert" className="space-y-2">
          <p>Could not load booking rules.</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : policy ? (
        <form className="space-y-4" onSubmit={(event) => void saveRules(event)}>
          <FormField label="Cancellation cutoff (hours)">
            <Input
              type="number"
              aria-label="Cancellation cutoff (hours)"
              name="cancellationCutoffHours"
              min={0}
              max={32767}
              required
              disabled={!editable}
              defaultValue={policy.cancellationCutoffHours}
            />
          </FormField>
          <FormField label="Max bookings per user per day">
            <Input
              type="number"
              aria-label="Max bookings per user per day"
              name="maxBookingsPerUserPerDay"
              min={1}
              max={32767}
              required
              disabled={!editable}
              defaultValue={policy.maxBookingsPerUserPerDay}
            />
          </FormField>
          {editable && (
            <Button type="submit" disabled={saving.isLoading}>
              Save rules
            </Button>
          )}
        </form>
      ) : (
        <p role="status">Loading booking rules…</p>
      )}
    </Modal>
  );
}
