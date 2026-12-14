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
  clientToken: string;
  personName: string;
  items: OrderItem[];
  note?: string;
  paid: boolean;
  amountGiven?: number;
  createdAt: number;
}

export interface OrderSession {
  id: string;
  code: string;
  title: string;
  createdAt: number;
  status: 'open' | 'closed';
  deadline?: number;
  mobileMoneyInfo?: string;
  mobileMoneyLink?: string;
  adminPin: string;
  menu?: MenuItem[];
  orders: PersonOrder[];
}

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
