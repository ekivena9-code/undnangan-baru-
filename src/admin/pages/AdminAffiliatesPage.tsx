import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Plus, RefreshCw, Search } from 'lucide-react';
import type { AffiliateRecord } from '../../data/types';
import { createAffiliate, listAffiliates, type ManageAffiliateResult } from '../../services/affiliate';
import { shortDate } from '../../utils/format';
import { Field, Modal, PageHeader, StatusPill } from '../ui';

interface CreateForm {
  name: string;
  slug: string;
  email: string;
  waNumber: string;
  storefrontTitle: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  notes: string;
  status: 'pending' | 'active';
}

const EMPTY: CreateForm = {
  name: '',
  slug: '',
  email: '',
  waNumber: '',
  storefrontTitle: '',
  bankName: '',
  bankAccountNumber: '',
  bankAccountHolder: '',
  notes: '',
  status: 'pending',
};

export function AdminAffiliatesPage() {
  const [affiliates, setAffiliates] = useState<AffiliateRecord[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<CreateForm>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ManageAffiliateResult | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setAffiliates(await listAffiliates());
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Daftar affiliate tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const created = await createAffiliate({
        ...form,
        storefrontDescription: '',
        logoUrl: '',
      });
      setResult(created);
      setNotice(`Affiliate ${form.name} dibuat. Tautan aktivasi ${created.email_sent ? 'dikirim lewat email' : 'siap disalin'}.`);
      setOpen(false);
      setForm(EMPTY);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Affiliate tidak dapat dibuat.');
    } finally {
      setBusy(false);
    }
  };

  const visible = affiliates.filter((item) => {
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return `${item.name} ${item.email} ${item.slug}`.toLowerCase().includes(term);
  });

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Jaringan Penjualan"
        title="Affiliate"
        description="Buat akun mitra, atur rekening toko, dan pantau statusnya. Akun hanya dapat dibuat admin."
        actions={
          <>
            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => void load()} disabled={loading}>
              <RefreshCw size={15} /> Muat Ulang
            </button>
            <button type="button" className="adm-btn adm-btn--dark" onClick={() => { setOpen(true); setResult(null); }}>
              <Plus size={15} /> Affiliate Baru
            </button>
          </>
        }
      />

      {notice && <p className="adm-notice adm-notice--ok" role="status">{notice}</p>}
      {error && <p className="adm-notice adm-notice--error" role="alert">{error}</p>}

      {result?.activation_link && (
        <div className="adm-alert adm-alert--success">
          <span>Tautan aktivasi untuk diteruskan ke affiliate:</span>
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => void navigator.clipboard.writeText(result.activation_link || '')}>
            <Copy size={14} /> Salin tautan
          </button>
          {result.email_error && <small>Email gagal: {result.email_error}</small>}
        </div>
      )}

      <section className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-search">
            <Search size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari affiliate…" aria-label="Cari affiliate" />
          </div>
          <p className="adm-price-summary">
            {affiliates.length} affiliate · {affiliates.filter((item) => item.status === 'active').length} aktif
          </p>
        </div>

        {loading ? (
          <p className="adm-note">Memuat affiliate…</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Affiliate</th>
                  <th>Storefront</th>
                  <th>Status</th>
                  <th>Bergabung</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                      <small>{item.email} · {item.waNumber || 'WA belum diisi'}</small>
                    </td>
                    <td>
                      <a href={`/a/${item.slug}`} target="_blank" rel="noreferrer">/a/{item.slug}</a>
                    </td>
                    <td><StatusPill status={item.status} /></td>
                    <td>{shortDate(item.createdAt)}</td>
                    <td>
                      <Link to={`/admin/affiliates/${item.id}`} className="adm-btn adm-btn--ghost adm-btn--sm">Kelola</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={open}
        title="Buat affiliate baru"
        description="Akun login affiliate dibuat otomatis. Tautan aktivasi dapat dikirim lewat email atau disalin manual."
        onClose={() => setOpen(false)}
        wide
      >
        <form onSubmit={create}>
          <div className="adm-form-grid">
            <Field label="Nama affiliate">
              <input className="adm-input-plain" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
            </Field>
            <Field label="Slug toko" hint="Kosongkan untuk dibuat otomatis dari nama.">
              <input className="adm-input-plain" value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} placeholder="undangan-bunga" />
            </Field>
            <Field label="Email login">
              <input className="adm-input-plain" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
            </Field>
            <Field label="Nomor WhatsApp">
              <input className="adm-input-plain" value={form.waNumber} onChange={(event) => setForm({ ...form, waNumber: event.target.value })} />
            </Field>
            <Field label="Judul storefront">
              <input className="adm-input-plain" value={form.storefrontTitle} onChange={(event) => setForm({ ...form, storefrontTitle: event.target.value })} />
            </Field>
            <Field label="Status awal">
              <select className="adm-input-plain" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as CreateForm['status'] })}>
                <option value="pending">Pending (belum tampil)</option>
                <option value="active">Aktif</option>
              </select>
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
          <div className="adm-modal__actions">
            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setOpen(false)}>Batal</button>
            <button type="submit" className="adm-btn adm-btn--dark" disabled={busy}>
              {busy ? 'Membuat…' : 'Buat Affiliate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
