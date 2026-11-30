import type { ActiveTab, UserRole } from '../types/soa';

export interface DemoAccountProfile {
  username: string;
  password: string;
  role: string;
  shortRole: UserRole;
  label: string;
  spaceLabel: string;
  desc: string;
  badgeClass: string;
  ringClass: string;
  btnClass: string;
}

export const DEMO_ACCOUNTS: DemoAccountProfile[] = [
  {
    username: 'client',
    password: 'client123',
    role: 'ROLE_CLIENT',
    shortRole: 'CLIENT',
    label: 'Client Acheteur',
    spaceLabel: 'Achats',
    desc: 'Parcourir les collections, remplir votre panier, commander et suivre vos achats.',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    ringClass: 'hover:border-emerald-300 hover:bg-emerald-50/40',
    btnClass: 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-emeraldSoft hover:brightness-105',
  },
  {
    username: 'seller',
    password: 'seller123',
    role: 'ROLE_SELLER',
    shortRole: 'SELLER',
    label: 'Vendeur Boutique',
    spaceLabel: 'Ma Boutique',
    desc: 'Publier vos produits, ajuster les prix, réapprovisionner le stock et suivre vos ventes.',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-700',
    ringClass: 'hover:border-sky-300 hover:bg-sky-50/40',
    btnClass: 'bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-sm hover:brightness-105',
  },
  {
    username: 'admin',
    password: 'admin123',
    role: 'ROLE_ADMIN',
    shortRole: 'ADMIN',
    label: 'Administrateur',
    spaceLabel: 'Supervision',
    desc: 'Supervision plateforme, catalogue complet, commandes et sécurité.',
    badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    ringClass: 'hover:border-indigo-300 hover:bg-indigo-50/40',
    btnClass: 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-brand hover:brightness-105',
  },
];

export function extractUserRole(rawRole?: string): UserRole {
  const normalized = (rawRole ?? '').replace('ROLE_', '').toUpperCase();
  if (normalized === 'ADMIN') return 'ADMIN';
  if (normalized === 'SELLER') return 'SELLER';
  return 'CLIENT';
}

export function getDefaultTabForRole(role: UserRole): ActiveTab {
  switch (role) {
    case 'ADMIN':
      return 'observability';
    case 'SELLER':
      return 'seller-studio';
    case 'CLIENT':
    default:
      return 'store';
  }
}

const VENDOR_DISPLAY_NAMES: Record<string, string> = {
  'seller-novatech': 'NovaTech Studio',
  'seller-nordic': 'Nordic Acoustics',
  'seller-kinetix': 'Kinetix Lab',
  'seller-lumiere': 'Maison Lumière',
  'seller-atelier': 'Atelier Nord',
};

export function slugifyVendorId(shopName?: string, fallbackUsername?: string): string {
  const raw = (shopName && shopName.trim()) || (fallbackUsername && fallbackUsername.trim()) || 'boutique';
  const normalized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!normalized) {
    const cleanUser = (fallbackUsername || 'partenaire').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return `seller-${cleanUser}`;
  }
  return normalized.startsWith('seller-') ? normalized : `seller-${normalized}`;
}

export function formatVendorName(sellerId?: string, customShopName?: string): string {
  if (customShopName && customShopName.trim()) return customShopName.trim();
  if (!sellerId) return 'Boutique Partenaire';
  if (VENDOR_DISPLAY_NAMES[sellerId]) return VENDOR_DISPLAY_NAMES[sellerId];
  return sellerId
    .replace(/^seller[-_]?/i, '')
    .split(/[-_]/g)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export const INITIAL_SEED_PRODUCTS = [
  {
    name: 'MacBook Air M4 Silver Edition',
    price: 1499.0,
    stock: 18,
    sellerId: 'seller-novatech',
    category: 'Informatique',
  },
  {
    name: 'Asus ZenBook Pro Dual Screen',
    price: 1899.0,
    stock: 12,
    sellerId: 'seller-novatech',
    category: 'Informatique',
  },
  {
    name: 'iPad Mini Starlight Studio',
    price: 649.0,
    stock: 24,
    sellerId: 'seller-novatech',
    category: 'Informatique',
  },
  {
    name: 'Smartphone Nova 15 Pro Titanium',
    price: 1099.0,
    stock: 21,
    sellerId: 'seller-atelier',
    category: 'Smartphones',
  },
  {
    name: 'Casque Studio Aura Pearl ANC',
    price: 389.0,
    stock: 26,
    sellerId: 'seller-nordic',
    category: 'Audio',
  },
  {
    name: 'Casque AirPods Max Silver',
    price: 579.0,
    stock: 14,
    sellerId: 'seller-nordic',
    category: 'Audio',
  },
  {
    name: 'Ecouteurs Sans-Fil Crystal Pods',
    price: 199.0,
    stock: 40,
    sellerId: 'seller-nordic',
    category: 'Audio',
  },
  {
    name: 'Montre Connectee Titanium Ultra',
    price: 479.0,
    stock: 22,
    sellerId: 'seller-kinetix',
    category: 'Accessoires',
  },
  {
    name: 'Montre Automatique Acier Prestige',
    price: 689.0,
    stock: 10,
    sellerId: 'seller-atelier',
    category: 'Accessoires',
  },
  {
    name: 'Station Charge Sans-Fil AirPower',
    price: 129.0,
    stock: 35,
    sellerId: 'seller-novatech',
    category: 'Accessoires',
  },
  {
    name: 'Enceinte Sculpturale Lumina',
    price: 299.0,
    stock: 15,
    sellerId: 'seller-lumiere',
    category: 'Maison',
  },
  {
    name: 'Enceinte Connectee Echo Studio',
    price: 249.0,
    stock: 19,
    sellerId: 'seller-lumiere',
    category: 'Maison',
  },
  {
    name: 'Lampe Ambiance Verre Givre Halo',
    price: 149.0,
    stock: 20,
    sellerId: 'seller-lumiere',
    category: 'Maison',
  },
  {
    name: 'Vase Design Botanique Nordique',
    price: 89.0,
    stock: 28,
    sellerId: 'seller-atelier',
    category: 'Maison',
  },
  {
    name: 'Sneaker AeroKnit Blanc Cobalt',
    price: 219.0,
    stock: 34,
    sellerId: 'seller-kinetix',
    category: 'Mode',
  },
  {
    name: 'Sneaker Heritage Edition Limitee',
    price: 269.0,
    stock: 18,
    sellerId: 'seller-kinetix',
    category: 'Mode',
  },
  {
    name: 'Smartphone Galaxy S25 Ultra',
    price: 1249.0,
    stock: 16,
    sellerId: 'seller-novatech',
    category: 'Smartphones',
  },
  {
    name: 'Smartphone Pixel 9 Pro Ceramic',
    price: 949.0,
    stock: 19,
    sellerId: 'seller-atelier',
    category: 'Smartphones',
  },
  {
    name: 'Sac Cuir Minimaliste Atelier',
    price: 329.0,
    stock: 14,
    sellerId: 'seller-atelier',
    category: 'Mode',
  },
  {
    name: 'Lunettes Soleil Titane Polarisees',
    price: 189.0,
    stock: 25,
    sellerId: 'seller-kinetix',
    category: 'Mode',
  },
];
