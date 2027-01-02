import toast from "react-hot-toast";
import { Button, Card } from "@/components";
import { formatPrice } from "@/lib/formatPrice";
import { formatStoreDateTime } from "@/lib/formatTime";
import { useSubmissionKey } from "@/lib/http/submissionKey";
import { foodApi } from "@/modules/food/api/foodApi";
import { useFoodScope } from "@/modules/food/hooks/useFoodScope";
import { useStoreFeatures } from "@/modules/session/useStoreFeatures";

export function UnlinkedFoodOrders({
  bookingId,
  timeZone,
}: {
  bookingId: string;
  timeZone?: string;
}) {
  const { scope, ready, allows } = useFoodScope();
  const foodEnabled = useStoreFeatures().enabled("food_pos_enabled");
  const allowed =
    foodEnabled &&
    ready &&
    allows("read", "FoodOrder") &&
    allows("update", "FoodOrder", "bookingId");
  const orders = foodApi.useLinkableFoodOrdersQuery(
    { ...scope, bookingId },
    { skip: !allowed, refetchOnFocus: true, refetchOnMountOrArgChange: true },
  );
  const [link, linking] = foodApi.useLinkFoodOrderMutation();
  const key = useSubmissionKey();

  async function addOrder(id: string) {
    const request = { scope, id, bookingId };
    try {
      await link({ ...request, key: key.for(request) }).unwrap();
      key.clear();
      toast.success("Food order added to bill");
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ??
          "Could not link the food order",
      );
    }
  }

  if (!allowed || !orders.currentData?.length) {
    return orders.isError ? (
      <p role="status" className="typo-caption">
        Could not check for unlinked food orders.
      </p>
    ) : null;
  }
  return (
    <Card className="space-y-3">
      <h2 className="typo-h3">Unlinked food orders</h2>
      <ul className="divide-y divide-[var(--border-default)]">
        {orders.currentData.map((order) => (
          <li
            key={order.id}
            className="flex flex-wrap items-center justify-between gap-2 py-2"
          >
            <div>
              <p className="text-sm font-medium">
                {order.orderRef ?? "Food order"}
              </p>
              <p className="typo-caption">
                {[
                  order.createdAt &&
                    (timeZone
                      ? formatStoreDateTime(order.createdAt, timeZone).replace(
                          "T",
                          " ",
                        )
                      : new Date(order.createdAt).toLocaleString("en-IN")),
                  order.totalAmountMinorUnits !== undefined &&
                    formatPrice(order.totalAmountMinorUnits),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={linking.isLoading}
              onClick={() => void addOrder(order.id)}
            >
              Add to bill
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
