import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Konfigurasi ${name} belum tersedia.`);
  return value;
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

type AppRole = 'admin' | 'editor' | 'viewer';

function roleOf(user: { app_metadata?: Record<string, unknown> }): AppRole {
  const role = user.app_metadata?.role;
  return role === 'admin' || role === 'editor' || role === 'viewer' ? role : 'editor';
}

function normalizeUser(user: {
  id: string;
  email?: string;
  last_sign_in_at?: string;
  created_at?: string;
  banned_until?: string;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
}) {
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const appMeta = (user.app_metadata || {}) as Record<string, unknown>;
  const bannedUntil = typeof user.banned_until === 'string' ? user.banned_until : '';
  const inactive = Boolean(bannedUntil) && new Date(bannedUntil).getTime() > Date.now();
  const role = roleOf(user);
  return {
    id: user.id,
    email: user.email || '',
    name: typeof meta.full_name === 'string' && meta.full_name.trim() ? meta.full_name : user.email || 'Pengguna',
    role,
    status: inactive ? 'inactive' : 'active',
    lastLogin: user.last_sign_in_at || null,
    createdAt: user.created_at || null,
    pageId: Number.isFinite(Number(appMeta.page_id)) ? Number(appMeta.page_id) : null,
    affiliateId: Number.isFinite(Number(appMeta.affiliate_id)) ? Number(appMeta.affiliate_id) : null,
  };
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'Method tidak diizinkan.' }, 405);

  try {
    const supabase = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'));
    const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') || '';
    const { data: caller, error: authError } = await supabase.auth.getUser(token);
    if (authError || !caller.user || caller.user.app_metadata?.role !== 'admin') {
      return json({ error: 'Hanya admin yang dapat mengelola pengguna.' }, 403);
    }

    const body = await request.json();
    const action = text(body.action);
    const siteUrl = (Deno.env.get('SITE_URL') || request.headers.get('origin') || '').replace(/\/$/, '');
    const redirectTo = siteUrl ? `${siteUrl}/admin/activate` : undefined;

    const sendActivation = async (email: string) => {
      let emailSent = false;
      let emailError: string | null = null;
      if (redirectTo) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) emailError = error.message;
        else emailSent = true;
      } else {
        emailError = 'SITE_URL belum dikonfigurasi.';
      }
      let activationLink: string | null = null;
      const { data: link, error: linkError } = await supabase.auth.admin.generateLink({
        type: 'recovery',
        email,
        options: redirectTo ? { redirectTo } : undefined,
      });
      if (linkError) emailError = emailError || linkError.message;
      activationLink = link?.properties?.action_link ?? null;
      return { email_sent: emailSent, email_error: emailError, activation_link: activationLink };
    };

    if (action === 'list') {
      const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (error) return json({ error: error.message }, 400);
      const users = (data?.users || [])
        .map(normalizeUser)
        .filter((user) => !user.affiliateId) // affiliate dikelola di menu Affiliate
        .sort((a, b) => a.name.localeCompare(b.name, 'id'));
      return json({ users });
    }

    if (action === 'create') {
      const name = text(body.name);
      const email = text(body.email).toLowerCase();
      const role = (['admin', 'editor', 'viewer'] as const).includes(body.role) ? body.role : 'editor';
      if (!name || !email) return json({ error: 'Nama dan email wajib diisi.' }, 400);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Email tidak valid.' }, 400);

      let userId: string | null = null;
      let created = false;
      const { data: createdData, error: createError } = await supabase.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { full_name: name },
        app_metadata: { role },
      });
      if (createdData?.user) {
        userId = createdData.user.id;
        created = true;
      } else {
        const { data: users } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const existing = users?.users.find((user) => user.email?.toLowerCase() === email);
        if (!existing) return json({ error: createError?.message || 'Akun tidak dapat dibuat.' }, 400);
        if (Number.isFinite(Number(existing.app_metadata?.affiliate_id))) {
          return json({ error: 'Email ini sudah terdaftar sebagai akun affiliate.' }, 400);
        }
        userId = existing.id;
      }

      const { data: updated, error: updateError } = await supabase.auth.admin.updateUserById(userId!, {
        app_metadata: { role },
        user_metadata: { full_name: name },
        ban_duration: 'none',
      });
      if (updateError) {
        if (created) await supabase.auth.admin.deleteUser(userId!);
        return json({ error: updateError.message }, 400);
      }
      const activation = await sendActivation(email);
      return json({ user: normalizeUser(updated.user), ...activation, created });
    }

    const userId = text(body.userId);
    if (!userId) return json({ error: 'ID pengguna tidak valid.' }, 400);
    const { data: targetData, error: targetError } = await supabase.auth.admin.getUserById(userId);
    if (targetError || !targetData?.user) return json({ error: 'Pengguna tidak ditemukan.' }, 404);
    const target = targetData.user;
    if (Number.isFinite(Number(target.app_metadata?.affiliate_id))) {
      return json({ error: 'Akun affiliate dikelola dari menu Affiliate.' }, 400);
    }

    if (action === 'reset_password') {
      const activation = await sendActivation(target.email || '');
      return json({ user: normalizeUser(target), ...activation });
    }

    if (action === 'delete') {
      if (target.id === caller.user.id) return json({ error: 'Anda tidak dapat menghapus akun sendiri.' }, 400);
      const { error } = await supabase.auth.admin.deleteUser(userId);
      if (error) return json({ error: error.message }, 400);
      return json({ deleted: true });
    }

    if (action !== 'update') return json({ error: 'Aksi tidak dikenal.' }, 400);

    const nextName = body.name !== undefined ? text(body.name) : undefined;
    const nextEmail = body.email !== undefined ? text(body.email).toLowerCase() : undefined;
    const nextRole = body.role !== undefined ? body.role : undefined;
    const nextStatus = body.status !== undefined ? body.status : undefined;

    if (nextEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      return json({ error: 'Email tidak valid.' }, 400);
    }
    if (nextRole !== undefined && !['admin', 'editor', 'viewer'].includes(nextRole)) {
      return json({ error: 'Peran tidak valid.' }, 400);
    }
    if (nextStatus !== undefined && !['active', 'inactive'].includes(nextStatus)) {
      return json({ error: 'Status tidak valid.' }, 400);
    }
    if (target.id === caller.user.id) {
      if (nextRole && nextRole !== 'admin') return json({ error: 'Anda tidak dapat menurunkan peran akun sendiri.' }, 400);
      if (nextStatus === 'inactive') return json({ error: 'Anda tidak dapat menonaktifkan akun sendiri.' }, 400);
    }

    const patch: Record<string, unknown> = {};
    if (nextName !== undefined) patch.user_metadata = { full_name: nextName };
    if (nextRole !== undefined) patch.app_metadata = { role: nextRole };
    if (nextEmail !== undefined && nextEmail !== (target.email || '').toLowerCase()) {
      patch.email = nextEmail;
      patch.email_confirm = true;
    }
    if (nextStatus !== undefined) patch.ban_duration = nextStatus === 'inactive' ? '876000h' : 'none';

    const { data: updated, error: updateError } = await supabase.auth.admin.updateUserById(userId, patch);
    if (updateError) return json({ error: updateError.message }, 400);
    return json({ user: normalizeUser(updated.user) });
  } catch (error) {
    console.error(error);
    return json({ error: error instanceof Error ? error.message : 'Aksi pengguna gagal.' }, 500);
  }
});
