import { useMemo, useState } from 'react';
import { CheckCircle2, Copy, ExternalLink, XCircle } from 'lucide-react';
import type { OrderRecord } from '../../data/types';
import { reviewPaymentProof } from '../../services/checkout';
import { supabase } from '../../services/supabase';
import { hydrateAdminData } from '../../services/store/persistence';
import { useDatabase } from '../../services/store';
import { rupiah } from '../../utils/format';
import { PageHeader, StatusPill } from '../ui';

const PAYMENT_LABEL: Record<NonNullable<OrderRecord['paymentStatus']>, string> = {
  unpaid: 'Belum transfer',
  pending: 'Bukti menunggu',
  settlement: 'Dana masuk, belum aktif',
  failed: 'Gagal',
  expired: 'Kedaluwarsa',
};

export function PaymentsPage({ embedded = false }: { embedded?: boolean }) {
  const db = useDatabase();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Tautan aktivasi terakhir, supaya admin bisa menyalinnya kalau email gagal/nihil.
  const [activation, setActivation] = useState<{ orderId: string; link: string; emailSent: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  const awaitingReview = (order: (typeof db.orders)[number]) =>
    Boolean(order.proofPath) && order.paymentStatus === 'pending' && !order.activatedAt;

  const pending = useMemo(() => db.orders.filter(awaitingReview), [db.orders]);
  // Pesanan checkout yang belum aktif tetapi tidak punya bukti untuk diperiksa:
  // dana bisa dipastikan di luar sistem, jadi admin boleh mengaktifkan manual.
  const manual = useMemo(
    () => db.orders.filter((order) => !order.activatedAt && !awaitingReview(order) && Boolean(order.paymentStatus)),
    [db.orders],
  );

  const decide = async (orderId: string, action: 'activate' | 'hold' | 'activate_manual') => {
    setBusyId(orderId);
    setMessage(null);
    setError(null);
    setCopied(false);
    try {
      const result = await reviewPaymentProof(orderId, action);
      await hydrateAdminData();
      if (action !== 'hold' && result.activation_link) {
        setActivation({ orderId, link: result.activation_link, emailSent: result.email_sent !== false });
      } else {
        setActivation(null);
      }
      setMessage(
        action === 'hold'
          ? `Pesanan ${orderId} tetap tidak aktif.`
          : result.email_sent === false
            ? `Pesanan ${orderId} diaktifkan. Email pembuatan password tidak terkirim${result.email_error ? `: ${result.email_error}` : ''} — kirim tautan di bawah ke pelanggan.`
            : `Pesanan ${orderId} diaktifkan${action === 'activate_manual' ? ' secara manual' : ''}.`,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Keputusan pembayaran gagal disimpan.');
    } finally {
      setBusyId(null);
    }
  };

  const copyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setError('Tautan tidak dapat disalin otomatis. Pilih teks tautan lalu salin manual.');
    }
  };

  const openProof = async (path: string) => {
    setError(null);
    if (!supabase) return;
    const { data, error: urlError } = await supabase.storage.from('payment-proofs').createSignedUrl(path, 120);
    if (urlError || !data?.signedUrl) {
      setError(urlError?.message || 'Bukti transfer tidak dapat dibuka.');
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="adm-page">
      {!embedded && (
        <PageHeader
          eyebrow="Bisnis"
          title="Pembayaran"
          description="Periksa bukti transfer pelanggan. Aktifkan hanya jika dana sudah masuk; jika belum, biarkan tidak aktif."
        />
      )}

      {message && <p className="adm-notice adm-notice--ok" role="status">{message}</p>}
      {error && <p className="adm-notice adm-notice--error" role="alert">{error}</p>}

      {activation && (
        <section className="adm-panel">
          <div className="adm-toolbar">
            <h2 className="adm-panel__title">Tautan aktivasi — {activation.orderId}</h2>
          </div>
          <p className="adm-muted">
            {activation.emailSent
              ? 'Email pembuatan password sudah dikirim ke pelanggan. Tautan ini bisa Anda teruskan juga (mis. via WhatsApp) bila email tidak sampai.'
              : 'Email tidak terkirim. Kirim tautan ini ke pelanggan (mis. via WhatsApp) agar ia bisa membuat password lalu mengelola undangannya.'}
          </p>
          <div className="adm-actions">
            <input
              className="adm-input-plain"
              readOnly
              value={activation.link}
              aria-label="Tautan aktivasi pelanggan"
              onFocus={(event) => event.currentTarget.select()}
            />
            <button
              type="button"
              className="adm-btn adm-btn--dark adm-btn--sm"
              onClick={() => void copyLink(activation.link)}
            >
              <Copy size={14} /> {copied ? 'Tersalin' : 'Salin tautan'}
            </button>
          </div>
        </section>
      )}

      <section className="adm-panel">
        <div className="adm-toolbar">
          <h2 className="adm-panel__title">Bukti transfer menunggu pemeriksaan</h2>
          <span className="adm-muted">{pending.length} pesanan</span>
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Pesanan</th>
                <th>Pelanggan</th>
                <th>Total</th>
                <th>Bukti</th>
                <th>Status</th>
                <th className="is-right">Keputusan</th>
              </tr>
            </thead>
            <tbody>
              {pending.map((order) => (
                <tr key={order.id}>
                  <td><strong>{order.id}</strong></td>
                  <td>{order.customerName}<small>{order.email}</small></td>
                  <td>{rupiah(order.total)}</td>
                  <td>
                    <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => void openProof(order.proofPath!)}>
                      <ExternalLink size={14} /> Lihat bukti
                    </button>
                    {order.proofUploadedAt && <small>{new Date(order.proofUploadedAt).toLocaleString('id-ID')}</small>}
                  </td>
                  <td><StatusPill status="Menunggu" /></td>
                  <td>
                    <div className="adm-actions is-right">
                      <button
                        type="button"
                        className="adm-btn adm-btn--dark adm-btn--sm"
                        disabled={busyId === order.id}
                        onClick={() => void decide(order.id, 'activate')}
                      >
                        <CheckCircle2 size={14} /> Aktifkan
                      </button>
                      <button
                        type="button"
                        className="adm-btn adm-btn--ghost adm-btn--sm"
                        disabled={busyId === order.id}
                        onClick={() => void decide(order.id, 'hold')}
                      >
                        <XCircle size={14} /> Belum masuk
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pending.length === 0 && (
          <div className="adm-empty">
            <h3>Tidak ada bukti yang perlu diperiksa</h3>
            <p>Bukti transfer baru akan muncul di sini setelah pelanggan mengunggahnya.</p>
          </div>
        )}
      </section>

      <section className="adm-panel">
        <div className="adm-toolbar">
          <h2 className="adm-panel__title">Aktivasi manual (tanpa bukti upload)</h2>
          <span className="adm-muted">{manual.length} pesanan</span>
        </div>
        <p className="adm-muted">
          Untuk pelanggan yang sudah membayar tetapi belum/tidak mengunggah bukti. Pastikan dana sudah masuk sebelum mengaktifkan.
        </p>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Pesanan</th>
                <th>Pelanggan</th>
                <th>Total</th>
                <th>Status bayar</th>
                <th className="is-right">Keputusan</th>
              </tr>
            </thead>
            <tbody>
              {manual.map((order) => (
                <tr key={order.id}>
                  <td><strong>{order.id}</strong></td>
                  <td>{order.customerName}<small>{order.email}</small></td>
                  <td>{rupiah(order.total)}</td>
                  <td><StatusPill status={PAYMENT_LABEL[order.paymentStatus || 'unpaid']} /></td>
                  <td>
                    <div className="adm-actions is-right">
                      <button
                        type="button"
                        className="adm-btn adm-btn--dark adm-btn--sm"
                        disabled={busyId === order.id}
                        onClick={() => void decide(order.id, 'activate_manual')}
                      >
                        <CheckCircle2 size={14} /> Aktifkan manual
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {manual.length === 0 && (
          <div className="adm-empty">
            <h3>Tidak ada pesanan yang perlu diaktifkan manual</h3>
            <p>Pesanan checkout yang belum dibayar atau sudah diaktifkan tidak muncul di sini.</p>
          </div>
        )}
      </section>
    </div>
  );
}
