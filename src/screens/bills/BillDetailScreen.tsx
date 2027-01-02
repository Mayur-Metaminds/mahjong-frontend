import { Navigate, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button, PageHeader, PageSkeleton } from "@/components";
import { useTenantAccess } from "@/modules/access/hooks/useTenantAccess";
import { BillDetails } from "@/modules/bills/BillDetails";
import { billsApi } from "@/modules/bills/billsApi";
import { useStorePath } from "@/modules/session/storePath";

export default function BillDetailScreen() {
  const { billId = "", bookingId } = useParams();
  const navigate = useNavigate();
  const access = useTenantAccess();
  const path = useStorePath();
  const allowed = !!access.storeId && access.allows("read", "Booking", "store");
  const query = billsApi.useBillQuery(
    {
      ...access.scope,
      storeId: access.storeId ?? "",
      ...(bookingId ? { bookingId } : { billId }),
    },
    { skip: !allowed, refetchOnFocus: true, refetchOnMountOrArgChange: true },
  );
  if (query.currentData && bookingId)
    return <Navigate replace to={path(`bills/${query.currentData.id}`)} />;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Customer bill"
        actions={
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => navigate(path("bills"))}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to bills
          </Button>
        }
      />
      {query.currentData ? (
        <BillDetails bill={query.currentData} />
      ) : access.loading || query.isFetching ? (
        <PageSkeleton />
      ) : (
        <p role="status">
          {!allowed
            ? "You don’t have permission to view bills."
            : query.error &&
                "statusCode" in query.error &&
                query.error.statusCode === 404
              ? "Customer bill not found."
              : "Could not load this bill."}
        </p>
      )}
    </div>
  );
}
