/**
 * QA: simpan snapshot dashboard (`replace_site_data`) tidak boleh menghapus
 * pesanan yang tidak ada di snapshot — pesanan hasil checkout publik yang
 * dibuat setelah dashboard terbuka harus tetap hidup.
 *
 * Cara kerja: bangun payload snapshot yang mencerminkan isi database saat ini
 * (jadi penulisan ulang bersifat idempoten), lalu tambah satu pesanan checkout
 * BARU yang tidak ada di payload. Setelah `replace_site_data` dipanggil sebagai
 * admin, pesanan baru itu harus masih ada.
 *
 * Peringatan: menulis ke proyek Supabase LIVE. Kunci admin dipakai sebagai
 * cadangan ke capture/qa/ sebelum menulis, dan data uji dihapus di akhir.
 *
 * Jalankan:
 *   node scripts/qa_replace_site_data.mjs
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

const TABLES = [
  'categories',
  'pages',
  'media',
  'orders',
  'customers',
  'users',
  'navigation',
  'footer_columns',
];

/** Ambil seluruh tabel yang ikut snapshot, apa adanya (snake_case). */
async function readAll() {
  const data = {};
  for (const table of TABLES) {
    const { data: rows, error } = await admin.from(table).select('*');
    if (error) throw new Error(`${table}: ${error.message}`);
    data[table] = rows || [];
  }
  const { data: settings, error: settingsError } = await admin
    .from('site_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();
  if (settingsError) throw new Error(`site_settings: ${settingsError.message}`);
  data.settings = settings || {};
  const { data: links, error: linksError } = await admin.from('footer_links').select('*');
  if (linksError) throw new Error(`footer_links: ${linksError.message}`);
  data.footer_links = links || [];
  return data;
}

/** Susun payload persis seperti yang dikirim dashboard (toSitePayload). */
function buildPayload(state, deletedOrderIds = []) {
  const footer = state.footer_columns.map((column) => ({
    ...column,
    links: state.footer_links.filter((link) => link.column_id === column.id),
  }));
  return {
    categories: state.categories,
    pages: state.pages,
    media: state.media,
    orders: state.orders,
    customers: state.customers,
    users: state.users,
    settings: state.settings,
    navigation: state.navigation,
    footer,
    deletedOrderIds,
  };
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

let testOrderId = null;
try {
  fs.mkdirSync('capture/qa', { recursive: true });
  const before = await readAll();
  fs.writeFileSync('capture/qa/snapshot-backup.json', JSON.stringify(before, null, 2));

  const template = before.pages.find((page) => page.kind === 'template' && page.status === 'published' && Number(page.price) > 0);
  if (!template) throw new Error('Tidak ada template terbit berharga untuk uji checkout.');

  const snapshotPayload = buildPayload(before);
  const ordersBefore = before.orders.length;

  // Pesanan BARU setelah dashboard "terbuka" — sengaja tidak ada di payload.
  const { data: created, error: createError } = await admin.rpc('create_checkout_order', {
    p_template_id: template.id,
    p_customer_name: 'QA Snapshot',
    p_email: `qa-snapshot-${Date.now()}@example.com`,
    p_phone: '6281234567890',
    p_checkout_key: crypto.randomUUID(),
  });
  if (createError || !created?.[0]?.order_id) {
    throw new Error(`Pesanan uji gagal dibuat: ${createError?.message || 'kosong'}`);
  }
  testOrderId = created[0].order_id;
  check('persiapan: pesanan checkout baru dibuat (di luar snapshot)', Boolean(testOrderId), testOrderId);

  const asAdmin = await adminClient();
  const { error: saveError } = await asAdmin.rpc('replace_site_data', { payload: snapshotPayload });
  check('simpan snapshot berhasil', !saveError, saveError?.message || '');

  const afterSave = await readAll();
  const survived = afterSave.orders.some((order) => order.id === testOrderId);
  check('pesanan di luar snapshot TIDAK terhapus (perbaikan inti)', survived, `orders ${ordersBefore} -> ${afterSave.orders.length}`);
  check(
    'jumlah pesanan tidak berkurang saat menyimpan',
    afterSave.orders.length === ordersBefore + 1,
    `${ordersBefore} -> ${afterSave.orders.length}`,
  );
  check(
    'tabel lain utuh (tidak ada yang ikut terhapus)',
    afterSave.pages.length === before.pages.length
      && afterSave.categories.length === before.categories.length
      && afterSave.media.length === before.media.length
      && afterSave.footer_links.length === before.footer_links.length,
    `pages ${before.pages.length}->${afterSave.pages.length}, media ${before.media.length}->${afterSave.media.length}`,
  );

  // Hapus lewat dashboard tetap bekerja: persis seperti deleteOrder di klien,
  // pesanan dibuang dari daftar sekaligus id-nya dicatat di deletedOrderIds.
  const afterOrderRemoved = {
    ...afterSave,
    orders: afterSave.orders.filter((order) => order.id !== testOrderId),
  };
  const { error: deleteError } = await asAdmin.rpc('replace_site_data', {
    payload: buildPayload(afterOrderRemoved, [testOrderId]),
  });
  const afterDelete = await readAll();
  check(
    'hapus pesanan lewat dashboard tetap bekerja (deletedOrderIds)',
    !deleteError && !afterDelete.orders.some((order) => order.id === testOrderId),
    deleteError?.message || '',
  );
} catch (error) {
  check('alur tidak berhenti karena error', false, error instanceof Error ? error.message : String(error));
} finally {
  if (testOrderId) await admin.from('orders').delete().eq('id', testOrderId);
}

fs.writeFileSync(
  'capture/qa/replace-site-data-report.json',
  JSON.stringify({ failed, total: results.length, results }, null, 2),
);
console.log(`\n${results.length - failed}/${results.length} pemeriksaan lulus.`);
process.exit(failed ? 1 : 0);
