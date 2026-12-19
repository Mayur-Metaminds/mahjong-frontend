import type {
  FoodMenuItemRecord,
  FoodOrderRecord,
} from '@/modules/food/api/foodApi';

export type {
  FoodCategoryRecord,
  FoodPaymentMethod,
} from '@/modules/food/api/foodApi';
export type FoodPaymentStatus =
  'Paid' | 'To Be Paid' | 'Partially paid' | 'Refunded';

export function toFoodMenuItem(item: FoodMenuItemRecord) {
  return {
    id: item.id,
    categoryId: item.categoryId,
    category: item.categoryName,
    categoryActive: item.categoryActive,
    name: item.name,
    description: item.description ?? '',
    amountMinorUnits: item.amountMinorUnits,
    amountInr: item.amountMinorUnits / 100,
    isAvailable: item.isAvailable,
    dietaryTags: item.dietaryTags ?? [],
  };
}

export type FoodMenuItem = ReturnType<typeof toFoodMenuItem>;

export interface FoodOrderItem {
  menuItemId: string;
  name: string;
  dietaryTags: string[];
  addOns: Array<{
    name: string;
    priceMinorUnits: number;
  }>;
  baseUnitPriceInr: number;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
}

export function toFoodOrder(order: FoodOrderRecord) {
  const statusLabels: Record<
    FoodOrderRecord['paymentStatus'],
    FoodPaymentStatus
  > = {
    paid: 'Paid',
    to_be_paid: 'To Be Paid',
    partially_paid: 'Partially paid',
    refunded: 'Refunded',
  };
  const payments = order.payments ?? [];
  const captured = payments.filter(
    (row) => row.direction === 'payment' && row.status === 'successful',
  );
  const paymentSummary =
    captured.length > 1
      ? captured
          .map((part) => `${part.method} ₹${part.amountMinorUnits / 100}`)
          .join(' + ')
      : (captured[0]?.method ?? order.paymentMethod ?? '—');

  return {
    ...order,
    paymentStatus: statusLabels[order.paymentStatus],
    totalAmountInr: order.totalAmountMinorUnits / 100,
    payments,
    paymentSummary,
    // items: order.items.map((item) => ({
    //   menuItemId: item.menuItemId,
    //   name: item.itemName,
    //   dietaryTags: item.dietaryTags ?? [],
    //   addOns: item.addOns ?? [],
    //   baseUnitPriceInr:
    //   (item.unitPriceMinorUnits - addOnTotalMinorUnits) / 100,
    //   unitPriceInr: item.unitPriceMinorUnits / 100,
    //   quantity: item.quantity,
    //   lineTotalInr: item.lineTotalMinorUnits / 100,
    // })),
    items: order.items.map((item) => {
  const addOns = item.addOns ?? [];

  const addOnTotalMinorUnits = addOns.reduce(
    (total, addOn) => total + addOn.priceMinorUnits,
    0,
  );

  return {
    menuItemId: item.menuItemId,
    name: item.itemName,
    dietaryTags: item.dietaryTags ?? [],
    addOns,
    baseUnitPriceInr:
      (item.unitPriceMinorUnits - addOnTotalMinorUnits) / 100,
    unitPriceInr: item.unitPriceMinorUnits / 100,
    quantity: item.quantity,
    lineTotalInr: item.lineTotalMinorUnits / 100,
  };
}),
  };
}

export type FoodOrder = ReturnType<typeof toFoodOrder>;
