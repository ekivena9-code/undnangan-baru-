export type PageStatus = 'published' | 'draft';

export interface PageRecord {
  id: number;
  slug: string;
  route: string;
  label: string;
  title: string;
  description: string;
  category: string | null;
  order: number;
  templateName: string | null;
  file: string;
  css: string;
  thumb: string;
  status: PageStatus;
  kind: 'template' | 'home' | 'page';
  /** Harga jual template demo (Rp) yang tampil di section "Choose Your Design". */
  price?: number;
  /** Harga coret / sebelum diskon (Rp) pada kartu template. */
  priceCompare?: number;
  contentHtml?: string;
  hiddenSectionIds?: string[];
  textOverrides?: Record<string, string>;
  /** Override font per teks (id heading -> nilai CSS font-family). */
  fontOverrides?: Record<string, string>;
  imageOverrides?: Record<string, string>;
  /** Override tautan (href asli -> href baru) pada section katalog. */
  linkOverrides?: Record<string, string>;
  extraHtml?: string;
  updatedAt?: string;
  views?: number;
  /** Affiliate pemilik halaman undangan ini (diisi saat aktivasi pesanan affiliate). */
  ownerAffiliateId?: number | null;
}

export interface CategoryRecord {
  id: string | number;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  accent: string;
  cover: string;
  count: number;
}

export interface MediaRecord {
  id: number;
  name: string;
  url: string;
  type: 'image' | 'font' | 'video' | 'audio' | 'document';
  folder: string;
  size: string;
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  customerName: string;
  email: string;
  phone: string;
  templateId: number | null;
  packageName: string;
  status: 'pending' | 'paid' | 'in_progress' | 'completed' | 'cancelled';
  total: number;
  /** Jumlah uang yang sudah diterima (DP/angsuran). Kosong = belum ada pembayaran. */
  paid?: number;
  /** Tanggal pembayaran terakhir diterima. */
  paidAt?: string;
  date: string;
  notes?: string;
  /** Field checkout transfer manual; diisi oleh pesanan dari halaman checkout. */
  checkoutToken?: string;
  paymentStatus?: 'unpaid' | 'pending' | 'settlement' | 'failed' | 'expired';
  proofPath?: string;
  proofUploadedAt?: string;
  invitationId?: number | null;
  activatedAt?: string;
  /** Diisi bila pesanan berasal dari storefront affiliate. */
  affiliateId?: number | null;
  sellingPrice?: number;
  basePrice?: number;
  affiliateMargin?: number;
  paymentTarget?: 'platform' | 'affiliate';
  fulfilledBy?: string;
}

export interface CustomerRecord {
  id: number;
  name: string;
  email: string;
  phone: string;
  joined: string;
}

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'editor' | 'viewer' | 'affiliate';
  status: 'active' | 'inactive';
  lastLogin: string;
}

export type AffiliateStatus = 'pending' | 'active' | 'suspended';

export interface AffiliateRecord {
  id: number;
  authUserId?: string | null;
  name: string;
  slug: string;
  email: string;
  waNumber: string;
  storefrontTitle: string;
  storefrontDescription: string;
  logoUrl: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  status: AffiliateStatus;
  notes: string;
  createdAt: string;
  activatedAt?: string | null;
  suspendedAt?: string | null;
}

export interface AffiliateTemplatePrice {
  affiliateId: number;
  templatePageId: number;
  sellingPrice: number;
  status: 'active' | 'inactive';
  updatedAt?: string;
}

export interface AffiliateCommission {
  id: number;
  affiliateId: number;
  orderId: string;
  baseAmount: number;
  sellingAmount: number;
  marginAmount: number;
  status: 'due' | 'invoiced' | 'paid' | 'void';
  dueAt?: string | null;
  paidAt?: string | null;
  proofPath?: string | null;
  note: string;
  lastRemindedAt?: string | null;
  reminderCount: number;
  createdAt: string;
}

export interface AffiliateFinanceSummary {
  affiliateId: number;
  name: string;
  slug: string;
  status: AffiliateStatus;
  waNumber: string;
  orderCount: number;
  gross: number;
  commissionDue: number;
  commissionPaid: number;
  margin: number;
}

export interface AffiliateStorefrontTemplate {
  pageId: number;
  slug: string;
  name: string;
  label: string;
  description: string;
  thumb: string;
  category: string | null;
  price: number;
  priceCompare?: number | null;
  views: number;
}

export interface AffiliateStorefront {
  affiliateId: number;
  slug: string;
  name: string;
  storefrontTitle: string;
  storefrontDescription: string;
  logoUrl: string;
  waNumber: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  templates: AffiliateStorefrontTemplate[];
}

export interface AffiliateTemplateOption {
  pageId: number;
  slug: string;
  name: string;
  label: string;
  description: string;
  thumb: string;
  category: string | null;
  sortOrder: number;
  basePriceSet: boolean;
  /** Harga dasar affiliate (Rp) yang ditetapkan admin. */
  basePrice?: number | null;
  sellingPrice?: number | null;
  priceStatus: 'active' | 'inactive';
}

export interface SettingsRecord {
  siteName: string;
  tagline: string;
  description: string;
  logo: string;
  whatsapp: string;
  instagram: string;
  email: string;
  address: string;
  /** Rekening tujuan transfer manual, diisi lewat Pengaturan admin. */
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  announcement: string;
  announcementEnabled: boolean;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  footerText: string;
  primaryColor: string;
  accentColor: string;
}

export interface NavItem {
  id: string;
  label: string;
  href: string;
  visible: boolean;
}

export interface FooterColumn {
  id: string;
  title: string;
  links: { label: string; href: string }[];
}

export interface Database {
  version: number;
  pages: PageRecord[];
  categories: CategoryRecord[];
  media: MediaRecord[];
  orders: OrderRecord[];
  customers: CustomerRecord[];
  users: UserRecord[];
  settings: SettingsRecord;
  navigation: NavItem[];
  footer: FooterColumn[];
  /** Seed pages removed from the dashboard, so they stay deleted after reload. */
  deletedPageIds?: number[];
  /** Seed media removed from the dashboard, so they stay deleted after reload. */
  deletedMediaIds?: number[];
  /**
   * Pesanan yang sengaja dihapus admin. Simpan snapshot tidak menghapus pesanan
   * di luar daftar ini, supaya pesanan hasil checkout yang dibuat setelah
   * dashboard terbuka tidak ikut terhapus.
   */
  deletedOrderIds?: string[];
}
