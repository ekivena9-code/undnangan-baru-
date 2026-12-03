import { useEffect, useMemo, useState } from 'react';
import { Landmark, MessageCircle } from 'lucide-react';
import type { AffiliateCommission } from '../../data/types';
import { listMyAffiliateCommissions } from '../../services/affiliate';
import { useDatabase } from '../../services/store';
import { rupiah, shortDate } from '../../utils/format';
import { EmptyState, PageHeader, StatCard, StatusPill } from '../../admin/ui';

const STATUS_LABEL: Record<AffiliateCommission['status'], string> = {
  due: 'Belum dibayar',
  invoiced: 'Sudah ditagih',
  paid: 'Lunas',
  void: 'Dibatalkan',
};

export function AffiliateFinancePage() {
  const db = useDatabase();
  const [commissions, setCommissions] = useState<AffiliateCommission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listMyAffiliateCommissions()
      .then((rows) => {
        if (active) setCommissions(rows);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Data komisi tidak dapat dimuat.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totals = useMemo(
    () => ({
      due: commissions.filter((item) => item.status === 'due' || item.status === 'invoiced').reduce((sum, item) => sum + item.baseAmount, 0),
      paid: commissions.filter((item) => item.status === 'paid').reduce((sum, item) => sum + item.baseAmount, 0),
    }),
    [commissions],
  );

  const adminWa = (db.settings.whatsapp || '').replace(/\D/g, '');
  const waLink = adminWa
    ? `https://wa.me/${adminWa}?text=${encodeURIComponent(
        `Halo admin bydreamy, saya affiliate. Saya ingin konfirmasi pembayaran komisi sebesar ${rupiah(totals.due)}.`,
      )}`
    : '';

  const bank = db.settings;
  const hasBank = Boolean(bank.bankName || bank.bankAccountNumber || bank.bankAccountHolder);

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Keuangan"
        title="Komisi Affiliate"
        description="Komisi dihitung dari harga dasar template per pesanan aktif. Admin akan mengirim tagihan lewat WhatsApp."
      />

      {error && <p className="adm-notice adm-notice--error" role="alert">{error}</p>}

      <div className="adm-stats">
        <StatCard label="Komisi belum dibayar" value={rupiah(totals.due)} meta="Due + sudah ditagih" tone="gold" />
        <StatCard label="Komisi lunas" value={rupiah(totals.paid)} meta="Sudah dikonfirmasi admin" tone="green" />
        <StatCard label="Jumlah pesanan aktif" value={commissions.filter((item) => item.status !== 'void').length} meta="Satu komisi per pesanan" />
      </div>

      <section className="adm-panel">
        <div className="adm-panel__head">
          <div>
            <h2 className="adm-panel__title">Rekening pembayaran komisi</h2>
            <p className="adm-panel__desc">Transfer komisi ke rekening platform berikut, lalu konfirmasi ke admin.</p>
          </div>
          {waLink ? (
            <a className="adm-btn adm-btn--dark adm-btn--sm" href={waLink} target="_blank" rel="noreferrer">
              <MessageCircle size={14} /> Konfirmasi via WhatsApp
            </a>
          ) : null}
        </div>
        <div className="adm-bank-card">
          <Landmark size={18} />
          {hasBank ? (
            <div>
              <strong>{bank.bankName}</strong>
              <p className="adm-bank-card__number">{bank.bankAccountNumber}</p>
              <small>a.n. {bank.bankAccountHolder}</small>
            </div>
          ) : (
            <p>Rekening platform belum diisi admin. Hubungi admin untuk instruksi pembayaran.</p>
          )}
        </div>
      </section>

      {loading ? (
        <p className="adm-note">Memuat komisi…</p>
      ) : commissions.length === 0 ? (
        <EmptyState title="Belum ada komisi" description="Komisi muncul setelah pesanan pelanggan diaktifkan." />
      ) : (
        <section className="adm-panel">
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Pesanan</th>
                  <th>Status</th>
                  <th>Jatuh tempo</th>
                  <th>Catatan admin</th>
                  <th className="is-right">Komisi</th>
                </tr>
              </thead>
              <tbody>
                {commissions.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.orderId}</strong>
                      <small>Dibuat {shortDate(item.createdAt)}</small>
                    </td>
                    <td><StatusPill status={STATUS_LABEL[item.status]} /></td>
                    <td>{item.dueAt ? shortDate(item.dueAt) : '-'}</td>
                    <td>{item.note || '-'}</td>
                    <td className="is-right">
                      {rupiah(item.baseAmount)}
                      {item.status === 'paid' && item.paidAt ? <small>Lunas {shortDate(item.paidAt)}</small> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="adm-note">
        Komisi = harga dasar template, bukan harga jual. Selisih harga jual dengan harga dasar menjadi margin toko
        dan tidak ditagihkan.
      </div>
    </div>
  );
}
