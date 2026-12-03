import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Search } from 'lucide-react';
import type { AffiliateRecord, PageRecord } from '../../data/types';
import { listAffiliates, listAllAffiliatePages } from '../../services/affiliate';
import { shortDate } from '../../utils/format';
import { EmptyState, PageHeader, StatusPill } from '../ui';

export function AdminAffiliatePagesPage() {
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [affiliates, setAffiliates] = useState<AffiliateRecord[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([listAllAffiliatePages(), listAffiliates()])
      .then(([pageRows, affiliateRows]) => {
        if (!active) return;
        setPages(pageRows);
        setAffiliates(affiliateRows);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Halaman affiliate tidak dapat dimuat.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const names = useMemo(() => Object.fromEntries(affiliates.map((item) => [item.id, item.name])) as Record<number, string>, [affiliates]);
  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return pages;
    return pages.filter((page) =>
      `${page.label} ${page.slug} ${names[page.ownerAffiliateId || 0] || ''}`.toLowerCase().includes(term),
    );
  }, [pages, names, query]);

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Konten Affiliate"
        title="Halaman Affiliate"
        description="Semua undangan yang berasal dari pesanan affiliate. Admin dapat mengedit halaman mana pun secara penuh."
        actions={<Link to="/admin/affiliates" className="adm-btn adm-btn--ghost">Kelola affiliate</Link>}
      />

      {error && <p className="adm-notice adm-notice--error" role="alert">{error}</p>}

      <section className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-search">
            <Search size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari halaman atau affiliate…" aria-label="Cari halaman affiliate" />
          </div>
          <p className="adm-price-summary">{pages.length} halaman affiliate</p>
        </div>

        {loading ? (
          <p className="adm-note">Memuat halaman…</p>
        ) : visible.length === 0 ? (
          <EmptyState title="Belum ada halaman affiliate" description="Halaman dibuat otomatis saat pesanan affiliate diaktifkan." />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Undangan</th>
                  <th>Affiliate</th>
                  <th>Status</th>
                  <th>Diperbarui</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((page) => (
                  <tr key={page.id}>
                    <td><strong>{page.label}</strong><small>{page.route}</small></td>
                    <td>{page.ownerAffiliateId ? names[page.ownerAffiliateId] || `#${page.ownerAffiliateId}` : '-'}</td>
                    <td><StatusPill status={page.status} /></td>
                    <td>{page.updatedAt ? shortDate(page.updatedAt) : '-'}</td>
                    <td>
                      <div className="adm-row-actions">
                        <Link to={`/admin/pages/${page.id}`} className="adm-btn adm-btn--ghost adm-btn--sm">Edit</Link>
                        {page.status === 'published' ? (
                          <a className="adm-btn adm-btn--ghost adm-btn--sm" href={page.route} target="_blank" rel="noreferrer">
                            <ExternalLink size={14} /> Lihat
                          </a>
                        ) : null}
                        <a className="adm-btn adm-btn--ghost adm-btn--sm" href={`/admin/preview/${page.id}`} target="_blank" rel="noreferrer">
                          <ExternalLink size={14} /> Pratinjau
                        </a>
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
