import { CATEGORY_LABELS } from '../data/menu';
import type {
  Cart,
  GroupedTallyItem,
  MenuCategory,
  MenuItem,
  OrderItem,
  PersonOrder,
} from '../types';

export const CATEGORY_ORDER: MenuCategory[] = ['pain-sucre', 'pain-sale', 'jus'];

export function formatFCFA(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} F`;
}

export function getOrderTotal(items: OrderItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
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

/** Libellé court sans le préfixe de catégorie. */
export function shortLabel(label: string): string {
  return label.replace(/^Pain (sucré|salé) · /, '');
}

export function computeGroupedTally(orders: PersonOrder[]): GroupedTallyItem[] {
  const map = new Map<string, GroupedTallyItem>();

  for (const order of orders) {
    for (const item of order.items) {
      const key = `${item.menuItemId}::${item.unitPrice}`;
      const existing = map.get(key);
      if (existing) {
        existing.quantity += item.quantity;
        existing.subtotal += item.unitPrice * item.quantity;
        const buyer = existing.buyers.find((b) => b.name === order.personName);
        if (buyer) buyer.quantity += item.quantity;
        else existing.buyers.push({ name: order.personName, quantity: item.quantity });
      } else {
        map.set(key, {
          key,
          category: item.category,
          label: item.label,
          spicy: item.spicy,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          subtotal: item.unitPrice * item.quantity,
          buyers: [{ name: order.personName, quantity: item.quantity }],
        });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    const catDiff = CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
    if (catDiff !== 0) return catDiff;
    return a.label.localeCompare(b.label, 'fr');
  });
}

export function buildVendorText(title: string, orders: PersonOrder[]): string {
  const tally = computeGroupedTally(orders);
  const total = tally.reduce((s, i) => s + i.subtotal, 0);
  const lines = [`*${title.toUpperCase()}*`, ''];

  for (const cat of CATEGORY_ORDER) {
    const items = tally.filter((t) => t.category === cat);
    if (items.length === 0) continue;
    lines.push(`*${CATEGORY_LABELS[cat].toUpperCase()}*`);
    for (const item of items) {
      lines.push(`${item.quantity} × ${shortLabel(item.label)}`);
    }
    lines.push('');
  }

  lines.push(`*TOTAL : ${formatFCFA(total)}*`);
  return lines.join('\n');
}

export function buildPaymentsText(title: string, orders: PersonOrder[]): string {
  const total = orders.reduce((s, o) => s + getOrderTotal(o.items), 0);
  const paid = orders.filter((o) => o.paid).reduce((s, o) => s + getOrderTotal(o.items), 0);
  const lines = [`*${title}* · encaissé ${formatFCFA(paid)} / ${formatFCFA(total)}`, ''];
  for (const o of orders) {
    lines.push(
      `${o.paid ? '✅' : '⏳'} ${o.personName} : ${formatFCFA(getOrderTotal(o.items))}`,
    );
  }
  return lines.join('\n');
}
