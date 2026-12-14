import type { MenuCategory, MenuItem } from '../types';

export const CATEGORY_LABELS: Record<MenuCategory, string> = {
  'pain-sucre': 'Pain sucré',
  'pain-sale': 'Pain salé',
  jus: 'Jus & Boissons',
};

export const INITIAL_MENU: MenuItem[] = [
  // Pain sucré
  {
    id: 'ps-jvh-p',
    category: 'pain-sucre',
    name: 'Jambon viande hachée',
    spicy: true,
    variantLabel: 'Pimenté',
    price: 600,
    available: true,
  },
  {
    id: 'ps-jvh-np',
    category: 'pain-sucre',
    name: 'Jambon viande hachée',
    spicy: false,
    variantLabel: 'Non pimenté',
    price: 600,
    available: true,
  },
  {
    id: 'ps-pm-p',
    category: 'pain-sucre',
    name: 'Poulet mayo',
    spicy: true,
    variantLabel: 'Pimenté',
    price: 600,
    available: true,
  },
  {
    id: 'ps-pm-np',
    category: 'pain-sucre',
    name: 'Poulet mayo',
    spicy: false,
    variantLabel: 'Sans piment',
    price: 600,
    available: true,
  },
  {
    id: 'ps-jp-p',
    category: 'pain-sucre',
    name: 'Jambon poulet',
    spicy: true,
    variantLabel: 'Pimenté',
    price: 800,
    available: true,
  },
  {
    id: 'ps-jp-np',
    category: 'pain-sucre',
    name: 'Jambon poulet',
    spicy: false,
    variantLabel: 'Non pimenté',
    price: 800,
    available: true,
  },
  {
    id: 'ps-jvhf-p',
    category: 'pain-sucre',
    name: 'Jambon viande hachée fromage',
    spicy: true,
    variantLabel: 'Pimenté',
    price: 1200,
    available: true,
  },
  {
    id: 'ps-jvhf-np',
    category: 'pain-sucre',
    name: 'Jambon viande hachée fromage',
    spicy: false,
    variantLabel: 'Non pimenté',
    price: 1200,
    available: true,
  },

  // Pain salé
  {
    id: 'psa-jvh-p',
    category: 'pain-sale',
    name: 'Jambon viande hachée',
    spicy: true,
    variantLabel: 'Pimenté',
    price: 600,
    available: true,
  },
  {
    id: 'psa-jvh-np',
    category: 'pain-sale',
    name: 'Jambon viande hachée',
    spicy: false,
    variantLabel: 'Non pimenté',
    price: 600,
    available: true,
  },
  {
    id: 'psa-pm-p',
    category: 'pain-sale',
    name: 'Poulet mayo',
    spicy: true,
    variantLabel: 'Pimenté',
    price: 600,
    available: true,
  },
  {
    id: 'psa-pm-np',
    category: 'pain-sale',
    name: 'Poulet mayo',
    spicy: false,
    variantLabel: 'Sans piment',
    price: 600,
    available: true,
  },
  {
    id: 'psa-pj-p',
    category: 'pain-sale',
    name: 'Poulet jambon',
    spicy: true,
    variantLabel: 'Pimenté',
    price: 800,
    available: true,
  },
  {
    id: 'psa-pj-np',
    category: 'pain-sale',
    name: 'Poulet jambon',
    spicy: false,
    variantLabel: 'Sans piment',
    price: 800,
    available: true,
  },
  {
    id: 'psa-jvhf-p',
    category: 'pain-sale',
    name: 'Jambon viande hachée fromage',
    spicy: true,
    variantLabel: 'Pimenté',
    price: 1200,
    available: true,
  },
  {
    id: 'psa-jvhf-np',
    category: 'pain-sale',
    name: 'Jambon viande hachée fromage',
    spicy: false,
    variantLabel: 'Non pimenté',
    price: 1200,
    available: true,
  },

  // Jus & Boissons
  {
    id: 'jus-bissap-200',
    category: 'jus',
    name: 'Bissap',
    variantLabel: '200 F',
    price: 200,
    available: true,
  },
  {
    id: 'jus-bissap-300',
    category: 'jus',
    name: 'Bissap',
    variantLabel: '300 F',
    price: 300,
    available: true,
  },
  {
    id: 'jus-tchakpalo-200',
    category: 'jus',
    name: 'Tchakpalo',
    variantLabel: '200 F',
    price: 200,
    available: true,
  },
  {
    id: 'jus-tchakpalo-300',
    category: 'jus',
    name: 'Tchakpalo',
    variantLabel: '300 F',
    price: 300,
    available: true,
  },
  {
    id: 'jus-cafe-lait-200',
    category: 'jus',
    name: 'Café au lait',
    variantLabel: '200 F',
    price: 200,
    available: true,
  },
  {
    id: 'jus-cafe-lait-350',
    category: 'jus',
    name: 'Café au lait',
    variantLabel: '350 F',
    price: 350,
    available: true,
  },
  {
    id: 'jus-cafe-250',
    category: 'jus',
    name: 'Café',
    variantLabel: '250 F',
    price: 250,
    available: true,
  },
  {
    id: 'jus-cafe-300',
    category: 'jus',
    name: 'Café',
    variantLabel: '300 F',
    price: 300,
    available: true,
  },
  {
    id: 'jus-cafe-350',
    category: 'jus',
    name: 'Café',
    variantLabel: '350 F',
    price: 350,
    available: true,
  },
];

export function formatMenuItemLabel(item: MenuItem): string {
  const catPrefix =
    item.category === 'pain-sucre'
      ? 'Pain sucré'
      : item.category === 'pain-sale'
        ? 'Pain salé'
        : '';
  const suffix = item.variantLabel ? ` (${item.variantLabel})` : '';
  return catPrefix ? `${catPrefix} · ${item.name}${suffix}` : `${item.name}${suffix}`;
}
