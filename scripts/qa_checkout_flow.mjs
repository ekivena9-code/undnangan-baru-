/**
 * QA alur pesanan end-to-end: checkout -> unggah bukti transfer -> aktivasi
 * admin -> buat password -> login sebagai editor undangan.
 *
 * Tautan email tidak dibaca dari inbox. Tautan recovery dibuat lewat Admin API
 * (`auth.admin.generateLink`) supaya langkah "klik tautan dari email" tetap
 * teruji tanpa bergantung pada SMTP atau kotak masuk asli.
 *
 * Peringatan: skrip ini menulis ke proyek Supabase LIVE (satu pesanan, satu
 * undangan, satu akun uji) lalu menghapusnya lagi di akhir.
 *
 * Jalankan:
 *   node scripts/qa_checkout_flow.mjs
 *
 * Bila QA_ADMIN_PASSWORD tidak diisi, sesi admin dibuat dari tautan recovery
 * (via Service Role), jadi skrip tidak menyimpan password admin.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createClient } from '@supabase/supabase-js';

/** Cari chrome.exe Playwright yang benar-benar terpasang (versi folder bisa berubah). */
function findChrome() {
  if (process.env.QA_CHROME) return process.env.QA_CHROME;
  const root = path.join(os.homedir(), 'AppData', 'Local', 'ms-playwright');
  if (fs.existsSync(root)) {
    for (const dir of fs.readdirSync(root).filter((name) => name.startsWith('chromium-'))) {
      for (const sub of ['chrome-win64', 'chrome-win']) {
        const candidate = path.join(root, dir, sub, 'chrome.exe');
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  throw new Error(`Chromium Playwright tidak ditemukan di ${root}. Set QA_CHROME ke path chrome.exe.`);
}

const CHROME = findChrome();
const BASE = (process.env.QA_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const TEMPLATE_SLUG = process.env.QA_TEMPLATE_SLUG || 'demo-heritage-series-sandhayu';
const ADMIN_EMAIL = process.env.QA_ADMIN_EMAIL || 'admin@bydreamy.local';
const ADMIN_PASSWORD = process.env.QA_ADMIN_PASSWORD;

// Login admin: pakai password bila disediakan; kalau tidak, pakai tautan recovery
// yang dibuat lewat Service Role supaya skrip tetap jalan tanpa password admin.
const USE_ADMIN_PASSWORD = Boolean(ADMIN_PASSWORD);

// Kredensial Supabase diambil dari .env (bukan disimpan di repo sebagai kode).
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
const SERVICE_KEY = process.env.QA_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('VITE_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY tidak ditemukan di .env.');
  process.exit(2);
}

// 1x1 PNG: cukup sebagai "bukti transfer" agar lolos validasi tipe & ukuran.
const PROOF_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

const stamp = Date.now();
const QA_EMAIL = process.env.QA_EMAIL || `qa-checkout-${stamp}@example.com`;
const QA_PASSWORD = `Qa-${stamp}-pass`;
const QA_NAME = 'QA Pengantin';

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

const results = [];
let failed = 0;
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failed += 1;
}

/** Ikuti tautan verifikasi Supabase tanpa membuka browser, lalu pindahkan ke domain uji. */
async function resolveRecoveryUrl(actionLink) {
  const res = await fetch(actionLink, { redirect: 'manual' });
  const location = res.headers.get('location');
  if (!location) throw new Error(`Tautan recovery tidak mengembalikan Location (HTTP ${res.status}).`);
  const target = new URL(location);
  return {
    pathname: target.pathname,
    hash: target.hash,
    url: `${BASE}${target.pathname}${target.search}${target.hash}`,
  };
}

/** Masuk sebagai admin: lewat form (bila password tersedia) atau tautan recovery. */
async function signInAdmin(adminPage) {
  if (USE_ADMIN_PASSWORD) {
    await adminPage.goto(`${BASE}/admin`, { waitUntil: 'domcontentloaded' });
    await adminPage.getByLabel('Email', { exact: true }).fill(ADMIN_EMAIL);
    await adminPage.getByLabel('Password', { exact: true }).fill(ADMIN_PASSWORD);
    await adminPage.getByRole('button', { name: /Masuk Dashboard/ }).click();
    return;
  }

  const { data: link, error } = await admin.auth.admin.generateLink({
    type: 'recovery',
    email: ADMIN_EMAIL,
    options: { redirectTo: `${BASE}/admin/activate` },
  });
  if (error || !link?.properties?.action_link) {
    throw new Error(`Tautan login admin gagal dibuat: ${error?.message || 'kosong'}`);
  }
  const recovery = await resolveRecoveryUrl(link.properties.action_link);
  // Muat tautan lebih dulu supaya supabase-js menyimpan sesi admin, lalu dashboard.
  await adminPage.goto(recovery.url, { waitUntil: 'domcontentloaded' });
  // supabase-js menulis sesi secara asinkron; jangan pindah sebelum tersimpan.
  await adminPage
    .waitForFunction(
      () => Object.keys(localStorage).some((key) => key.startsWith('sb-') && key.endsWith('-auth-token')),
      { timeout: 10000 },
    )
    .catch(() => null);
  await adminPage.goto(`${BASE}/admin`, { waitUntil: 'domcontentloaded' });
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const created = { orderId: null, invitationId: null, authUserId: null, proofPath: null };
let emailWarning = null;

try {
  // ------------------------------------------------- 1. checkout dari situs publik
  const shopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const shop = await shopCtx.newPage();
  shop.setDefaultTimeout(15000);

  await shop.goto(`${BASE}/checkout/${TEMPLATE_SLUG}`, { waitUntil: 'domcontentloaded' });
  await shop.fill('#checkout-name', QA_NAME);
  await shop.fill('#checkout-email', QA_EMAIL);
  await shop.fill('#checkout-phone', '6281234567890');
  await shop.getByRole('button', { name: /Lanjut ke Pembayaran/ }).click();

  await shop.waitForURL(/\/checkout\/status\?/, { timeout: 20000 });
  const statusUrl = new URL(shop.url());
  const orderId = statusUrl.searchParams.get('order');
  const token = statusUrl.searchParams.get('token');
  created.orderId = orderId;
  check('checkout: pesanan dibuat dan diarahkan ke halaman status', Boolean(orderId && token), orderId || '');

  // ------------------------------------------------- 2. unggah bukti transfer
  await shop.setInputFiles('input[aria-label="Pilih bukti transfer"]', {
    name: 'bukti-qa.png',
    mimeType: 'image/png',
    buffer: PROOF_PNG,
  });
  await shop.getByRole('button', { name: /Kirim Bukti Transfer/ }).click();
  await shop.waitForSelector('.proof-form__ok', { timeout: 20000 }).catch(() => null);

  const { data: afterProof } = await admin
    .from('orders')
    .select('payment_status, proof_path')
    .eq('id', orderId)
    .maybeSingle();
  created.proofPath = afterProof?.proof_path || null;
  check(
    'bukti transfer: tersimpan dan pesanan menunggu pemeriksaan',
    afterProof?.payment_status === 'pending' && Boolean(afterProof?.proof_path),
    `status=${afterProof?.payment_status}`,
  );

  // ------------------------------------------------- 3. admin aktifkan pesanan
  const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const adminPage = await adminCtx.newPage();
  adminPage.setDefaultTimeout(15000);
  await signInAdmin(adminPage);
  await adminPage.waitForSelector('.adm-shell', { timeout: 20000 });

  await adminPage.goto(`${BASE}/admin/payments`, { waitUntil: 'domcontentloaded' });
  const row = adminPage.locator('tbody tr', { hasText: orderId });
  await row.waitFor({ timeout: 20000 });
  check('pembayaran: pesanan muncul di antrean admin', (await row.count()) > 0, orderId);
  await row.getByRole('button', { name: 'Aktifkan' }).click();
  await adminPage.waitForSelector('.adm-notice--ok', { timeout: 25000 });
  const notice = (await adminPage.locator('.adm-notice--ok').innerText()).trim();
  check('pembayaran: admin berhasil mengaktifkan pesanan', /diaktifkan/i.test(notice), notice);
  if (/gagal dikirim/i.test(notice)) emailWarning = notice;

  const { data: activated } = await admin
    .from('orders')
    .select('invitation_id, auth_user_id, activated_at, payment_status, proof_path')
    .eq('id', orderId)
    .maybeSingle();
  created.invitationId = activated?.invitation_id ?? null;
  created.authUserId = activated?.auth_user_id ?? null;
  created.proofPath = activated?.proof_path ?? created.proofPath;
  check(
    'aktivasi: undangan + akun pelanggan dibuat',
    Boolean(activated?.invitation_id && activated?.auth_user_id && activated?.activated_at),
    `invitation=${activated?.invitation_id} user=${activated?.auth_user_id}`,
  );

  // ------------------------------------------------- 4. tautan email -> buat password
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: 'recovery',
    email: QA_EMAIL,
    options: { redirectTo: `${BASE}/admin/activate` },
  });
  if (linkError || !link?.properties?.action_link) {
    throw new Error(`Tautan recovery gagal dibuat: ${linkError?.message || 'kosong'}`);
  }
  const recovery = await resolveRecoveryUrl(link.properties.action_link);
  check(
    'tautan email: diarahkan ke /admin/activate',
    recovery.pathname === '/admin/activate',
    recovery.pathname,
  );

  const userCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const userPage = await userCtx.newPage();
  userPage.setDefaultTimeout(20000);
  await userPage.goto(recovery.url, { waitUntil: 'domcontentloaded' });
  // Regresi inti: sesi recovery sudah ada, halaman buat password tetap harus tampil.
  const passwordHeading = userPage.getByRole('heading', { name: /Buat password akunmu/ });
  await passwordHeading.waitFor({ timeout: 20000 }).catch(() => null);
  check(
    'halaman aktivasi: form buat password tampil (tidak dilempar ke /admin)',
    await passwordHeading.isVisible().catch(() => false),
    userPage.url(),
  );

  await userPage.getByLabel('Password baru').fill(QA_PASSWORD);
  await userPage.getByLabel('Ulangi password').fill(QA_PASSWORD);
  await userPage.getByRole('button', { name: 'Aktifkan Akun' }).click();
  const done = userPage.getByRole('heading', { name: /Akun siap digunakan/ });
  await done.waitFor({ timeout: 20000 }).catch(() => null);
  check('halaman aktivasi: password tersimpan', await done.isVisible().catch(() => false));
  await userCtx.close();

  // ------------------------------------------------- 5. login pakai password baru
  const loginCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const loginPage = await loginCtx.newPage();
  loginPage.setDefaultTimeout(25000);
  await loginPage.goto(`${BASE}/admin`, { waitUntil: 'domcontentloaded' });
  await loginPage.getByLabel('Email', { exact: true }).fill(QA_EMAIL);
  await loginPage.getByLabel('Password', { exact: true }).fill(QA_PASSWORD);
  await loginPage.getByRole('button', { name: /Masuk Dashboard/ }).click();
  await loginPage
    .waitForURL(new RegExp(`/admin/invitations/${created.invitationId}$`), { timeout: 25000 })
    .catch(() => null);
  check(
    'login editor: diarahkan ke dashboard undangannya sendiri',
    new RegExp(`/admin/invitations/${created.invitationId}$`).test(loginPage.url()),
    loginPage.url(),
  );
  const navLabels = await loginPage.locator('.adm-nav a').allTextContents().catch(() => []);
  check(
    'login editor: menu admin bisnis tidak terlihat',
    navLabels.length > 0 && !navLabels.some((label) => /Pembayaran|Pesanan|Pengguna|Media/.test(label)),
    navLabels.join(', '),
  );
  await loginCtx.close();
  await adminCtx.close();
  await shopCtx.close();
} catch (error) {
  check('alur tidak berhenti karena error', false, error instanceof Error ? error.message : String(error));
} finally {
  // ------------------------------------------------- 6. pembersihan data uji
  if (created.orderId) await admin.from('orders').delete().eq('id', created.orderId);
  if (created.invitationId) await admin.from('pages').delete().eq('id', created.invitationId);
  if (created.authUserId) await admin.auth.admin.deleteUser(created.authUserId).catch(() => {});
  if (created.proofPath) await admin.storage.from('payment-proofs').remove([created.proofPath]);
  await browser.close();
}

if (emailWarning) console.log(`\nPERINGATAN email: ${emailWarning}`);

fs.mkdirSync('capture/qa', { recursive: true });
fs.writeFileSync(
  'capture/qa/checkout-flow-report.json',
  JSON.stringify({ failed, total: results.length, email: QA_EMAIL, created, results }, null, 2),
);
console.log(`\n${results.length - failed}/${results.length} pemeriksaan lulus.`);
process.exit(failed ? 1 : 0);
