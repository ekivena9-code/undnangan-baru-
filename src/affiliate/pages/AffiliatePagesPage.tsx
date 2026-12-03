import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { PageRecord } from '../../data/types';
import { listMyAffiliatePages } from '../../services/affiliate';
import { shortDate } from '../../utils/format';
import { EmptyState, PageHeader, StatusPill } from '../../admin/ui';

export function AffiliatePagesPage() {
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listMyAffiliatePages()
      .then((rows) => {
        if (active) setPages(rows);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Daftar undangan tidak dapat dimuat.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Undangan Pelanggan"
        title="Undangan dari Toko"
        description="Setiap pesanan yang diaktifkan membuat satu halaman undangan. Admin tetap dapat mengelola seluruh halaman ini."
      />

      {error && <p className="adm-notice adm-notice--error" role="alert">{error}</p>}

      {loading ? (
        <p className="adm-note">Memuat undangan…</p>
      ) : pages.length === 0 ? (
        <EmptyState
          title="Belum ada undangan"
          description="Undangan akan muncul di sini setelah pesanan pelanggan diaktifkan."
        />
      ) : (
        <section className="adm-panel">
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Undangan</th>
                  <th>Template</th>
                  <th>Status</th>
                  <th>Diperbarui</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pages.map((page) => (
                  <tr key={page.id}>
                    <td>
                      <strong>{page.label}</strong>
                      <small>{page.route}</small>
                    </td>
                    <td>{page.templateName || '-'}</td>
                    <td><StatusPill status={page.status} /></td>
                    <td>{page.updatedAt ? shortDate(page.updatedAt) : '-'}</td>
                    <td>
                      <div className="adm-row-actions">
                        {page.status === 'published' ? (
                          <a className="adm-btn adm-btn--ghost adm-btn--sm" href={page.route} target="_blank" rel="noreferrer">
                            <ExternalLink size={14} /> Lihat
                          </a>
                        ) : null}
                        <a className="adm-btn adm-btn--ghost adm-btn--sm" href={`/affiliate/preview/${page.id}`} target="_blank" rel="noreferrer">
                          <ExternalLink size={14} /> Pratinjau
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="adm-note">
        Perubahan isi undangan dilakukan pelanggan lewat editor mereka. Hubungi admin bila ada undangan yang perlu
        diperbaiki dari sisi toko.
      </div>
    </div>
  );
}
