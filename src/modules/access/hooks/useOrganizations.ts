import { useConfirmation } from '@/lib/confirmation';
import { useState } from "react";
import toast from "react-hot-toast";
import { useAppSelector } from "@/app/hooks";
import { organizationsApi } from "../api/organizationsApi";

export function useOrganizations(loadInvitations = true) {
  const confirm = useConfirmation();
  const { sessionId, platformPermissions } = useAppSelector((s) => s.session);
  const canRecover = platformPermissions.includes("recoverOwner:Organization");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<"invite" | "recover" | null>(null);
  const query = organizationsApi.useInvitationsQuery(
    { sessionId: sessionId ?? "", page },
    { skip: !sessionId || !loadInvitations },
  );
  const [invite, sending] = organizationsApi.useInviteOwnerMutation();
  const [change, changing] = organizationsApi.useChangeInvitationMutation();
  const [recover, recovering] = organizationsApi.useRecoverOwnerMutation();

  return {
    page,
    setPage,
    modal,
    setModal,
    query,
    canRecover,
    canInvite: platformPermissions.includes('create:Organization'),
    busy: sending.isLoading || changing.isLoading || recovering.isLoading,
    async submit(form: FormData) {
      try {
        if (modal === "invite") {
          await invite({
            name: String(form.get("name")).trim(),
            ownerEmail: String(form.get("email")).trim(),
          }).unwrap();
          setPage(1);
          toast.success("Owner invitation sent");
        } else {
          await recover({
            organizationId: String(form.get("organizationId")).trim(),
            replacementEmail: String(form.get("email")).trim(),
            verificationReason: String(form.get("reason")).trim(),
          }).unwrap();
          toast.success("Owner recovery link sent");
        }
        setModal(null);
      } catch (error) {
        toast.error(
          (error as { message?: string }).message ?? "The request failed",
        );
      }
    },
    async changeInvitation(id: string, action: "resend" | "cancel") {
      if (
        action === "cancel" &&
        !(await confirm({
          title: 'Cancel owner invitation',
          message: 'Cancel this owner invitation?',
          confirmLabel: 'Cancel invitation',
          danger: true,
        }))
      )
        return;
      try {
        await change({ id, action }).unwrap();
        toast.success(
          action === "resend" ? "Invitation resent" : "Invitation cancelled",
        );
      } catch (error) {
        toast.error(
          (error as { message?: string }).message ?? "The request failed",
        );
      }
    },
  };
}
