import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Landmark } from 'lucide-react';
import { useDatabase } from '../services/store';
import { beginCheckout, newCheckoutKey } from '../services/checkout';
import { getAffiliateStorefront } from '../services/affiliate';
import type { AffiliateStorefront, AffiliateStorefrontTemplate } from '../data/types';
import { rupiah } from '../utils/format';
import { resolveMediaRef } from '../utils/mediaRef';

export function AffiliateCheckoutPage() {
  const { slug = '', templateSlug = '' } = useParams();
  const db = useDatabase();
  const navigate = useNavigate();
  const [store, setStore] = useState<AffiliateStorefront | null>(null);
  const [template, setTemplate] = useState<AffiliateStorefrontTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ customerName: '', email: '', phone: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const checkoutKeyRef = useRef<string | null>(null);
  if (!checkoutKeyRef.current) checkoutKeyRef.current = newCheckoutKey();

  useEffect(() => {
    let active = true;
    setLoading(true);
    getAffiliateStorefront(slug)
      .then((data) => {
        if (!active) return;
        setStore(data);
        setTemplate(data?.templates.find((item) => item.slug === templateSlug) ?? null);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Toko tidak dapat dibuka.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, templateSlug]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!template || !store) return;
    setBusy(true);
    setError(null);
    try {
      const session = await beginCheckout(
        { templateId: template.pageId, ...form, affiliateSlug: store.slug },
        checkoutKeyRef.current!,
      );
      navigate(`/checkout/status?order=${encodeURIComponent(session.orderId)}&token=${encodeURIComponent(session.token)}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Checkout tidak dapat diproses.');
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="site-container site-empty"><h1>Memuat checkout…</h1></div>;
  }

  if (!store || !template) {
    return (
      <div className="site-container site-empty">
        <h1>Template tidak ditemukan</h1>
        <p>Template ini tidak dijual di toko tersebut.</p>
        <Link className="site-btn site-btn--dark" to={`/a/${slug}`}>Kembali ke toko</Link>
      </div>
    );
  }

  const hasBank = Boolean(store.bankName || store.bankAccountNumber || store.bankAccountHolder);

  return (
    <main className="checkout-page">
      <div className="site-container checkout-page__grid">
        <section className="checkout-page__main" aria-labelledby="checkout-title">
          <button type="button" className="checkout-page__back" onClick={() => navigate(-1)}>
            <ArrowLeft size={16} /> Kembali ke template
          </button>
          <p className="site-eyebrow">Checkout toko {store.name}</p>
          <h1 id="checkout-title">Siapkan akses undanganmu.</h1>
          <p className="checkout-page__lead">
            Transfer ke rekening {store.name} di bawah, unggah bukti transfer, lalu penjual akan memeriksa dan
            mengaktifkan akunmu setelah dana masuk.
          </p>

          <form className="checkout-form" onSubmit={submit}>
            <fieldset>
              <legend>Data pemesan</legend>
              <label htmlFor="checkout-name">Nama lengkap <span aria-hidden="true">*</span></label>
              <input id="checkout-name" name="name" value={form.customerName} onChange={(event) => setForm({ ...form, customerName: event.target.value })} autoComplete="name" required minLength={2} maxLength={100} enterKeyHint="next" />
              <label htmlFor="checkout-email">Email untuk akses akun <span aria-hidden="true">*</span></label>
              <input id="checkout-email" name="email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} autoComplete="email" autoCapitalize="none" spellCheck="false" required enterKeyHint="next" />
              <p className="checkout-form__hint">Tautan pembuatan password dikirim ke email ini setelah pesanan diaktifkan.</p>
              <label htmlFor="checkout-phone">Nomor WhatsApp <span aria-hidden="true">*</span></label>
              <input id="checkout-phone" name="tel" type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} autoComplete="tel" inputMode="tel" required minLength={8} maxLength={30} enterKeyHint="done" />
            </fieldset>
            {error && <p className="checkout-form__error" role="alert">{error}</p>}
            <button className="site-btn site-btn--dark checkout-form__submit" type="submit" disabled={busy}>
              {busy ? 'Membuat pesanan…' : <>Lanjut ke Pembayaran <ArrowRight size={16} /></>}
            </button>
            <p className="checkout-form__secure"><Landmark size={15} /> Pembayaran transfer manual ke rekening penjual.</p>
          </form>
        </section>

        <aside className="checkout-summary" aria-label="Ringkasan pesanan">
          <img src={resolveMediaRef(template.thumb, db.media)} alt="" />
          <p>Template pilihan</p>
          <h2>{template.name}</h2>
          <dl>
            <div><dt>Harga</dt><dd>{rupiah(template.price || 0)}</dd></div>
            <div><dt>Penjual</dt><dd>{store.name}</dd></div>
            <div><dt>Akses</dt><dd>Aktif setelah pembayaran dikonfirmasi</dd></div>
          </dl>
          <ul>
            <li><Check size={15} /> Editor undangan pribadi</li>
            <li><Check size={15} /> RSVP & buku tamu</li>
            <li><Check size={15} /> Link undangan siap dibagikan</li>
          </ul>
          <div className="checkout-bank">
            <p className="checkout-bank__title">Rekening tujuan transfer</p>
            {hasBank ? (
              <>
                <strong>{store.bankName}</strong>
                <p className="checkout-bank__number">{store.bankAccountNumber}</p>
                <p>a.n. {store.bankAccountHolder}</p>
              </>
            ) : (
              <p className="checkout-bank__empty">Rekening penjual belum diisi. Hubungi penjual sebelum transfer.</p>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
