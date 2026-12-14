import type {
  AffiliateCommission,
  AffiliateFinanceSummary,
  AffiliateRecord,
  AffiliateStatus,
  AffiliateStorefront,
  AffiliateStorefrontTemplate,
  AffiliateTemplateOption,
  OrderRecord,
  PageRecord,
} from '../data/types';
import { supabase } from './supabase';

type Row = Record<string, unknown>;

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function num(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function optNum(value: unknown): number | undefined {
  if (value === null || value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function affiliateFromRow(row: Row): AffiliateRecord {
  return {
    id: num(row.id),
    authUserId: row.auth_user_id == null ? null : str(row.auth_user_id),
    name: str(row.name),
    slug: str(row.slug),
    email: str(row.email),
    waNumber: str(row.wa_number),
    storefrontTitle: str(row.storefront_title),
    storefrontDescription: str(row.storefront_description),
    logoUrl: str(row.logo_url),
    bankName: str(row.bank_name),
    bankAccountNumber: str(row.bank_account_number),
    bankAccountHolder: str(row.bank_account_holder),
    status: str(row.status, 'pending') as AffiliateStatus,
    notes: str(row.notes),
    createdAt: str(row.created_at),
    activatedAt: row.activated_at == null ? null : str(row.activated_at),
    suspendedAt: row.suspended_at == null ? null : str(row.suspended_at),
  };
}

function commissionFromRow(row: Row): AffiliateCommission {
  return {
    id: num(row.id),
    affiliateId: num(row.affiliate_id),
    orderId: str(row.order_id),
    baseAmount: num(row.base_amount),
    sellingAmount: num(row.selling_amount),
    marginAmount: num(row.margin_amount),
    status: str(row.status, 'due') as AffiliateCommission['status'],
    dueAt: row.due_at == null ? null : str(row.due_at),
    paidAt: row.paid_at == null ? null : str(row.paid_at),
    proofPath: row.proof_path == null ? null : str(row.proof_path),
    note: str(row.note),
    lastRemindedAt: row.last_reminded_at == null ? null : str(row.last_reminded_at),
    reminderCount: num(row.reminder_count),
    createdAt: str(row.created_at),
  };
}

function financeFromRow(row: Row): AffiliateFinanceSummary {
  return {
    affiliateId: num(row.affiliate_id),
    name: str(row.name),
    slug: str(row.slug),
    status: str(row.status, 'pending') as AffiliateStatus,
    waNumber: str(row.wa_number),
    orderCount: num(row.order_count),
    gross: num(row.gross),
    commissionDue: num(row.commission_due),
    commissionPaid: num(row.commission_paid),
    margin: num(row.margin),
  };
}

function storefrontFromRow(row: Row): AffiliateStorefront {
  const rawTemplates = Array.isArray(row.templates) ? (row.templates as Row[]) : [];
  const templates: AffiliateStorefrontTemplate[] = rawTemplates.map((item) => ({
    pageId: num(item.page_id ?? item.pageId),
    slug: str(item.slug),
    name: str(item.name),
    label: str(item.label),
    description: str(item.description),
    thumb: str(item.thumb),
    category: item.category == null ? null : str(item.category),
    price: num(item.price),
    priceCompare: item.price_compare == null && item.priceCompare == null
      ? null
      : num(item.price_compare ?? item.priceCompare),
    views: num(item.views),
  }));
  return {
    affiliateId: num(row.affiliate_id ?? row.affiliateId),
    slug: str(row.slug),
    name: str(row.name),
    storefrontTitle: str(row.storefront_title ?? row.storefrontTitle),
    storefrontDescription: str(row.storefront_description ?? row.storefrontDescription),
    logoUrl: str(row.logo_url ?? row.logoUrl),
    waNumber: str(row.wa_number ?? row.waNumber),
    bankName: str(row.bank_name ?? row.bankName),
    bankAccountNumber: str(row.bank_account_number ?? row.bankAccountNumber),
    bankAccountHolder: str(row.bank_account_holder ?? row.bankAccountHolder),
    templates,
  };
}

function templateOptionFromRow(row: Row): AffiliateTemplateOption {
  return {
    pageId: num(row.page_id),
    slug: str(row.slug),
    name: str(row.name),
    label: str(row.label),
    description: str(row.description),
    thumb: str(row.thumb),
    category: row.category == null ? null : str(row.category),
    sortOrder: num(row.sort_order),
    basePriceSet: row.base_price_set === true,
    basePrice: row.base_price == null ? null : num(row.base_price),
    sellingPrice: row.selling_price == null ? null : num(row.selling_price),
    priceStatus: str(row.price_status, 'inactive') === 'active' ? 'active' : 'inactive',
  };
}

function pageFromRow(row: Row): PageRecord {
  return {
    id: num(row.id),
    slug: str(row.slug),
    route: str(row.route),
    label: str(row.label),
    title: str(row.title),
    description: str(row.description),
    category: row.category == null ? null : str(row.category),
    order: num(row.sort_order),
    templateName: row.template_name == null ? null : str(row.template_name),
    file: str(row.file),
    css: str(row.css),
    thumb: str(row.thumb),
    status: str(row.status, 'draft') as PageRecord['status'],
    kind: str(row.kind, 'page') as PageRecord['kind'],
    updatedAt: row.updated_at == null ? undefined : str(row.updated_at),
    ownerAffiliateId: optNum(row.owner_affiliate_id) ?? null,
  };
}

/* -------------------------------------------------------------------------- */
/* Publik                                                                      */
/* -------------------------------------------------------------------------- */

export async function getAffiliateStorefront(slug: string): Promise<AffiliateStorefront | null> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
  const { data, error } = await supabase.rpc('affiliate_storefront', { p_slug: slug });
  if (error) throw new Error(error.message);
  const row = (data as Row[] | null)?.[0];
  return row ? storefrontFromRow(row) : null;
}

/* -------------------------------------------------------------------------- */
/* Affiliate                                                                   */
/* -------------------------------------------------------------------------- */

export async function getMyAffiliate(): Promise<AffiliateRecord | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('affiliates').select('*').limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? affiliateFromRow(data as Row) : null;
}

export async function updateMyAffiliateProfile(patch: Record<string, unknown>): Promise<void> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
  const { error } = await supabase.rpc('affiliate_update_profile', { patch });
  if (error) throw new Error(error.message);
}

export async function getAffiliateTemplateCatalog(): Promise<AffiliateTemplateOption[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('affiliate_template_catalog');
  if (error) throw new Error(error.message);
  return ((data || []) as Row[]).map(templateOptionFromRow);
}

export async function setAffiliateTemplatePrice(templateId: number, sellingPrice: number): Promise<void> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
  const { error } = await supabase.rpc('affiliate_upsert_template_price', {
    p_template_id: templateId,
    p_selling_price: sellingPrice,
  });
  if (error) throw new Error(error.message);
}

export async function listMyAffiliateOrders(): Promise<OrderRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('orders')
    .select(
      'id, customer_name, email, phone, template_id, package_name, status, total, paid, paid_at, date, notes, checkout_token, payment_status, proof_path, proof_uploaded_at, invitation_id, activated_at, affiliate_id, selling_price, payment_target, fulfilled_by',
    )
    .not('affiliate_id', 'is', null)
    .order('date', { ascending: false });
  if (error) throw new Error(error.message);
  return ((data || []) as Row[]).map((row) => ({
    id: str(row.id),
    customerName: str(row.customer_name),
    email: str(row.email),
    phone: str(row.phone),
    templateId: optNum(row.template_id) ?? null,
    packageName: str(row.package_name),
    status: str(row.status, 'pending') as OrderRecord['status'],
    total: num(row.total),
    paid: optNum(row.paid),
    paidAt: row.paid_at == null ? undefined : str(row.paid_at),
    date: str(row.date),
    notes: str(row.notes),
    checkoutToken: row.checkout_token == null ? undefined : str(row.checkout_token),
    paymentStatus: row.payment_status == null ? undefined : (str(row.payment_status) as OrderRecord['paymentStatus']),
    proofPath: row.proof_path == null ? undefined : str(row.proof_path),
    proofUploadedAt: row.proof_uploaded_at == null ? undefined : str(row.proof_uploaded_at),
    invitationId: optNum(row.invitation_id) ?? null,
    activatedAt: row.activated_at == null ? undefined : str(row.activated_at),
    affiliateId: optNum(row.affiliate_id) ?? null,
    sellingPrice: optNum(row.selling_price),
    basePrice: optNum(row.base_price),
    affiliateMargin: optNum(row.affiliate_margin),
    paymentTarget: row.payment_target == null ? undefined : (str(row.payment_target) as OrderRecord['paymentTarget']),
    fulfilledBy: row.fulfilled_by == null ? undefined : str(row.fulfilled_by),
  }));
}

export async function listMyAffiliateCommissions(): Promise<AffiliateCommission[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('affiliate_commissions')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return ((data || []) as Row[]).map(commissionFromRow);
}

export async function listMyAffiliatePages(): Promise<PageRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('pages')
    .select('*')
    .not('owner_affiliate_id', 'is', null)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return ((data || []) as Row[]).map(pageFromRow);
}

/* -------------------------------------------------------------------------- */
/* Admin                                                                       */
/* -------------------------------------------------------------------------- */

export async function listAffiliates(): Promise<AffiliateRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('affiliates').select('*').order('name');
  if (error) throw new Error(error.message);
  return ((data || []) as Row[]).map(affiliateFromRow);
}

export async function getAffiliate(id: number): Promise<AffiliateRecord | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('affiliates').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? affiliateFromRow(data as Row) : null;
}

export interface AffiliateInput {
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
  notes: string;
  status: AffiliateStatus;
}

export interface ManageAffiliateResult {
  affiliate?: AffiliateRecord;
  activation_link?: string | null;
  email_sent?: boolean;
  email_error?: string | null;
}

async function invokeManageAffiliate(body: Record<string, unknown>): Promise<ManageAffiliateResult> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
  const { data, error } = await supabase.functions.invoke('manage-affiliate', { body });
  if (error || data?.error) throw new Error(data?.error || error?.message || 'Aksi affiliate gagal.');
  return data as ManageAffiliateResult;
}

export function createAffiliate(input: AffiliateInput): Promise<ManageAffiliateResult> {
  return invokeManageAffiliate({ action: 'create', ...input });
}

export function updateAffiliate(id: number, input: Partial<AffiliateInput>): Promise<ManageAffiliateResult> {
  return invokeManageAffiliate({ action: 'update', affiliateId: id, ...input });
}

export function resetAffiliatePassword(id: number): Promise<ManageAffiliateResult> {
  return invokeManageAffiliate({ action: 'reset_password', affiliateId: id });
}

export async function listBasePrices(): Promise<Record<number, number>> {
  if (!supabase) return {};
  const { data, error } = await supabase.from('template_base_prices').select('*');
  if (error) throw new Error(error.message);
  const result: Record<number, number> = {};
  ((data || []) as Row[]).forEach((row) => {
    result[num(row.template_page_id)] = num(row.base_price);
  });
  return result;
}

export async function setBasePrices(items: { templateId: number; basePrice: number }[]): Promise<number> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
  if (!items.length) return 0;
  const { data, error } = await supabase.rpc('admin_set_base_prices', {
    p_items: items.map((item) => ({ template_page_id: item.templateId, base_price: item.basePrice })),
  });
  if (error) throw new Error(error.message);
  return num(data, items.length);
}

export async function deleteBasePrice(templateId: number): Promise<void> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
  const { error } = await supabase.rpc('admin_delete_base_price', { p_template_page_id: templateId });
  if (error) throw new Error(error.message);
}

export async function getAffiliateFinance(): Promise<AffiliateFinanceSummary[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('admin_affiliate_finance');
  if (error) throw new Error(error.message);
  return ((data || []) as Row[]).map(financeFromRow);
}

export async function listAllCommissions(): Promise<AffiliateCommission[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('affiliate_commissions')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return ((data || []) as Row[]).map(commissionFromRow);
}

export async function listAffiliateCommissions(affiliateId: number): Promise<AffiliateCommission[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('affiliate_commissions')
    .select('*')
    .eq('affiliate_id', affiliateId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return ((data || []) as Row[]).map(commissionFromRow);
}

export async function updateCommission(
  commissionId: number,
  status: AffiliateCommission['status'],
  note = '',
): Promise<void> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
  const { error } = await supabase.rpc('admin_update_commission', {
    p_commission_id: commissionId,
    p_status: status,
    p_note: note,
  });
  if (error) throw new Error(error.message);
}

export async function listAffiliateOrders(affiliateId: number): Promise<OrderRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('affiliate_id', affiliateId)
    .order('date', { ascending: false });
  if (error) throw new Error(error.message);
  return ((data || []) as Row[]).map((row) => ({
    id: str(row.id),
    customerName: str(row.customer_name),
    email: str(row.email),
    phone: str(row.phone),
    templateId: optNum(row.template_id) ?? null,
    packageName: str(row.package_name),
    status: str(row.status, 'pending') as OrderRecord['status'],
    total: num(row.total),
    date: str(row.date),
    notes: str(row.notes),
    paymentStatus: row.payment_status == null ? undefined : (str(row.payment_status) as OrderRecord['paymentStatus']),
    proofPath: row.proof_path == null ? undefined : str(row.proof_path),
    proofUploadedAt: row.proof_uploaded_at == null ? undefined : str(row.proof_uploaded_at),
    activatedAt: row.activated_at == null ? undefined : str(row.activated_at),
    affiliateId: optNum(row.affiliate_id) ?? null,
  }));
}

export async function listAffiliatePages(affiliateId: number): Promise<PageRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('pages')
    .select('*')
    .eq('owner_affiliate_id', affiliateId)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return ((data || []) as Row[]).map(pageFromRow);
}

export async function listAllAffiliatePages(): Promise<PageRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('pages')
    .select('*')
    .not('owner_affiliate_id', 'is', null)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return ((data || []) as Row[]).map(pageFromRow);
}

export async function getPaymentProofUrl(path: string): Promise<string | null> {
  if (!supabase || !path) return null;
  const { data, error } = await supabase.storage.from('payment-proofs').createSignedUrl(path, 60 * 10);
  if (error) throw new Error(error.message);
  return data?.signedUrl ?? null;
}
