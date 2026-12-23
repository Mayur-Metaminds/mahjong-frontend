import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Button,
  FormField,
  Input,
  Modal,
  isValidTenDigitPhone,
} from '@/components';
import { CustomerPhoneAutocomplete } from '@/components/forms/CustomerPhoneAutocomplete';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import {
  customersApi,
  type Customer,
} from '@/modules/customers/api/customersApi';
import { CustomerProfileDialog } from '@/modules/customers/components/CustomerProfileDialog';
import type { StoreScope } from '@/modules/session/tenantApi';
import { bookingsApi, type Option } from '../api/bookingsApi';

export type SeatedPlayer = {
  bookingId: string;
  seatId: string;
  playerName: string;
  playerPhone?: string | null;
  position: string;
};

export default function SeatedPlayerDialog({
  scope,
  player,
  formats,
  levels,
  onClose,
}: {
  scope: StoreScope;
  player: SeatedPlayer;
  formats: Option[];
  levels: Option[];
  onClose: () => void;
}) {
  const access = useTenantAccess();
  const canRead = access.allows('read', 'CustomerProfile', 'store');
  const canCreate = access.allows('create', 'CustomerProfile', 'store');
  const [name, setName] = useState(player.playerName);
  const originalPhone = player.playerPhone ?? '';
  const [phone, setPhone] = useState(originalPhone);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [lookup, lookingUp] = customersApi.useLazyCustomersQuery();
  const [save, saving] = bookingsApi.useUpdateSeatPlayerMutation();
  const lookupVersion = useRef(0);

  const selectCustomer = (match: Customer) => {
    lookupVersion.current += 1;
    setCustomer(match);
    setPhone(match.phone);
    setName(match.displayName);
  };
  const findCustomer = async (nextPhone: string) => {
    const version = ++lookupVersion.current;
    try {
      const { items } = await lookup({
        ...scope,
        phone: nextPhone,
        page: 1,
      }).unwrap();
      if (version !== lookupVersion.current) return;
      if (items.length === 1) selectCustomer(items[0]);
      else if (!items.length && canCreate) setAddingCustomer(true);
      else if (!items.length) toast.error('No customer found for this number');
      else
        toast.error('Select the correct customer from the phone suggestions');
    } catch (error) {
      if (version === lookupVersion.current)
        toast.error(
          (error as { message?: string }).message ?? 'Customer lookup failed',
        );
    }
  };
  const close = () => {
    if (saving.isLoading) return;
    lookupVersion.current += 1;
    onClose();
  };
  const canSave =
    !!name.trim() &&
    !saving.isLoading &&
    !lookingUp.isFetching &&
    (!phone || phone === originalPhone || !!customer);

  const savePlayer = async (draftName: string, customerProfileId?: string) => {
    const playerName = draftName.trim();
    if (saving.isLoading || !playerName) return;
    try {
      await save({
        scope,
        bookingId: player.bookingId,
        seatId: player.seatId,
        data: {
          playerName,
          ...(customerProfileId && { customerProfileId }),
        },
      }).unwrap();
      toast.success('Seated player updated');
      onClose();
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ??
          'Could not update seated player',
      );
    }
  };

  if (addingCustomer) {
    return (
      <CustomerProfileDialog
        scope={scope}
        initialName={name}
        initialPhone={phone}
        formats={formats}
        levels={levels}
        saveLabel="Save customer and player"
        onClose={() => setAddingCustomer(false)}
        onSaved={(created) => {
          selectCustomer(created);
          setAddingCustomer(false);
          void savePlayer(created.displayName, created.id);
        }}
      />
    );
  }

  return (
    <Modal
      open
      trapFocus
      onClose={close}
      title={`Edit player · ${player.position.toUpperCase()}`}
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSave) void savePlayer(name, customer?.id);
        }}
      >
        <FormField label="Player name" required>
          <Input
            data-autofocus
            aria-label="Player name"
            required
            maxLength={120}
            disabled={saving.isLoading}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </FormField>
        {canRead && (
          <FormField
            label="Phone number"
            hint="Enter a different number to change the customer linked to this seat."
          >
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <CustomerPhoneAutocomplete
                  scope={scope}
                  ready
                  value={phone}
                  disabled={saving.isLoading}
                  selectedCustomerId={customer?.id}
                  onChange={(next) => {
                    lookupVersion.current += 1;
                    setPhone(next);
                    setCustomer(null);
                    if (next !== originalPhone && isValidTenDigitPhone(next))
                      void findCustomer(next);
                  }}
                  onSelectCustomer={selectCustomer}
                />
              </div>
              {canCreate &&
                !customer &&
                (!phone || phone !== originalPhone) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={lookingUp.isFetching || saving.isLoading}
                    onClick={() => {
                      if (isValidTenDigitPhone(phone)) void findCustomer(phone);
                      else setAddingCustomer(true);
                    }}
                  >
                    Add customer
                  </Button>
                )}
            </div>
            {lookingUp.isFetching && (
              <p role="status" className="typo-caption">
                Looking up customer…
              </p>
            )}
            {customer && (
              <p className="typo-caption">Selected {customer.displayName}</p>
            )}
          </FormField>
        )}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={close}
            disabled={saving.isLoading}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={!canSave}>
            Save player
          </Button>
        </div>
      </form>
    </Modal>
  );
}
