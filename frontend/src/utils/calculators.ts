export interface CalculationItem {
  qty: number;
  unitPrice: number;
  discountType: 'PERCENTAGE' | 'FIXED' | 'NONE';
  discountValue: number;
}

export interface CalculationResult {
  items: {
    subtotal: number;
    discount: number;
    subtotalAfterDiscount: number;
  }[];
  subtotal: number; // Sum of items' subtotalAfterDiscount
  globalDiscount: number;
  grandTotal: number;
}

/**
 * Calculates itemized subtotals, item-level discounts, global discounts, and grand totals.
 * Uses integer math (rounding) to prevent JS floating-point issues.
 */
export function calculateQuotation(
  items: CalculationItem[],
  globalDiscountType: 'PERCENTAGE' | 'FIXED' | 'NONE',
  globalDiscountValue: number
): CalculationResult {
  const calculatedItems = items.map((item) => {
    // subtotal in raw cents/integers
    const qty = Math.max(0, item.qty);
    const unitPrice = Math.max(0, item.unitPrice);
    const itemSubtotal = qty * unitPrice;

    let discount = 0;
    if (item.discountType === 'PERCENTAGE') {
      discount = Math.round(itemSubtotal * (Math.max(0, item.discountValue) / 100));
    } else if (item.discountType === 'FIXED') {
      discount = Math.max(0, item.discountValue);
    }

    // Discount cannot exceed the subtotal
    discount = Math.min(itemSubtotal, discount);
    const subtotalAfterDiscount = itemSubtotal - discount;

    return {
      subtotal: itemSubtotal,
      discount,
      subtotalAfterDiscount,
    };
  });

  const subtotal = calculatedItems.reduce((acc, cur) => acc + cur.subtotalAfterDiscount, 0);

  let globalDiscount = 0;
  if (globalDiscountType === 'PERCENTAGE') {
    globalDiscount = Math.round(subtotal * (Math.max(0, globalDiscountValue) / 100));
  } else if (globalDiscountType === 'FIXED') {
    globalDiscount = Math.max(0, globalDiscountValue);
  }

  globalDiscount = Math.min(subtotal, globalDiscount);
  const grandTotal = subtotal - globalDiscount;

  return {
    items: calculatedItems,
    subtotal,
    globalDiscount,
    grandTotal,
  };
}
