import { useState } from 'react';
import toast from 'react-hot-toast';
import {
  Button,
  Dropdown,
  FormField,
  Input,
  Modal,
  PhoneInput,
  isValidTenDigitPhone,
} from '@/components';
import { useSubmissionKey } from '@/lib/http/submissionKey';
import type { Option } from '@/modules/bookings/api/bookingsApi';
import type { StoreScope } from '@/modules/session/tenantApi';
import { customersApi, type Customer } from '../api/customersApi';

function preferenceOptions(options: Option[], selected: string | null) {
  const current = options.find(({ id }) => id === selected);
  return [
    { label: 'Not set', value: '' },
    ...options
      .filter(({ isActive }) => isActive !== false)
      .map(({ id, name }) => ({ label: name, value: id })),
    ...(selected && (!current || current.isActive === false)
      ? [
          {
            label: current ? `${current.name} (inactive)` : 'Unavailable',
            value: selected,
          },
        ]
      : []),
  ];
}

export function CustomerProfileDialog({
  scope,
  customer: editing,
  initialName = '',
  initialPhone = '',
  formats,
  levels,
  saveLabel = 'Save Customer',
  onClose,
  onSaved,
}: {
  scope: StoreScope;
  customer?: Customer;
  initialName?: string;
  initialPhone?: string;
  formats?: Option[];
  levels?: Option[];
  saveLabel?: string;
  onClose: () => void;
  onSaved: (customer: Customer) => void;
}) {
  const [phoneInput, setPhoneInput] = useState(initialPhone);
  const [preferredFormatId, setPreferredFormatId] = useState(
    editing?.preferredFormatId ?? null,
  );
  const [skillLevelId, setSkillLevelId] = useState(
    editing?.skillLevelId ?? null,
  );
  const [create, creating] = customersApi.useCreateCustomerMutation();
  const [update, updating] = customersApi.useUpdateCustomerMutation();
  const busy = creating.isLoading || updating.isLoading;
  const key = useSubmissionKey();
  const close = () => {
    if (!busy) onClose();
  };

  const saveCustomer = async (form: FormData) => {
    const displayName = String(form.get('displayName')).trim();
    const email = String(form.get('email')).trim() || null;
    if (!displayName || busy) return;
    const preferences = {
      ...(preferredFormatId !== (editing?.preferredFormatId ?? null)
        ? { preferredFormatId }
        : {}),
      ...(skillLevelId !== (editing?.skillLevelId ?? null)
        ? { skillLevelId }
        : {}),
    };
    try {
      let saved: Customer;
      if (editing) {
        const data = {
          ...(displayName !== editing.displayName ? { displayName } : {}),
          ...(email !== editing.email ? { email } : {}),
          ...preferences,
        };
        saved = Object.keys(data).length
          ? await update({ scope, id: editing.id, data }).unwrap()
          : editing;
      } else {
        const phone = phoneInput.trim();
        if (!isValidTenDigitPhone(phone)) {
          toast.error('Enter a valid country code and 10-digit phone number');
          return;
        }
        const data = {
          displayName,
          phone,
          ...(email ? { email } : {}),
          ...preferences,
        };
        saved = await create({
          scope,
          data,
          key: key.for({ scope, data }),
        }).unwrap();
        key.clear();
      }
      toast.success('Customer saved');
      onSaved(saved);
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? 'Could not save customer',
      );
    }
  };

  return (
    <Modal
      open
      trapFocus
      onClose={close}
      title={editing ? 'Edit Customer' : 'Add Customer Details'}
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void saveCustomer(new FormData(event.currentTarget));
        }}
      >
        <FormField label="Customer Name" required>
          <Input
            name="displayName"
            defaultValue={editing?.displayName ?? initialName}
            data-autofocus
            disabled={busy}
            required
            maxLength={120}
          />
        </FormField>
        <FormField label="Phone" required={!editing}>
          <PhoneInput
            value={editing ? editing.phone : phoneInput}
            onChange={setPhoneInput}
            disabled={!!editing || busy}
          />
        </FormField>
        <FormField label="Email">
          <Input
            name="email"
            type="email"
            defaultValue={editing?.email ?? ''}
            disabled={busy}
          />
        </FormField>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Preferred Game Format">
            <Dropdown
              fullWidth
              ariaLabel="Preferred Game Format"
              value={preferredFormatId ?? ''}
              onChange={(value) => setPreferredFormatId(value || null)}
              options={preferenceOptions(formats ?? [], preferredFormatId)}
              disabled={!formats || busy}
            />
          </FormField>
          <FormField label="Difficulty Level">
            <Dropdown
              fullWidth
              ariaLabel="Difficulty Level"
              value={skillLevelId ?? ''}
              onChange={(value) => setSkillLevelId(value || null)}
              options={preferenceOptions(levels ?? [], skillLevelId)}
              disabled={!levels || busy}
            />
          </FormField>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={close}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {saveLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
