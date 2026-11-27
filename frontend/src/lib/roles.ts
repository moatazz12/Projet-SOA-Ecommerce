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
}

export const DEMO_ACCOUNTS: DemoAccountProfile[] = [
  {
    username: 'client',
    password: 'client123',
    role: 'ROLE_CLIENT',
    shortRole: 'CLIENT',
    label: 'Client Acheteur',
    spaceLabel: 'Boutique & Panier',
    desc: 'Parcourir le catalogue 3D, remplir votre panier, commander et suivre vos livraisons.',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    ringClass: 'hover:border-emerald-300 hover:bg-emerald-50/40',
  },
  {
    username: 'seller',
    password: 'seller123',
    role: 'ROLE_SELLER',
    shortRole: 'SELLER',
    label: 'Vendeur Boutique',
    spaceLabel: 'Espace Vendeur',
    desc: 'Publier vos produits, ajuster les prix, réapprovisionner le stock et suivre les ventes.',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-700',
    ringClass: 'hover:border-sky-300 hover:bg-sky-50/40',
  },
  {
    username: 'admin',
    password: 'admin123',
    role: 'ROLE_ADMIN',
    shortRole: 'ADMIN',
    label: 'Administrateur',
    spaceLabel: 'Cockpit Plateforme',
    desc: 'Supervision temps réel, catalogue complet, Lab SAGA/Resilience4j et Sécurité JWT.',
    badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    ringClass: 'hover:border-indigo-300 hover:bg-indigo-50/40',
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
};

export function formatVendorName(sellerId?: string): string {
  if (!sellerId) return 'Vendeur Vérifié';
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
    name: 'Casque Studio Aura Pearl ANC',
    price: 389.0,
    stock: 26,
    sellerId: 'seller-nordic',
    category: 'Audio',
  },
  {
    name: 'Montre Connectée Titanium Ultra',
    price: 479.0,
    stock: 22,
    sellerId: 'seller-kinetix',
    category: 'Accessoires',
  },
  {
    name: 'Enceinte Sculpturale Lumina Oak',
    price: 299.0,
    stock: 15,
    sellerId: 'seller-lumiere',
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
    name: 'Clavier Mécanique Aluminium Pro',
    price: 169.0,
    stock: 28,
    sellerId: 'seller-novatech',
    category: 'Informatique',
  },
  {
    name: 'Écouteurs Sans-Fil Crystal Pods',
    price: 199.0,
    stock: 40,
    sellerId: 'seller-nordic',
    category: 'Audio',
  },
  {
    name: 'Lampe Ambiance Verre Givré Halo',
    price: 149.0,
    stock: 20,
    sellerId: 'seller-lumiere',
    category: 'Maison',
  },
];
