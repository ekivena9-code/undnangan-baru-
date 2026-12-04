import { supabase } from './supabase';

export interface ManagedUser {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'editor' | 'viewer';
  status: 'active' | 'inactive';
  lastLogin: string | null;
  createdAt: string | null;
  pageId: number | null;
  affiliateId: number | null;
}

export interface ManagedUserResult {
  user?: ManagedUser;
  users?: ManagedUser[];
  activation_link?: string | null;
  email_sent?: boolean;
  email_error?: string | null;
  deleted?: boolean;
  created?: boolean;
}

type Row = Record<string, unknown>;

function normalize(row: Row): ManagedUser {
  const role = row.role === 'admin' || row.role === 'viewer' ? row.role : 'editor';
  return {
    id: String(row.id ?? ''),
    email: String(row.email ?? ''),
    name: String(row.name ?? row.email ?? 'Pengguna'),
    role,
    status: row.status === 'inactive' ? 'inactive' : 'active',
    lastLogin: row.lastLogin == null ? null : String(row.lastLogin),
    createdAt: row.createdAt == null ? null : String(row.createdAt),
    pageId: row.pageId == null ? null : Number(row.pageId),
    affiliateId: row.affiliateId == null ? null : Number(row.affiliateId),
  };
}

async function invoke(body: Record<string, unknown>): Promise<ManagedUserResult> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
  const { data, error } = await supabase.functions.invoke('manage-user', { body });
  if (error || data?.error) throw new Error(data?.error || error?.message || 'Aksi pengguna gagal.');
  return data as ManagedUserResult;
}

export function listManagedUsers(): Promise<ManagedUser[]> {
  return invoke({ action: 'list' }).then((result) => ((result.users || []) as unknown as Row[]).map(normalize));
}

export function createManagedUser(input: { name: string; email: string; role: ManagedUser['role'] }): Promise<ManagedUserResult> {
  return invoke({ action: 'create', ...input });
}

export function updateManagedUser(
  userId: string,
  patch: Partial<Pick<ManagedUser, 'name' | 'email' | 'role' | 'status'>>,
): Promise<ManagedUserResult> {
  return invoke({ action: 'update', userId, ...patch });
}

export function resetManagedUserPassword(userId: string): Promise<ManagedUserResult> {
  return invoke({ action: 'reset_password', userId });
}

export function deleteManagedUser(userId: string): Promise<ManagedUserResult> {
  return invoke({ action: 'delete', userId });
}
