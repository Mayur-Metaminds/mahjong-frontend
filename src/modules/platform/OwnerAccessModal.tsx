import { Button, FormField, Input, Modal } from '@/components';
import type { useOrganizations } from '@/modules/access/hooks/useOrganizations';

export function OwnerAccessModal({
  vm,
  organizationId,
}: {
  vm: ReturnType<typeof useOrganizations>;
  organizationId?: string;
}) {
  return (
    <Modal
      open={!!vm.modal}
      onClose={() => vm.setModal(null)}
      title={
        vm.modal === 'recover'
          ? 'Recover owner access'
          : 'Invite organization owner'
      }
    >
      <form
        key={vm.modal}
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!vm.busy) void vm.submit(new FormData(event.currentTarget));
        }}
      >
        {vm.modal === 'invite' ? (
          <FormField label="Organization name" required>
            <Input
              aria-label="Organization name"
              name="name"
              required
              maxLength={120}
            />
          </FormField>
        ) : (
          <FormField label="Verified organization ID" required>
            <Input
              aria-label="Verified organization ID"
              name="organizationId"
              required
              defaultValue={organizationId}
              readOnly={!!organizationId}
            />
          </FormField>
        )}
        <FormField
          label={vm.modal === 'invite' ? 'Owner email' : 'Replacement email'}
          required
        >
          <Input
            aria-label={
              vm.modal === 'invite' ? 'Owner email' : 'Replacement email'
            }
            type="email"
            name="email"
            required
            maxLength={254}
          />
        </FormField>
        {vm.modal === 'recover' && (
          <FormField label="Independent verification reference" required>
            <Input
              aria-label="Independent verification reference"
              name="reason"
              required
              minLength={12}
              maxLength={500}
            />
          </FormField>
        )}
        <Button type="submit" disabled={vm.busy}>
          Send link
        </Button>
      </form>
    </Modal>
  );
}
