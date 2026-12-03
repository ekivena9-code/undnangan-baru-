import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Copy, ExternalLink, KeyRound, Save, UserX } from 'lucide-react';
import type { AffiliateCommission, AffiliateRecord, OrderRecord, PageRecord } from '../../data/types';
import {
  getAffiliate,
  listAffiliateCommissions,
  listAffiliateOrders,
  listAffiliatePages,
  resetAffiliatePassword,
  updateAffiliate,
  type AffiliateInput,
} from '../../services/affiliate';
import { rupiah, shortDate } from '../../utils/format';
import { EmptyState, Field, PageHeader, StatCard, StatusPill } from '../ui';

type Form = Omit<AffiliateInput, 'status'> & { status: AffiliateRecord['status'] };

function toForm(affiliate: AffiliateRecord): Form {
  return {
    name: affiliate.name,
    slug: affiliate.slug,
    email: affiliate.email,
    waNumber: affiliate.waNumber,
    storefrontTitle: affiliate.storefrontTitle,
    storefrontDescription: affiliate.storefrontDescription,
    logoUrl: affiliate.logoUrl,
    bankName: affiliate.bankName,
    bankAccountNumber: affiliate.bankAccountNumber,
    bankAccountHolder: affiliate.bankAccountHolder,
    notes: affiliate.notes,
    status: affiliate.status,
  };
}

export function AdminAffiliateDetailPage() {
  const { id = '' } = useParams();
  const affiliateId = Number(id);
  const [affiliate, setAffiliate] = useState<AffiliateRecord | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [commissions, setCommissions] = useState<AffiliateCommission[]>([]);
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activationLink, setActivationLink] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [profile, orderRows, commissionRows, pageRows] = await Promise.all([
        getAffiliate(affiliateId),
        listAffiliateOrders(affiliateId),
        listAffiliateCommissions(affiliateId),
        listAffiliatePages(affiliateId),
      ]);
      setAffiliate(profile);
      setForm(profile ? toForm(profile) : null);
      setOrders(orderRows);
      setCommissions(commissionRows);
      setPages(pageRows);
      setError(profile ? null : 'Affiliate tidak ditemukan.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Data affiliate tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, [affiliateId]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const result = await updateAffiliate(affiliateId, form);
      if (result.affiliate) {
        setAffiliate(result.affiliate);
        setForm(toForm(result.affiliate));
      }
      setNotice('Data affiliate tersimpan.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Data affiliate tidak dapat disimpan.');
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (status: AffiliateRecord['status']) => {
    if (!form) return;
    const label = status === 'suspended' ? 'nonaktifkan' : status === 'active' ? 'aktifkan' : 'kembalikan ke pending';
    if (!window.confirm(`Yakin ${label} affiliate ini? Akses login dan storefront akan mengikuti status baru.`)) return;
    setBusy(true);
    setError(null);
    try {
      const result = await updateAffiliate(affiliateId, { ...form, status });
      setAffiliate(result.affiliate || null);
      setForm(result.affiliate ? toForm(result.affiliate) : { ...form, status });
      setNotice(`Status affiliate diubah menjadi ${status}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Status affiliate tidak dapat diubah.');
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    if (!window.confirm('Kirim tautan pembuatan password baru ke email affiliate ini?')) return;
    setBusy(true);
    setError(null);
    setActivationLink(null);
    try {
      const result = await resetAffiliatePassword(affiliateId);
      setActivationLink(result.activation_link || null);
      setNotice(result.email_sent ? 'Tautan reset password dikirim lewat email.' : 'Tautan reset password dibuat. Salin dan teruskan manual.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Tautan reset password tidak dapat dibuat.');
    } finally {
      setBusy(false);
    }
  };

  const totals = {
    gross: orders.reduce((sum, order) => sum + (order.total || 0), 0),
    due: commissions
      .filter((item) => item.status === 'due' || item.status === 'invoiced')
      .reduce((sum, item) => sum + item.baseAmount, 0),
    paid: commissions.filter((item) => item.status === 'paid').reduce((sum, item) => sum + item.baseAmount, 0),
  };

  if (loading) {
    return <div className="adm-page"><p className="adm-note">Memuat affiliate…</p></div>;
  }

  if (!affiliate || !form) {
    return (
      <div className="adm-page">
        <PageHeader title="Affiliate tidak ditemukan" />
        {error && <p className="adm-notice adm-notice--error" role="alert">{error}</p>}
        <Link to="/admin/affiliates" className="adm-btn adm-btn--ghost">Kembali ke daftar</Link>
      </div>
    );
  }

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Affiliate"
        title={affiliate.name}
        description={`Storefront /a/${affiliate.slug} · akun dibuat ${shortDate(affiliate.createdAt)}`}
        actions={
          <>
            <a className="adm-btn adm-btn--ghost" href={`/a/${affiliate.slug}`} target="_blank" rel="noreferrer">
              <ExternalLink size={15} /> Lihat Toko
            </a>
            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => void resetPassword()} disabled={busy}>
              <KeyRound size={15} /> Reset Password
            </button>
            {affiliate.status === 'active' ? (
              <button type="button" className="adm-btn adm-btn--danger-ghost" onClick={() => void setStatus('suspended')} disabled={busy}>
                <UserX size={15} /> Nonaktifkan
              </button>
            ) : (
              <button type="button" className="adm-btn adm-btn--dark" onClick={() => void setStatus('active')} disabled={busy}>
                Aktifkan
              </button>
            )}
          </>
        }
      />

      {notice && <p className="adm-notice adm-notice--ok" role="status">{notice}</p>}
      {error && <p className="adm-notice adm-notice--error" role="alert">{error}</p>}
      {activationLink && (
        <div className="adm-alert adm-alert--success">
          <span>Tautan aktivasi/reset password:</span>
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => void navigator.clipboard.writeText(activationLink)}>
            <Copy size={14} /> Salin tautan
          </button>
        </div>
      )}

      <div className="adm-stats">
        <StatCard label="Pesanan" value={orders.length} meta="Semua pesanan affiliate" />
        <StatCard label="Penjualan" value={rupiah(totals.gross)} meta="Total harga jual" tone="green" />
        <StatCard label="Komisi belum dibayar" value={rupiah(totals.due)} meta="Perlu ditagih" tone="gold" />
        <StatCard label="Komisi lunas" value={rupiah(totals.paid)} />
      </div>

      <form className="adm-panel" onSubmit={save}>
        <div className="adm-panel__head">
          <div>
            <h2 className="adm-panel__title">Data affiliate</h2>
            <p className="adm-panel__desc">Admin dapat mengubah seluruh data toko dan rekening affiliate.</p>
          </div>
          <StatusPill status={affiliate.status} />
        </div>
        <div className="adm-form-grid">
          <Field label="Nama">
            <input className="adm-input-plain" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          </Field>
          <Field label="Slug toko">
            <input className="adm-input-plain" value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} required />
          </Field>
          <Field label="Email login">
            <input className="adm-input-plain" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
          </Field>
          <Field label="WhatsApp">
            <input className="adm-input-plain" value={form.waNumber} onChange={(event) => setForm({ ...form, waNumber: event.target.value })} />
          </Field>
          <Field label="Judul storefront">
            <input className="adm-input-plain" value={form.storefrontTitle} onChange={(event) => setForm({ ...form, storefrontTitle: event.target.value })} />
          </Field>
          <Field label="Status">
            <select className="adm-input-plain" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as Form['status'] })}>
              <option value="pending">Pending</option>
              <option value="active">Aktif</option>
              <option value="suspended">Nonaktif</option>
            </select>
          </Field>
          <Field label="Deskripsi storefront" full>
            <textarea className="adm-input-plain" rows={2} value={form.storefrontDescription} onChange={(event) => setForm({ ...form, storefrontDescription: event.target.value })} />
          </Field>
          <Field label="URL logo" full>
            <input className="adm-input-plain" value={form.logoUrl} onChange={(event) => setForm({ ...form, logoUrl: event.target.value })} />
          </Field>
          <Field label="Nama bank">
            <input className="adm-input-plain" value={form.bankName} onChange={(event) => setForm({ ...form, bankName: event.target.value })} />
          </Field>
          <Field label="Nomor rekening">
            <input className="adm-input-plain" value={form.bankAccountNumber} onChange={(event) => setForm({ ...form, bankAccountNumber: event.target.value })} />
          </Field>
          <Field label="Pemilik rekening">
            <input className="adm-input-plain" value={form.bankAccountHolder} onChange={(event) => setForm({ ...form, bankAccountHolder: event.target.value })} />
          </Field>
          <Field label="Catatan internal" full>
            <textarea className="adm-input-plain" rows={2} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          </Field>
        </div>
        <button type="submit" className="adm-btn adm-btn--dark" disabled={busy}>
          <Save size={15} /> {busy ? 'Menyimpan…' : 'Simpan Perubahan'}
        </button>
      </form>

      <section className="adm-panel">
        <div className="adm-panel__head">
          <div>
            <h2 className="adm-panel__title">Undangan milik affiliate</h2>
            <p className="adm-panel__desc">Semua halaman ini tetap dapat diedit penuh lewat editor admin.</p>
          </div>
          <Link to="/admin/affiliate-pages" className="adm-btn adm-btn--ghost adm-btn--sm">Semua halaman affiliate</Link>
        </div>
        {pages.length === 0 ? (
          <EmptyState title="Belum ada undangan" description="Halaman undangan dibuat otomatis saat pesanan affiliate diaktifkan." />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Undangan</th>
                  <th>Status</th>
                  <th>Diperbarui</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pages.map((page) => (
                  <tr key={page.id}>
                    <td><strong>{page.label}</strong><small>{page.route}</small></td>
                    <td><StatusPill status={page.status} /></td>
                    <td>{page.updatedAt ? shortDate(page.updatedAt) : '-'}</td>
                    <td>
                      <div className="adm-row-actions">
                        <Link to={`/admin/pages/${page.id}`} className="adm-btn adm-btn--ghost adm-btn--sm">Edit</Link>
                        <a href={`/admin/preview/${page.id}`} target="_blank" rel="noreferrer" className="adm-btn adm-btn--ghost adm-btn--sm">Pratinjau</a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="adm-panel">
        <div className="adm-panel__head">
          <div>
            <h2 className="adm-panel__title">Komisi terakhir</h2>
            <p className="adm-panel__desc">Tagihan komisi dikelola di halaman keuangan affiliate.</p>
          </div>
          <Link to="/admin/affiliate-finance" className="adm-btn adm-btn--ghost adm-btn--sm">Kelola komisi</Link>
        </div>
        {commissions.length === 0 ? (
          <EmptyState title="Belum ada komisi" />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Pesanan</th>
                  <th>Status</th>
                  <th>Jatuh tempo</th>
                  <th className="is-right">Komisi</th>
                </tr>
              </thead>
              <tbody>
                {commissions.slice(0, 6).map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.orderId}</strong></td>
                    <td><StatusPill status={item.status} /></td>
                    <td>{item.dueAt ? shortDate(item.dueAt) : '-'}</td>
                    <td className="is-right">{rupiah(item.baseAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
