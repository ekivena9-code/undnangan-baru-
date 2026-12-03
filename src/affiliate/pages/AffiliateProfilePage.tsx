import { useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, Save } from 'lucide-react';
import type { AffiliateRecord } from '../../data/types';
import { getMyAffiliate, updateMyAffiliateProfile } from '../../services/affiliate';
import { Field, PageHeader } from '../../admin/ui';

interface ProfileForm {
  name: string;
  slug: string;
  waNumber: string;
  storefrontTitle: string;
  storefrontDescription: string;
  logoUrl: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
}

const EMPTY: ProfileForm = {
  name: '',
  slug: '',
  waNumber: '',
  storefrontTitle: '',
  storefrontDescription: '',
  logoUrl: '',
  bankName: '',
  bankAccountNumber: '',
  bankAccountHolder: '',
};

function toForm(affiliate: AffiliateRecord): ProfileForm {
  return {
    name: affiliate.name,
    slug: affiliate.slug,
    waNumber: affiliate.waNumber,
    storefrontTitle: affiliate.storefrontTitle,
    storefrontDescription: affiliate.storefrontDescription,
    logoUrl: affiliate.logoUrl,
    bankName: affiliate.bankName,
    bankAccountNumber: affiliate.bankAccountNumber,
    bankAccountHolder: affiliate.bankAccountHolder,
  };
}

export function AffiliateProfilePage({ storeSlug }: { storeSlug: string }) {
  const [form, setForm] = useState<ProfileForm>(EMPTY);
  const [affiliate, setAffiliate] = useState<AffiliateRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getMyAffiliate()
      .then((row) => {
        if (!active) return;
        setAffiliate(row);
        if (row) setForm(toForm(row));
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Profil tidak dapat dimuat.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      await updateMyAffiliateProfile({
        name: form.name,
        slug: form.slug,
        wa_number: form.waNumber,
        storefront_title: form.storefrontTitle,
        storefront_description: form.storefrontDescription,
        logo_url: form.logoUrl,
        bank_name: form.bankName,
        bank_account_number: form.bankAccountNumber,
        bank_account_holder: form.bankAccountHolder,
      });
      setNotice('Profil toko tersimpan.');
      const refreshed = await getMyAffiliate();
      if (refreshed) {
        setAffiliate(refreshed);
        setForm(toForm(refreshed));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Profil toko tidak dapat disimpan.');
    } finally {
      setBusy(false);
    }
  };

  const set = (patch: Partial<ProfileForm>) => {
    setForm((current) => ({ ...current, ...patch }));
    setNotice(null);
    setError(null);
  };

  const slug = form.slug || storeSlug;

  if (loading) {
    return <div className="adm-page"><p className="adm-note">Memuat profil toko…</p></div>;
  }

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Toko"
        title="Profil & Rekening Toko"
        description="Informasi ini tampil di storefront dan dipakai pelanggan untuk transfer pembayaran."
        actions={
          slug ? (
            <a className="adm-btn adm-btn--ghost" href={`/a/${slug}`} target="_blank" rel="noreferrer">
              <ExternalLink size={15} /> Buka Toko
            </a>
          ) : undefined
        }
      />

      {notice && <p className="adm-notice adm-notice--ok" role="status">{notice}</p>}
      {error && <p className="adm-notice adm-notice--error" role="alert">{error}</p>}
      {affiliate && affiliate.status !== 'active' ? (
        <p className="adm-notice adm-notice--error" role="alert">
          Status toko: <strong>{affiliate.status}</strong>. Storefront baru dapat diakses pelanggan setelah admin
          mengaktifkan akun.
        </p>
      ) : null}

      <form className="adm-panel" onSubmit={submit}>
        <div className="adm-form-grid">
          <Field label="Nama pemilik / toko">
            <input className="adm-input-plain" value={form.name} onChange={(event) => set({ name: event.target.value })} required />
          </Field>
          <Field label="Alamat toko (slug)" hint="Huruf kecil, angka, dan tanda hubung. Contoh: undangan-bunga.">
            <input className="adm-input-plain" value={form.slug} onChange={(event) => set({ slug: event.target.value })} required />
          </Field>
          <Field label="Nomor WhatsApp">
            <input className="adm-input-plain" value={form.waNumber} onChange={(event) => set({ waNumber: event.target.value })} placeholder="08xxxxxxxxxx" />
          </Field>
          <Field label="Judul storefront">
            <input className="adm-input-plain" value={form.storefrontTitle} onChange={(event) => set({ storefrontTitle: event.target.value })} />
          </Field>
          <Field label="Deskripsi storefront" full>
            <textarea
              className="adm-input-plain"
              rows={3}
              value={form.storefrontDescription}
              onChange={(event) => set({ storefrontDescription: event.target.value })}
            />
          </Field>
          <Field label="URL logo" hint="Opsional. Bisa memakai URL media bydreamy." full>
            <input className="adm-input-plain" value={form.logoUrl} onChange={(event) => set({ logoUrl: event.target.value })} placeholder="/wp-content/uploads/..." />
          </Field>
        </div>

        <h2 className="adm-panel__title">Rekening penerima pembayaran</h2>
        <p className="adm-panel__desc">Pelanggan mentransfer harga jual ke rekening ini. Pastikan datanya benar.</p>
        <div className="adm-form-grid">
          <Field label="Nama bank">
            <input className="adm-input-plain" value={form.bankName} onChange={(event) => set({ bankName: event.target.value })} placeholder="BCA" />
          </Field>
          <Field label="Nomor rekening">
            <input className="adm-input-plain" value={form.bankAccountNumber} onChange={(event) => set({ bankAccountNumber: event.target.value })} />
          </Field>
          <Field label="Pemilik rekening">
            <input className="adm-input-plain" value={form.bankAccountHolder} onChange={(event) => set({ bankAccountHolder: event.target.value })} />
          </Field>
        </div>

        <button type="submit" className="adm-btn adm-btn--dark" disabled={busy}>
          <Save size={15} /> {busy ? 'Menyimpan…' : 'Simpan Profil'}
        </button>
      </form>
    </div>
  );
}
