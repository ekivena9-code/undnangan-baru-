import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Save, Search, Store } from 'lucide-react';
import type { AffiliateTemplateOption } from '../../data/types';
import { getAffiliateTemplateCatalog, setAffiliateTemplatePrice } from '../../services/affiliate';
import { useDatabase } from '../../services/store';
import { rupiah } from '../../utils/format';
import { EmptyState, PageHeader, StatusPill } from '../../admin/ui';

export function AffiliateTemplatesPage() {
  const db = useDatabase();
  const [catalog, setCatalog] = useState<AffiliateTemplateOption[]>([]);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setCatalog(await getAffiliateTemplateCatalog());
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Katalog harga tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return catalog;
    return catalog.filter((item) => `${item.name} ${item.label} ${item.slug}`.toLowerCase().includes(term));
  }, [catalog, query]);

  const save = async (template: AffiliateTemplateOption) => {
    const raw = drafts[template.pageId] ?? (template.sellingPrice ? String(template.sellingPrice) : '');
    const price = Number(raw);
    if (!Number.isInteger(price) || price <= 0) {
      setError('Harga jual harus berupa angka lebih dari 0.');
      return;
    }
    setBusyId(template.pageId);
    setError(null);
    setNotice(null);
    try {
      await setAffiliateTemplatePrice(template.pageId, price);
      setDrafts((current) => {
        const next = { ...current };
        delete next[template.pageId];
        return next;
      });
      setNotice(`Harga jual ${template.name} disimpan.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Harga jual tidak dapat disimpan.');
    } finally {
      setBusyId(null);
    }
  };

  const sellingCount = catalog.filter((item) => item.priceStatus === 'active').length;

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Katalog"
        title="Template & Harga Jual"
        description="Tentukan harga jual untuk setiap template. Harga jual tidak boleh di bawah harga dasar yang ditetapkan admin."
      />

      {notice && <p className="adm-notice adm-notice--ok" role="status">{notice}</p>}
      {error && <p className="adm-notice adm-notice--error" role="alert">{error}</p>}

      <section className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-search">
            <Search size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari template…" aria-label="Cari template" />
          </div>
          <p className="adm-price-summary">{catalog.length} template · {sellingCount} dijual di toko</p>
        </div>

        {loading ? (
          <p className="adm-note">Memuat katalog…</p>
        ) : !catalog.length ? (
          <EmptyState title="Belum ada template" description="Admin belum menerbitkan template yang bisa dijual." />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Template</th>
                  <th>Status</th>
                  <th>Harga dasar</th>
                  <th className="is-right">Harga jual (Rp)</th>
                  <th className="is-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((template) => {
                  const value = drafts[template.pageId] ?? (template.sellingPrice ? String(template.sellingPrice) : '');
                  const categoryName = db.categories.find((item) => item.id === template.category)?.name;
                  return (
                    <tr key={template.pageId}>
                      <td>
                        <strong>{template.name}</strong>
                        <small>{template.slug}{categoryName ? ` · ${categoryName}` : ''}</small>
                      </td>
                      <td>
                        <StatusPill status={template.priceStatus === 'active' ? 'aktif' : 'belum dijual'} />
                      </td>
                      <td>
                        {template.basePrice != null ? (
                          <strong>{rupiah(template.basePrice)}</strong>
                        ) : template.basePriceSet ? (
                          <small>Diatur admin</small>
                        ) : (
                          <small className="adm-text-danger">Belum diatur admin</small>
                        )}
                      </td>
                      <td className="is-right">
                        <input
                          className="adm-input-plain adm-price-input"
                          type="number"
                          min="1"
                          inputMode="numeric"
                          value={value}
                          placeholder="0"
                          onChange={(event) => {
                            setDrafts((current) => ({ ...current, [template.pageId]: event.target.value }));
                            setNotice(null);
                            setError(null);
                          }}
                          aria-label={`Harga jual ${template.name}`}
                        />
                        {template.sellingPrice ? <small>{rupiah(template.sellingPrice)}</small> : null}
                      </td>
                      <td className="is-right">
                        <button
                          type="button"
                          className="adm-btn adm-btn--dark adm-btn--sm"
                          disabled={busyId === template.pageId || !template.basePriceSet || !value}
                          onClick={() => void save(template)}
                        >
                          <Save size={14} /> Simpan
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="adm-note">
        Harga jual tidak boleh di bawah harga dasar. Jika tombol simpan tidak aktif, atur dulu harga dasarnya atau hubungi
        admin. <Link to="/affiliate/profile"><Store size={13} /> Lengkapi profil toko</Link> agar
        storefront siap dibagikan.
      </div>
    </div>
  );
}
