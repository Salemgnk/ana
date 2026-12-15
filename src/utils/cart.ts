import type { Cart, MenuItem, OrderItem } from '../types';

export function changeQty(cart: Cart, id: string, delta: number): Cart {
  const { [id]: current = 0, ...rest } = cart;
  const next = Math.min(50, Math.max(0, current + delta)); // 50 : limite côté base
  return next === 0 ? rest : { ...cart, [id]: next };
}

export function cartLines(cart: Cart) {
  return Object.entries(cart)
    .filter(([, q]) => q > 0)
    .map(([menuItemId, quantity]) => ({ menuItemId, quantity }));
}

export function cartSummary(menu: MenuItem[], cart: Cart) {
  let total = 0;
  let count = 0;
  for (const item of menu) {
    const q = cart[item.id] ?? 0;
    total += q * item.price;
    count += q;
  }
  return { total, count };
}

/** Rouvre une commande dans le panier ; `missing` liste les articles épuisés ou retirés du menu. */
export function cartFromOrder(menu: MenuItem[], items: OrderItem[]) {
  const orderable = new Set(menu.filter((m) => m.available).map((m) => m.id));
  const cart: Cart = {};
  const missing: string[] = [];
  for (const item of items) {
    if (orderable.has(item.menuItemId)) cart[item.menuItemId] = item.quantity;
    else missing.push(item.label);
  }
  return { cart, missing };
}
