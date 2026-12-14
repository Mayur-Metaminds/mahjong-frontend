import type {
  FoodMenuItemRecord,
  FoodOrderRecord,
} from '@/modules/food/api/foodApi';

export type {
  FoodCategoryRecord,
  FoodPaymentMethod,
} from '@/modules/food/api/foodApi';
export type FoodPaymentStatus = 'Paid' | 'To Be Paid';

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
  };
}

export type FoodMenuItem = ReturnType<typeof toFoodMenuItem>;

export interface FoodOrderItem {
  menuItemId: string;
  name: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
}

export function toFoodOrder(order: FoodOrderRecord) {
  const paymentStatus: FoodPaymentStatus =
    order.paymentStatus === 'paid' ? 'Paid' : 'To Be Paid';
  return {
    ...order,
    paymentStatus,
    totalAmountInr: order.totalAmountMinorUnits / 100,
    items: order.items.map((item) => ({
      menuItemId: item.menuItemId,
      name: item.itemName,
      unitPriceInr: item.unitPriceMinorUnits / 100,
      quantity: item.quantity,
      lineTotalInr: item.lineTotalMinorUnits / 100,
    })),
  };
}

export type FoodOrder = ReturnType<typeof toFoodOrder>;
