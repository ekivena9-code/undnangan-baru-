import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock3, ShoppingBag, Store, Wallet } from 'lucide-react';
import type { AffiliateCommission, AffiliateRecord, OrderRecord } from '../../data/types';
import { getMyAffiliate, listMyAffiliateCommissions, listMyAffiliateOrders } from '../../services/affiliate';
import { rupiah, shortDate } from '../../utils/format';
import { Card, EmptyState, PageHeader, StatCard, StatusPill } from '../../admin/ui';

export function AffiliateDashboardPage({ storeSlug }: { storeSlug: string }) {
  const [affiliate, setAffiliate] = useState<AffiliateRecord | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [commissions, setCommissions] = useState<AffiliateCommission[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([getMyAffiliate(), listMyAffiliateOrders(), listMyAffiliateCommissions()])
      .then(([profile, orderRows, commissionRows]) => {
        if (!active) return;
        setAffiliate(profile);
        setOrders(orderRows);
        setCommissions(commissionRows);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Data dashboard tidak dapat dimuat.');
      });
    return () => {
      active = false;
    };
  }, []);

  const summary = useMemo(() => {
    const activeOrders = orders.filter((order) => order.status !== 'cancelled');
    return {
      orderCount: activeOrders.length,
      gross: activeOrders.reduce((total, order) => total + (order.total || 0), 0),
      due: commissions
        .filter((item) => item.status === 'due' || item.status === 'invoiced')
        .reduce((total, item) => total + item.baseAmount, 0),
      paid: commissions
        .filter((item) => item.status === 'paid')
        .reduce((total, item) => total + item.baseAmount, 0),
    };
  }, [orders, commissions]);

  const bankReady = Boolean(affiliate?.bankName && affiliate.bankAccountNumber && affiliate.bankAccountHolder);
  const latest = orders.slice(0, 5);

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Dashboard Affiliate"
        title={`Halo, ${affiliate?.name || 'Mitra bydreamy'}`}
        description="Pantau penjualan toko, pesanan terbaru, dan komisi yang perlu dibayarkan."
        actions={
          storeSlug ? (
            <Link to={`/a/${storeSlug}`} target="_blank" className="adm-btn adm-btn--dark">
              <Store size={15} /> Buka Toko
            </Link>
          ) : undefined
        }
      />

      {error && <p className="adm-notice adm-notice--error" role="alert">{error}</p>}
      {affiliate && affiliate.status !== 'active' ? (
        <p className="adm-notice adm-notice--error" role="alert">
          Toko berstatus <strong>{affiliate.status}</strong>. Storefront tidak dapat diakses pelanggan sampai admin
          mengaktifkannya.
        </p>
      ) : null}
      {affiliate && !bankReady ? (
        <p className="adm-notice adm-notice--error" role="alert">
          Rekening toko belum lengkap. Pelanggan tidak bisa transfer sebelum nama bank, nomor rekening, dan pemilik
          rekening diisi. <Link to="/affiliate/profile">Lengkapi profil toko →</Link>
        </p>
      ) : null}

      <div className="adm-stats">
        <StatCard label="Pesanan" value={summary.orderCount} meta="Semua pesanan toko" icon={<ShoppingBag size={17} />} />
        <StatCard label="Nilai penjualan" value={rupiah(summary.gross)} meta="Harga jual yang dibayar pelanggan" icon={<Wallet size={17} />} tone="green" />
        <StatCard label="Komisi belum dibayar" value={rupiah(summary.due)} meta="Tagihan ke admin" icon={<Clock3 size={17} />} tone="gold" />
        <StatCard label="Komisi lunas" value={rupiah(summary.paid)} meta="Sudah dibayarkan" icon={<CheckCircle2 size={17} />} />
      </div>

      <Card
        title="Pesanan terbaru"
        subtitle="Pesanan yang masuk lewat storefront milikmu."
        actions={<Link to="/affiliate/orders" className="adm-btn adm-btn--ghost adm-btn--sm">Semua pesanan <ArrowRight size={14} /></Link>}
      >
        {latest.length === 0 ? (
          <EmptyState
            title="Belum ada pesanan"
            description="Bagikan tautan toko dan template pilihanmu supaya pelanggan bisa mulai memesan."
            action={storeSlug ? <Link to={`/a/${storeSlug}`} target="_blank" className="adm-btn adm-btn--dark adm-btn--sm">Lihat storefront</Link> : undefined}
          />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Pesanan</th>
                  <th>Pelanggan</th>
                  <th>Tanggal</th>
                  <th>Status</th>
                  <th className="is-right">Nilai</th>
                </tr>
              </thead>
              <tbody>
                {latest.map((order) => (
                  <tr key={order.id}>
                    <td><strong>{order.id}</strong><small>{order.packageName}</small></td>
                    <td>{order.customerName}</td>
                    <td>{shortDate(order.date)}</td>
                    <td><StatusPill status={order.paymentStatus === 'settlement' ? 'aktif' : order.status} /></td>
                    <td className="is-right">{rupiah(order.total || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card
        title="Komisi terbaru"
        subtitle="Satu pesanan aktif menghasilkan satu tagihan sebesar harga dasar template."
        actions={<Link to="/affiliate/finance" className="adm-btn adm-btn--ghost adm-btn--sm">Lihat komisi <ArrowRight size={14} /></Link>}
      >
        {commissions.length === 0 ? (
          <EmptyState title="Belum ada komisi" description="Komisi tercatat otomatis setelah pesanan pelanggan diaktifkan." />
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
                {commissions.slice(0, 5).map((item) => (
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
      </Card>
    </div>
  );
}
