import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Konfigurasi ${name} belum tersedia.`);
  return value;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'Method tidak diizinkan.' }, 405);

  try {
    const supabase = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'));
    const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') || '';
    const { data: caller, error: authError } = await supabase.auth.getUser(token);
    if (authError || !caller.user || caller.user.app_metadata?.role !== 'admin') {
      return json({ error: 'Hanya admin yang dapat mengelola affiliate.' }, 403);
    }

    const body = await request.json();
    const action = text(body.action);
    const siteUrl = (Deno.env.get('SITE_URL') || request.headers.get('origin') || '').replace(/\/$/, '');
    const redirectTo = siteUrl ? `${siteUrl}/affiliate/activate` : undefined;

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

    if (action === 'create') {
      const name = text(body.name);
      const email = text(body.email).toLowerCase();
      const slug = slugify(text(body.slug) || name);
      if (!name || !email || !slug) return json({ error: 'Nama, email, dan slug wajib diisi.' }, 400);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Email tidak valid.' }, 400);

      const { data: affiliate, error: insertError } = await supabase
        .from('affiliates')
        .insert({
          name,
          slug,
          email,
          wa_number: text(body.waNumber),
          storefront_title: text(body.storefrontTitle) || name,
          storefront_description: text(body.storefrontDescription),
          logo_url: text(body.logoUrl),
          bank_name: text(body.bankName),
          bank_account_number: text(body.bankAccountNumber),
          bank_account_holder: text(body.bankAccountHolder),
          notes: text(body.notes),
          status: body.status === 'active' ? 'active' : 'pending',
          activated_at: body.status === 'active' ? new Date().toISOString() : null,
        })
        .select('*')
        .single();
      if (insertError || !affiliate) {
        return json({ error: insertError?.message || 'Affiliate tidak dapat dibuat.' }, 400);
      }

      let authUserId: string | null = null;
      let createdAuthUser = false;
      try {
        const { data: created, error: createError } = await supabase.auth.admin.createUser({
          email,
          email_confirm: true,
          user_metadata: { full_name: name },
          app_metadata: { role: 'affiliate', affiliate_id: affiliate.id },
        });
        if (created?.user) {
          authUserId = created.user.id;
          createdAuthUser = true;
        } else {
          const { data: users } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
          const existing = users?.users.find((user) => user.email?.toLowerCase() === email);
          if (!existing) throw new Error(createError?.message || 'Akun login affiliate tidak dapat dibuat.');
          authUserId = existing.id;
        }

        const { error: metaError } = await supabase.auth.admin.updateUserById(authUserId, {
          app_metadata: { role: 'affiliate', affiliate_id: affiliate.id },
          user_metadata: { full_name: name },
        });
        if (metaError) throw metaError;

        await supabase.from('affiliates').update({ auth_user_id: authUserId }).eq('id', affiliate.id);
        const activation = await sendActivation(email);
        return json({ affiliate: { ...affiliate, auth_user_id: authUserId }, ...activation });
      } catch (error) {
        if (createdAuthUser && authUserId) {
          await supabase.auth.admin.deleteUser(authUserId);
        }
        await supabase.from('affiliates').delete().eq('id', affiliate.id);
        throw error;
      }
    }

    const affiliateId = Number(body.affiliateId);
    if (!Number.isSafeInteger(affiliateId) || affiliateId <= 0) {
      return json({ error: 'ID affiliate tidak valid.' }, 400);
    }
    const { data: current, error: currentError } = await supabase
      .from('affiliates')
      .select('*')
      .eq('id', affiliateId)
      .maybeSingle();
    if (currentError || !current) return json({ error: 'Affiliate tidak ditemukan.' }, 404);

    if (action === 'reset_password') {
      const activation = await sendActivation(current.email);
      return json({ affiliate: current, ...activation });
    }

    if (action !== 'update') return json({ error: 'Aksi tidak dikenal.' }, 400);

    const patch: Record<string, unknown> = {};
    if (body.name !== undefined) patch.name = text(body.name);
    if (body.slug !== undefined) patch.slug = slugify(text(body.slug));
    if (body.email !== undefined) patch.email = text(body.email).toLowerCase();
    if (body.waNumber !== undefined) patch.wa_number = text(body.waNumber);
    if (body.storefrontTitle !== undefined) patch.storefront_title = text(body.storefrontTitle);
    if (body.storefrontDescription !== undefined) patch.storefront_description = text(body.storefrontDescription);
    if (body.logoUrl !== undefined) patch.logo_url = text(body.logoUrl);
    if (body.bankName !== undefined) patch.bank_name = text(body.bankName);
    if (body.bankAccountNumber !== undefined) patch.bank_account_number = text(body.bankAccountNumber);
    if (body.bankAccountHolder !== undefined) patch.bank_account_holder = text(body.bankAccountHolder);
    if (body.notes !== undefined) patch.notes = text(body.notes);
    if (body.status !== undefined) {
      const status = body.status === 'active' || body.status === 'suspended' ? body.status : 'pending';
      patch.status = status;
      patch.activated_at = status === 'active' ? new Date().toISOString() : current.activated_at;
      patch.suspended_at = status === 'suspended' ? new Date().toISOString() : null;
    }
    if (Object.keys(patch).length) {
      const { error } = await supabase.from('affiliates').update(patch).eq('id', affiliateId);
      if (error) return json({ error: error.message }, 400);
    }

    if (current.auth_user_id) {
      const authPatch: Record<string, unknown> = {
        app_metadata: { role: 'affiliate', affiliate_id: affiliateId },
        user_metadata: { full_name: patch.name ?? current.name },
      };
      // Jangan menyentuh ban bila status tidak diubah; "none" akan membuka
      // kembali akun yang sedang disuspend saat admin hanya memperbaiki data.
      if (patch.status !== undefined) {
        authPatch.ban_duration = patch.status === 'suspended' ? '876000h' : 'none';
      }
      if (patch.email && patch.email !== current.email) {
        authPatch.email = patch.email;
        authPatch.email_confirm = true;
      }
      const { error } = await supabase.auth.admin.updateUserById(current.auth_user_id, authPatch);
      if (error) return json({ error: error.message }, 400);
    }

    const { data: updated } = await supabase.from('affiliates').select('*').eq('id', affiliateId).maybeSingle();
    return json({ affiliate: updated });
  } catch (error) {
    console.error(error);
    return json({ error: error instanceof Error ? error.message : 'Aksi affiliate gagal.' }, 500);
  }
});
