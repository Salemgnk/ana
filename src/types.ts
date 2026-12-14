export type MenuCategory = 'pain-sucre' | 'pain-sale' | 'jus';

export interface MenuItem {
  id: string;
  category: MenuCategory;
  name: string;
  spicy?: boolean;
  variantLabel?: string;
  price: number;
  available: boolean;
}

export interface OrderItem {
  menuItemId: string;
  label: string;
  category: MenuCategory;
  spicy?: boolean;
  unitPrice: number;
  quantity: number;
}

export interface PersonOrder {
  id: string;
  personName: string;
  whatsappPhone?: string;
  items: OrderItem[];
  note?: string;
  paid: boolean;
  amountGiven?: number;
  createdAt: number;
  byOrganizer: boolean;
}

export interface Session {
  id: string;
  code: string;
  title: string;
  status: 'open' | 'closed';
  deadline?: number;
  mobileMoneyInfo?: string;
  mobileMoneyLink?: string;
  menu: MenuItem[];
  createdAt: number;
}

/** Quantités sélectionnées dans le panier, indexées par id d'article du menu. */
export type Cart = Record<string, number>;

export interface GroupedTallyItem {
  key: string;
  category: MenuCategory;
  label: string;
  spicy?: boolean;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  buyers: { name: string; quantity: number }[];
}
