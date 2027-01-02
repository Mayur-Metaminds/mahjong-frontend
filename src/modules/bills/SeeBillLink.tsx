import { Link } from "react-router-dom";
import { useStorePath } from "@/modules/session/storePath";

export function SeeBillLink({ bookingId }: { bookingId: string }) {
  const path = useStorePath();
  return (
    <Link
      to={path(`bills/booking/${bookingId}`)}
      className="inline-flex h-8 items-center whitespace-nowrap rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-xs font-medium hover:bg-[var(--bg-muted)]"
    >
      See Bill
    </Link>
  );
}
