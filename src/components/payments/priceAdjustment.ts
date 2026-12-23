export type PriceAdjustment = {
  customPriceMinorUnits?: number;
  discountType?: 'flat' | 'percent';
  discountValue?: number;
  discountReason?: string;
};

export type PriceDraft = {
  price?: string;
  discountType?: PriceAdjustment['discountType'];
  discountValue?: string;
  discountReason?: string;
};

export type PricePreview = {
  baseAmountMinorUnits: number;
  discountAmountMinorUnits: number;
  taxAmountMinorUnits: number;
  totalAmountMinorUnits: number;
};

function minorUnits(value: string) {
  const [rupees, paise = ''] = value.trim().split('.');
  const amount = Number(rupees + paise.padEnd(2, '0'));
  return /^\d+(\.\d{1,2})?$/.test(value.trim()) &&
    Number.isSafeInteger(amount) && amount <= Math.floor(Number.MAX_SAFE_INTEGER / 4)
    ? amount : undefined;
}

export function priceAdjustment(draft: PriceDraft): PriceAdjustment | null {
  const price = draft.price === undefined ? undefined : minorUnits(draft.price);
  const value = (draft.discountValue ?? '').trim();
  const hasDiscountValue = value.length > 0;
  const discount = !hasDiscountValue
    ? undefined
    : draft.discountType === 'percent'
      ? (/^\d{1,3}$/.test(value) && Number(value) <= 100 ? Number(value) : undefined)
      : minorUnits(value);
  if (
    (draft.price !== undefined && price === undefined) ||
    (draft.discountType && hasDiscountValue && discount === undefined)
  ) {
    return null;
  }
  return {
    ...(price !== undefined && { customPriceMinorUnits: price }),
    ...(draft.discountType &&
      discount !== undefined && {
        discountType: draft.discountType,
        discountValue: discount,
        ...(draft.discountReason?.trim() && {
          discountReason: draft.discountReason.trim(),
        }),
      }),
  };
}
