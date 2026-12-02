import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Konfigurasi ${name} belum tersedia.`);
  return value;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'Method tidak diizinkan.' }, 405);

  try {
    const supabase = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'));
    const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') || '';
    const { data: caller, error: authError } = await supabase.auth.getUser(token);
    if (authError || !caller.user || caller.user.app_metadata?.role !== 'admin') {
      return json({ error: 'Hanya admin yang dapat memeriksa pembayaran.' }, 403);
    }

    const body = await request.json();
    const orderId = String(body.orderId || '');
    const action = String(body.action || '');
    if (!orderId) return json({ error: 'ID pesanan tidak valid.' }, 400);
    if (action !== 'activate' && action !== 'hold' && action !== 'activate_manual') {
      return json({ error: 'Keputusan tidak dikenal.' }, 400);
    }

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, email, customer_name, auth_user_id, invitation_id, payment_status, proof_path, activated_at')
      .eq('id', orderId)
      .maybeSingle();
    if (orderError || !order) return json({ error: 'Pesanan tidak ditemukan.' }, 404);
    if (order.activated_at) return json({ activated: true, invitation_id: order.invitation_id });
    // Aktivasi manual: admin mengonfirmasi dana di luar sistem (mis. pelanggan
    // telanjur transfer tanpa mengunggah bukti), jadi syarat bukti dilewati.
    const manual = action === 'activate_manual';
    if (!manual) {
      if (!order.proof_path) return json({ error: 'Pelanggan belum mengunggah bukti transfer.' }, 400);
      if (order.payment_status !== 'pending') return json({ error: 'Bukti transfer sedang tidak menunggu pemeriksaan.' }, 400);
    }

    if (action === 'hold') {
      // Dana belum masuk: biarkan akun tidak aktif dan minta pelanggan mengirim bukti baru.
      const { error } = await supabase
        .from('orders')
        .update({ payment_status: 'unpaid' })
        .eq('id', orderId);
      if (error) throw error;
      return json({ activated: false });
    }

    let authUserId = order.auth_user_id as string | null;
    if (!authUserId) {
      const { data: created, error: createError } = await supabase.auth.admin.createUser({
        email: order.email,
        email_confirm: true,
        user_metadata: { full_name: order.customer_name },
      });
      if (created?.user) authUserId = created.user.id;
      else {
        const { data: users } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const existing = users?.users.find((user) => user.email === order.email);
        if (!existing) throw new Error(createError?.message || 'Akun pelanggan tidak dapat dibuat.');
        authUserId = existing.id;
      }
    }

    const { error: statusError } = await supabase
      .from('orders')
      .update({ payment_status: 'settlement' })
      .eq('id', orderId);
    if (statusError) throw statusError;

    const { data: invitationId, error: activationError } = await supabase.rpc('activate_paid_order', {
      p_order_id: orderId,
      p_auth_user_id: authUserId,
    });
    if (activationError || !invitationId) {
      // Kembalikan ke pending agar admin bisa mencoba lagi: antrean pembayaran
      // dan halaman status hanya menerima pesanan dengan status pending.
      await supabase.from('orders').update({ payment_status: 'pending' }).eq('id', orderId);
      throw new Error(activationError?.message || 'Undangan tidak dapat diaktifkan.');
    }

    const { error: metadataError } = await supabase.auth.admin.updateUserById(authUserId, {
      app_metadata: { role: 'editor', page_id: invitationId },
      user_metadata: { full_name: order.customer_name },
    });
    if (metadataError) throw metadataError;

    // Aktivasi sudah tersimpan. Kegagalan pengiriman email (mis. rate limit,
    // SMTP belum dikonfigurasi) tidak boleh membuat admin mengira pesanan gagal
    // diaktifkan.
    // SITE_URL adalah konfigurasi eksplisit untuk domain publik. Kalau belum
    // diisi, pakai origin permintaan (dashboard admin) supaya tautan tetap
    // mengarah ke situs yang benar, bukan gagal diam-diam.
    const siteUrl = (Deno.env.get('SITE_URL') || request.headers.get('origin') || '').replace(/\/$/, '');
    const redirectTo = siteUrl ? `${siteUrl}/admin/activate` : undefined;

    let emailSent = false;
    let emailError: string | null = null;
    try {
      if (!redirectTo) throw new Error('SITE_URL belum dikonfigurasi dan origin permintaan tidak tersedia.');
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(order.email, { redirectTo });
      if (resetError) throw resetError;
      emailSent = true;
    } catch (error) {
      console.error('Gagal mengirim email aktivasi:', error);
      emailError = error instanceof Error ? error.message : String(error);
    }

    // Tautan aktivasi dibuat tanpa mengirim email, supaya admin bisa menyalinnya
    // dan meneruskannya sendiri (mis. via WhatsApp) ketika SMTP belum tersedia.
    let activationLink: string | null = null;
    try {
      const { data: link, error: linkError } = await supabase.auth.admin.generateLink({
        type: 'recovery',
        email: order.email,
        options: redirectTo ? { redirectTo } : undefined,
      });
      if (linkError) throw linkError;
      activationLink = link?.properties?.action_link ?? null;
    } catch (error) {
      console.error('Gagal membuat tautan aktivasi:', error);
    }

    return json({
      activated: true,
      invitation_id: invitationId,
      email_sent: emailSent,
      email_error: emailError,
      activation_link: activationLink,
    });
  } catch (error) {
    console.error(error);
    return json({ error: error instanceof Error ? error.message : 'Pemeriksaan pembayaran gagal.' }, 500);
  }
});
