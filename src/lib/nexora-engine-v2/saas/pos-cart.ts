/** Integer-cent arithmetic shared by tests and the canonical browser runtime. */
export function cartSubtotal(price: number, quantity: number): number | null {
  if (!Number.isFinite(price) || price < 0 || !Number.isSafeInteger(quantity) || quantity < 1) return null;
  const cents = Math.round(price * 100), total = cents * quantity;
  return Number.isSafeInteger(cents) && Number.isSafeInteger(total) ? total / 100 : null;
}

export const CART_MATH = `var cartSubtotal=${cartSubtotal.toString()};`;