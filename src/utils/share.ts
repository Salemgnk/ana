import { CATEGORY_LABELS } from '../data/menu';
import type {
  GroupedTallyItem,
  MenuCategory,
  OrderItem,
  PersonOrder,
} from '../types';

export function formatFCFA(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} F`;
}

export function getOrderTotal(items: OrderItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
}

const CATEGORY_ORDER: MenuCategory[] = ['pain-sucre', 'pain-sale', 'jus'];

export function computeGroupedTally(orders: PersonOrder[]): GroupedTallyItem[] {
  const map = new Map<string, GroupedTallyItem>();

  for (const order of orders) {
    for (const item of order.items) {
      const key = `${item.menuItemId}::${item.unitPrice}::${item.label}`;
      const existing = map.get(key);
      if (existing) {
        existing.quantity += item.quantity;
        existing.subtotal += item.unitPrice * item.quantity;
        const buyer = existing.buyers.find((b) => b.name === order.personName);
        if (buyer) {
          buyer.quantity += item.quantity;
        } else {
          existing.buyers.push({ name: order.personName, quantity: item.quantity });
        }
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
    const catDiff =
      CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
    if (catDiff !== 0) return catDiff;
    return a.label.localeCompare(b.label, 'fr');
  });
}

export function buildVendorWhatsAppText(
  sessionTitle: string,
  orders: PersonOrder[],
): string {
  const tally = computeGroupedTally(orders);
  const grandTotal = tally.reduce((s, item) => s + item.subtotal, 0);
  const lines: string[] = [
    `📋 *${sessionTitle.toUpperCase()}*`,
    `👥 ${orders.length} personne${orders.length > 1 ? 's' : ''} · Total : *${formatFCFA(grandTotal)}*`,
    '',
  ];

  const emojiByCategory: Record<MenuCategory, string> = {
    'pain-sucre': '🥐',
    'pain-sale': '🥖',
    jus: '🥤',
  };

  for (const cat of CATEGORY_ORDER) {
    const catItems = tally.filter((t) => t.category === cat);
    if (catItems.length === 0) continue;
    lines.push(`${emojiByCategory[cat]} *${CATEGORY_LABELS[cat].toUpperCase()}*`);
    for (const item of catItems) {
      const cleanLabel = item.label
        .replace(/^Pain sucré · /, '')
        .replace(/^Pain salé · /, '');
      lines.push(
        `• ${item.quantity}× ${cleanLabel} — ${formatFCFA(item.subtotal)}`,
      );
    }
    lines.push('');
  }

  lines.push(`💰 *TOTAL GÉNÉRAL : ${formatFCFA(grandTotal)}*`);
  return lines.join('\n');
}

export function buildPeopleSummaryText(
  sessionTitle: string,
  orders: PersonOrder[],
): string {
  const grandTotal = orders.reduce((s, o) => s + getOrderTotal(o.items), 0);
  const paidTotal = orders
    .filter((o) => o.paid)
    .reduce((s, o) => s + getOrderTotal(o.items), 0);

  const lines: string[] = [
    `🧾 *DÉTAIL PAR PERSONNE — ${sessionTitle}*`,
    `Encaissé : *${formatFCFA(paidTotal)}* / ${formatFCFA(grandTotal)}`,
    '',
  ];

  for (const order of orders) {
    const total = getOrderTotal(order.items);
    const status = order.paid ? '✅ Payé' : '⏳ À payer';
    const itemsStr = order.items
      .map((i) => `${i.quantity}× ${i.label}`)
      .join(', ');
    lines.push(`*${order.personName}* (${formatFCFA(total)} · ${status})`);
    lines.push(`  ↳ ${itemsStr}`);
    if (order.note) {
      lines.push(`  📝 ${order.note}`);
    }
  }

  return lines.join('\n');
}

interface CompactTicketPayload {
  n: string; // personName
  i: { id: string; l: string; c: MenuCategory; s?: boolean; p: number; q: number }[];
  m?: string; // note
}

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary);
}

function fromBase64Utf8(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeOrderToken(
  personName: string,
  items: OrderItem[],
  note?: string,
): string {
  const payload: CompactTicketPayload = {
    n: personName.trim(),
    i: items.map((item) => ({
      id: item.menuItemId,
      l: item.label,
      c: item.category,
      ...(item.spicy !== undefined ? { s: item.spicy } : {}),
      p: item.unitPrice,
      q: item.quantity,
    })),
    ...(note?.trim() ? { m: note.trim() } : {}),
  };
  return `ANA1:${toBase64Utf8(JSON.stringify(payload))}`;
}

export function decodeOrderToken(
  rawText: string,
): { personName: string; items: OrderItem[]; note?: string } | null {
  const match = rawText.match(/ANA1:([A-Za-z0-9+/=]+)/);
  if (!match) return null;
  try {
    const json = fromBase64Utf8(match[1]);
    const parsed = JSON.parse(json) as CompactTicketPayload;
    if (!parsed.n || !Array.isArray(parsed.i) || parsed.i.length === 0) {
      return null;
    }
    return {
      personName: parsed.n,
      items: parsed.i.map((entry) => ({
        menuItemId: entry.id,
        label: entry.l,
        category: entry.c,
        spicy: entry.s,
        unitPrice: Number(entry.p),
        quantity: Number(entry.q),
      })),
      note: parsed.m,
    };
  } catch {
    return null;
  }
}

export function buildPersonalShareMessage(
  personName: string,
  items: OrderItem[],
  note?: string,
): string {
  const total = getOrderTotal(items);
  const token = encodeOrderToken(personName, items, note);
  const lines = [
    `🍽️ *Ma commande — ${personName}*`,
    ...items.map(
      (i) => `• ${i.quantity}× ${i.label} (${formatFCFA(i.unitPrice * i.quantity)})`,
    ),
    ...(note?.trim() ? [`📝 Note : ${note.trim()}`] : []),
    `💰 Total : *${formatFCFA(total)}*`,
    '',
    `Code d'import ANA :`,
    token,
  ];
  return lines.join('\n');
}
