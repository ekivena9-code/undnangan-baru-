import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, MessageCircle, RefreshCw } from 'lucide-react';
import type { AffiliateCommission, AffiliateFinanceSummary } from '../../data/types';
import {
  getAffiliateFinance,
  listAllCommissions,
  listAffiliates,
  updateCommission,
} from '../../services/affiliate';
import { rupiah, shortDate } from '../../utils/format';
import { EmptyState, PageHeader, StatCard, StatusPill } from '../ui';

const STATUS_LABEL: Record<AffiliateCommission['status'], string> = {
  due: 'Belum dibayar',
  invoiced: 'Sudah ditagih',
  paid: 'Lunas',
  void: 'Dibatalkan',
};

function billingLink(waNumber: string, affiliate: AffiliateFinanceSummary) {
  const digits = (waNumber || '').replace(/\D/g, '');
  if (!digits) return '';
  const message = [
    `Halo ${affiliate.name}, ini tagihan komisi bydreamy.`,
    `Pesanan aktif: ${affiliate.orderCount}`,
    `Komisi belum dibayar: ${rupiah(affiliate.commissionDue)}`,
    affiliate.commissionPaid > 0 ? `Sudah dibayar: ${rupiah(affiliate.commissionPaid)}` : '',
    '',
    'Silakan transfer ke rekening platform bydreamy, lalu kirim bukti transfer ke admin.',
  ]
    .filter(Boolean)
    .join('\n');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function AdminAffiliateFinancePage() {
  const [finance, setFinance] = useState<AffiliateFinanceSummary[]>([]);
  const [commissions, setCommissions] = useState<AffiliateCommission[]>([]);
  const [names, setNames] = useState<Record<number, string>>({});
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [summary, ledger, affiliates] = await Promise.all([
        getAffiliateFinance(),
        listAllCommissions(),
        listAffiliates(),
      ]);
      setFinance(summary);
      setCommissions(ledger);
      setNames(Object.fromEntries(affiliates.map((item) => [item.id, item.name])) as Record<number, string>);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Rekap komisi tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(
    () => ({
      due: finance.reduce((sum, item) => sum + item.commissionDue, 0),
      paid: finance.reduce((sum, item) => sum + item.commissionPaid, 0),
      gross: finance.reduce((sum, item) => sum + item.gross, 0),
    }),
    [finance],
  );

  const visible = filter === 'all' ? commissions : commissions.filter((item) => String(item.affiliateId) === filter);

  const decide = async (commission: AffiliateCommission, status: AffiliateCommission['status']) => {
    const note =
      status === 'void'
        ? window.prompt('Alasan membatalkan komisi ini?', commission.note) || ''
        : status === 'paid'
          ? window.prompt('Catatan pembayaran (opsional):', commission.note) || ''
          : commission.note;
    setBusyId(commission.id);
    setError(null);
    setNotice(null);
    try {
      await updateCommission(commission.id, status, note);
      setNotice(`Komisi ${commission.orderId} ditandai ${STATUS_LABEL[status].toLowerCase()}.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Status komisi tidak dapat diubah.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Keuangan"
        title="Komisi Affiliate"
        description="Rekap tagihan komisi per affiliate. Kirim tagihan lewat WhatsApp dan tandai pelunasannya."
        actions={
          <button type="button" className="adm-btn adm-btn--ghost" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={15} /> Muat Ulang
          </button>
        }
      />

      {notice && <p className="adm-notice adm-notice--ok" role="status">{notice}</p>}
      {error && <p className="adm-notice adm-notice--error" role="alert">{error}</p>}

      <div className="adm-stats">
        <StatCard label="Total penjualan affiliate" value={rupiah(totals.gross)} meta="Harga jual seluruh pesanan" />
        <StatCard label="Komisi belum dibayar" value={rupiah(totals.due)} meta="Due + sudah ditagih" tone="gold" />
        <StatCard label="Komisi lunas" value={rupiah(totals.paid)} tone="green" />
      </div>

      <section className="adm-panel">
        <div className="adm-panel__head">
          <div>
            <h2 className="adm-panel__title">Rekap per affiliate</h2>
            <p className="adm-panel__desc">Komisi dihitung dari harga dasar template per pesanan aktif.</p>
          </div>
        </div>
        {loading ? (
          <p className="adm-note">Memuat rekap…</p>
        ) : finance.length === 0 ? (
          <EmptyState title="Belum ada affiliate" />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Affiliate</th>
                  <th>Status</th>
                  <th className="is-right">Pesanan</th>
                  <th className="is-right">Penjualan</th>
                  <th className="is-right">Komisi belum bayar</th>
                  <th className="is-right">Komisi lunas</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {finance.map((item) => {
                  const link = billingLink(item.waNumber, item);
                  return (
                    <tr key={item.affiliateId}>
                      <td><strong>{item.name}</strong><small>/a/{item.slug}</small></td>
                      <td><StatusPill status={item.status} /></td>
                      <td className="is-right">{item.orderCount}</td>
                      <td className="is-right">{rupiah(item.gross)}</td>
                      <td className="is-right">{rupiah(item.commissionDue)}</td>
                      <td className="is-right">{rupiah(item.commissionPaid)}</td>
                      <td>
                        <div className="adm-row-actions">
                          {link ? (
                            <a
                              className="adm-btn adm-btn--dark adm-btn--sm"
                              href={link}
                              target="_blank"
                              rel="noreferrer"
                              onClick={() => setFilter(String(item.affiliateId))}
                            >
                              <MessageCircle size={14} /> Tagih WA
                            </a>
                          ) : (
                            <small>WA belum diisi</small>
                          )}
                          <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setFilter(String(item.affiliateId))}>
                            Lihat komisi
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="adm-panel">
        <div className="adm-panel__head">
          <div>
            <h2 className="adm-panel__title">Ledger komisi</h2>
            <p className="adm-panel__desc">Satu baris per pesanan. Tandai “ditagih” saat WhatsApp dikirim, “lunas” setelah dana masuk.</p>
          </div>
          <select className="adm-input-plain" value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter affiliate">
            <option value="all">Semua affiliate</option>
            {finance.map((item) => (
              <option key={item.affiliateId} value={item.affiliateId}>{item.name}</option>
            ))}
          </select>
        </div>
        {visible.length === 0 ? (
          <EmptyState title="Belum ada komisi" description="Komisi tercatat otomatis saat pesanan affiliate diaktifkan." />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Pesanan</th>
                  <th>Affiliate</th>
                  <th>Status</th>
                  <th>Jatuh tempo</th>
                  <th>Pengingat</th>
                  <th className="is-right">Komisi</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.orderId}</strong><small>Dibuat {shortDate(item.createdAt)}</small></td>
                    <td>{names[item.affiliateId] || `#${item.affiliateId}`}</td>
                    <td><StatusPill status={STATUS_LABEL[item.status]} /></td>
                    <td>{item.dueAt ? shortDate(item.dueAt) : '-'}</td>
                    <td>{item.reminderCount > 0 ? `${item.reminderCount}×` : '-'}</td>
                    <td className="is-right">{rupiah(item.baseAmount)}</td>
                    <td>
                      <div className="adm-row-actions">
                        {item.status !== 'paid' && item.status !== 'void' ? (
                          <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" disabled={busyId === item.id} onClick={() => void decide(item, 'invoiced')}>
                            Ditagih
                          </button>
                        ) : null}
                        {item.status !== 'paid' && item.status !== 'void' ? (
                          <button type="button" className="adm-btn adm-btn--dark adm-btn--sm" disabled={busyId === item.id} onClick={() => void decide(item, 'paid')}>
                            <CheckCircle2 size={14} /> Lunas
                          </button>
                        ) : null}
                        {item.status !== 'void' ? (
                          <button type="button" className="adm-btn adm-btn--danger-ghost adm-btn--sm" disabled={busyId === item.id} onClick={() => void decide(item, 'void')}>
                            Batalkan
                          </button>
                        ) : null}
                      </div>
                    </td>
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
