import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Copy, ExternalLink, RefreshCw, XCircle } from 'lucide-react';
import type { OrderRecord } from '../../data/types';
import { getPaymentProofUrl, listMyAffiliateOrders } from '../../services/affiliate';
import { reviewPaymentProof, type ReviewResult } from '../../services/checkout';
import { rupiah, shortDate } from '../../utils/format';
import { EmptyState, PageHeader, StatusPill } from '../../admin/ui';

const PAYMENT_LABEL: Record<string, string> = {
  unpaid: 'Belum transfer',
  pending: 'Bukti menunggu',
  settlement: 'Dana masuk',
  failed: 'Gagal',
  expired: 'Kedaluwarsa',
};

export function AffiliateOrdersPage() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<ReviewResult | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setOrders(await listMyAffiliateOrders());
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Pesanan tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openProof = async (path: string) => {
    try {
      const url = await getPaymentProofUrl(path);
      if (url) window.open(url, '_blank', 'noopener');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Bukti transfer tidak dapat dibuka.');
    }
  };

  const decide = async (order: OrderRecord, action: 'activate' | 'hold' | 'activate_manual') => {
    const prompt =
      action === 'hold'
        ? 'Tandai dana belum masuk? Pelanggan perlu mengunggah bukti baru.'
        : action === 'activate_manual'
          ? 'Aktifkan pesanan tanpa bukti transfer? Pastikan dana sudah benar-benar masuk ke rekening toko.'
          : 'Aktifkan undangan untuk pesanan ini? Pastikan dana sudah masuk ke rekening toko.';
    if (!window.confirm(prompt)) return;

    setBusyId(order.id);
    setError(null);
    setMessage(null);
    setReview(null);
    try {
      const result = await reviewPaymentProof(order.id, action);
      setMessage(
        action === 'hold'
          ? `Pesanan ${order.id} ditandai belum dibayar.`
          : `Pesanan ${order.id} diaktifkan. Pelanggan menerima tautan pembuatan password.`,
      );
      if (action !== 'hold') setReview(result);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Keputusan pembayaran gagal.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Penjualan"
        title="Pesanan Toko"
        description="Periksa bukti transfer pelanggan, lalu aktifkan undangan setelah dana masuk ke rekening toko."
        actions={
          <button type="button" className="adm-btn adm-btn--ghost" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={15} /> Muat Ulang
          </button>
        }
      />

      {message && <p className="adm-notice adm-notice--ok" role="status">{message}</p>}
      {error && <p className="adm-notice adm-notice--error" role="alert">{error}</p>}

      {review?.activation_link && (
        <div className="adm-alert adm-alert--success">
          <span>Tautan aktivasi pelanggan (bisa dikirim manual via WhatsApp):</span>
          <button
            type="button"
            className="adm-btn adm-btn--ghost adm-btn--sm"
            onClick={() => void navigator.clipboard.writeText(review.activation_link || '')}
          >
            <Copy size={14} /> Salin tautan
          </button>
          {review.commission_error && <small>Catatan komisi: {review.commission_error}</small>}
        </div>
      )}

      {loading ? (
        <p className="adm-note">Memuat pesanan…</p>
      ) : orders.length === 0 ? (
        <EmptyState title="Belum ada pesanan" description="Pesanan dari storefront akan muncul di sini." />
      ) : (
        <section className="adm-panel">
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Pesanan</th>
                  <th>Pelanggan</th>
                  <th>Pembayaran</th>
                  <th className="is-right">Nilai</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const activated = Boolean(order.activatedAt);
                  const payment = order.paymentStatus || 'unpaid';
                  return (
                    <tr key={order.id}>
                      <td>
                        <strong>{order.id}</strong>
                        <small>{shortDate(order.date)} · {order.packageName}</small>
                      </td>
                      <td>
                        {order.customerName}
                        <small>{order.email} · {order.phone}</small>
                      </td>
                      <td>
                        <StatusPill status={PAYMENT_LABEL[payment] || payment} />
                        {activated ? <small>Undangan aktif</small> : null}
                      </td>
                      <td className="is-right">{rupiah(order.total || 0)}</td>
                      <td>
                        <div className="adm-row-actions">
                          {order.proofPath ? (
                            <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => void openProof(order.proofPath!)}>
                              <ExternalLink size={14} /> Bukti
                            </button>
                          ) : null}
                          {!activated && payment === 'pending' ? (
                            <>
                              <button
                                type="button"
                                className="adm-btn adm-btn--dark adm-btn--sm"
                                disabled={busyId === order.id}
                                onClick={() => void decide(order, 'activate')}
                              >
                                <CheckCircle2 size={14} /> Aktifkan
                              </button>
                              <button
                                type="button"
                                className="adm-btn adm-btn--danger-ghost adm-btn--sm"
                                disabled={busyId === order.id}
                                onClick={() => void decide(order, 'hold')}
                              >
                                <XCircle size={14} /> Belum masuk
                              </button>
                            </>
                          ) : null}
                          {!activated && payment !== 'pending' ? (
                            <button
                              type="button"
                              className="adm-btn adm-btn--ghost adm-btn--sm"
                              disabled={busyId === order.id}
                              onClick={() => void decide(order, 'activate_manual')}
                            >
                              <CheckCircle2 size={14} /> Aktifkan manual
                            </button>
                          ) : null}
                          {activated && order.invitationId ? (
                            <a className="adm-btn adm-btn--ghost adm-btn--sm" href={`/affiliate/preview/${order.invitationId}`} target="_blank" rel="noreferrer">
                              <ExternalLink size={14} /> Pratinjau
                            </a>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="adm-note">
        Komisi sebesar harga dasar template otomatis dicatat setelah pesanan diaktifkan. Harga dasar ditentukan admin
        dan tidak ditampilkan di dashboard ini.
      </div>
    </div>
  );
}
