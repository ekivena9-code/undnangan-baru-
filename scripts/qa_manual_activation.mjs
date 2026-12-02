/**
 * QA: admin bisa mengaktifkan pesanan checkout tanpa bukti transfer upload
 * (`activate_manual`), sementara jalur normal (`activate`) tetap menolak
 * pesanan yang belum mengunggah bukti.
 *
 * Peringatan: menulis ke proyek Supabase LIVE. Pesanan/undangan/akun uji
 * dihapus di akhir.
 *
 * Jalankan:
 *   node scripts/qa_manual_activation.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const ADMIN_EMAIL = process.env.QA_ADMIN_EMAIL || 'admin@bydreamy.local';

function readEnvFile() {
  const file = path.resolve('.env');
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z0-9_]+)\s*=\s*(.*)$/);
    if (match) out[match[1]] = match[2].trim();
  }
  return out;
}

const env = readEnvFile();
const SUPABASE_URL = process.env.QA_SUPABASE_URL || env.VITE_SUPABASE_URL;
const ANON_KEY = process.env.QA_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
const SERVICE_KEY = process.env.QA_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) {
  console.error('VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY tidak ditemukan di .env.');
  process.exit(2);
}

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

const results = [];
let failed = 0;
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failed += 1;
}

/** Ambil access token admin lewat tautan recovery (tanpa perlu password). */
async function adminClient() {
  const { data: link, error } = await admin.auth.admin.generateLink({ type: 'recovery', email: ADMIN_EMAIL });
  if (error || !link?.properties?.action_link) {
    throw new Error(`Tautan admin gagal dibuat: ${error?.message || 'kosong'}`);
  }
  const res = await fetch(link.properties.action_link, { redirect: 'manual' });
  const location = res.headers.get('location');
  const hash = location ? new URL(location).hash.replace(/^#/, '') : '';
  const params = new URLSearchParams(hash);
  const access = params.get('access_token');
  const refresh = params.get('refresh_token');
  if (!access) throw new Error('Access token admin tidak ditemukan pada tautan recovery.');
  const client = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } });
  const { error: sessionError } = await client.auth.setSession({ access_token: access, refresh_token: refresh || '' });
  if (sessionError) throw new Error(`Sesi admin tidak bisa dipasang: ${sessionError.message}`);
  return client;
}

const TEST_EMAIL = `qa-manual-${Date.now()}@example.com`;
let testOrderId = null;
let invitationId = null;
let authUserId = null;

try {
  const { data: templates } = await admin
    .from('pages')
    .select('id, price, status, kind')
    .eq('kind', 'template')
    .eq('status', 'published')
    .gt('price', 0)
    .limit(1);
  const template = templates?.[0];
  if (!template) throw new Error('Tidak ada template terbit berharga untuk uji.');

  // 1) Pesanan checkout tanpa bukti (unpaid).
  const { data: created, error: createError } = await admin.rpc('create_checkout_order', {
    p_template_id: template.id,
    p_customer_name: 'QA Manual',
    p_email: TEST_EMAIL,
    p_phone: '6281234567890',
    p_checkout_key: crypto.randomUUID(),
  });
  if (createError || !created?.[0]?.order_id) {
    throw new Error(`Pesanan uji gagal dibuat: ${createError?.message || 'kosong'}`);
  }
  testOrderId = created[0].order_id;
  check('persiapan: pesanan tanpa bukti dibuat', Boolean(testOrderId), testOrderId);

  const asAdmin = await adminClient();

  // 2) Jalur normal harus tetap menolak (belum ada bukti).
  const normal = await asAdmin.functions.invoke('review-payment-proof', {
    body: { orderId: testOrderId, action: 'activate' },
  });
  const normalBlocked = Boolean(normal.error) || Boolean(normal.data?.error);
  check(
    'jalur normal tetap menolak pesanan tanpa bukti',
    normalBlocked,
    String(normal.data?.error || normal.error?.message || ''),
  );

  // 3) Aktivasi manual harus berhasil.
  const manual = await asAdmin.functions.invoke('review-payment-proof', {
    body: { orderId: testOrderId, action: 'activate_manual' },
  });
  const manualData = manual.data;
  check(
    'aktivasi manual mengaktifkan pesanan tanpa bukti',
    !manual.error && manualData?.activated === true,
    String(manualData?.error || manual.error?.message || ''),
  );
  invitationId = manualData?.invitation_id ?? null;
  check('undangan pelanggan dibuat', Boolean(invitationId), String(invitationId ?? ''));

  const link = manualData?.activation_link;
  const decodedLink = typeof link === 'string' ? decodeURIComponent(link) : '';
  check(
    'tautan aktivasi dibuat tanpa kirim email',
    typeof link === 'string' && link.includes('type=recovery') && decodedLink.includes('/admin/activate'),
    `${String(link || '').slice(0, 55)}… (redirect: ${decodedLink.includes('/admin/activate') ? 'ok' : 'tidak ada'})`,
  );

  const { data: orderRow } = await admin
    .from('orders')
    .select('payment_status, activated_at, invitation_id, auth_user_id')
    .eq('id', testOrderId)
    .maybeSingle();
  authUserId = orderRow?.auth_user_id ?? null;
  check(
    'pesanan tersimpan sebagai aktif + settlement',
    orderRow?.payment_status === 'settlement'
      && Boolean(orderRow?.activated_at)
      && orderRow?.invitation_id === invitationId,
    JSON.stringify(orderRow),
  );
  check('akun pelanggan tertaut', Boolean(authUserId), String(authUserId ?? ''));

  // 4) Akun baru bisa login (email terkonfirmasi sejak dibuat).
  if (authUserId) {
    const { data: userList } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const user = userList?.users.find((item) => item.id === authUserId);
    check(
      'akun ber-email terkonfirmasi & role editor',
      Boolean(user?.email_confirmed_at) && user?.app_metadata?.role === 'editor',
      `confirmed=${Boolean(user?.email_confirmed_at)}, role=${user?.app_metadata?.role}`,
    );
  }
} catch (error) {
  check('alur tidak berhenti karena error', false, error instanceof Error ? error.message : String(error));
} finally {
  if (invitationId) await admin.from('pages').delete().eq('id', invitationId);
  if (testOrderId) await admin.from('orders').delete().eq('id', testOrderId);
  if (authUserId) await admin.auth.admin.deleteUser(authUserId);
}

fs.mkdirSync('capture/qa', { recursive: true });
fs.writeFileSync(
  'capture/qa/manual-activation-report.json',
  JSON.stringify({ failed, total: results.length, results }, null, 2),
);
console.log(`\n${results.length - failed}/${results.length} pemeriksaan lulus.`);
process.exit(failed ? 1 : 0);
