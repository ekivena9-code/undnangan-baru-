import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowUpRight, MessageCircle } from 'lucide-react';
import { useDatabase } from '../services/store';
import { getAffiliateStorefront } from '../services/affiliate';
import type { AffiliateStorefront } from '../data/types';
import { rupiah } from '../utils/format';
import { resolveMediaRef } from '../utils/mediaRef';

export function AffiliateStorePage() {
  const { slug = '' } = useParams();
  const db = useDatabase();
  const [store, setStore] = useState<AffiliateStorefront | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getAffiliateStorefront(slug)
      .then((data) => {
        if (active) setStore(data);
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
  }, [slug]);

  const whatsapp = useMemo(() => {
    const digits = (store?.waNumber || '').replace(/\D/g, '');
    return digits ? `https://wa.me/${digits}` : '';
  }, [store?.waNumber]);

  if (loading) {
    return (
      <div className="site-container site-empty">
        <h1>Memuat toko…</h1>
      </div>
    );
  }

  if (!store) {
    return (
      <div className="site-container site-empty">
        <h1>Toko affiliate tidak ditemukan</h1>
        <p>{error || 'Toko ini belum aktif atau alamatnya sudah berubah.'}</p>
        <Link className="site-btn site-btn--dark" to="/katalog">Lihat katalog bydreamy</Link>
      </div>
    );
  }

  return (
    <div className="catalog catalog--home">
      <section className="catalog-home-section">
        <div className="catalog-home-heading">
          {store.logoUrl ? (
            <img
              src={resolveMediaRef(store.logoUrl, db.media)}
              alt=""
              style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: '50%', marginBottom: 12 }}
            />
          ) : null}
          <p className="site-eyebrow">Toko undangan mitra</p>
          <h2>{store.storefrontTitle || store.name}</h2>
          <p>{store.storefrontDescription || 'Pilih desain undangan pernikahan digital favoritmu di toko ini.'}</p>
        </div>

        {store.templates.length === 0 ? (
          <div className="site-empty">
            <h2>Belum ada template yang dijual</h2>
            <p>Toko ini belum mengaktifkan template. Hubungi pemilik toko untuk info terbaru.</p>
          </div>
        ) : (
          <div className="catalog-home-grid">
            {store.templates.map((template) => {
              const categoryName = db.categories.find((item) => item.id === template.category)?.name;
              const compare = template.priceCompare && template.priceCompare > template.price ? template.priceCompare : 0;
              const discount = compare ? Math.round((1 - template.price / compare) * 100) : 0;
              return (
                <article className="catalog-home-card" key={template.pageId}>
                  <Link to={`/a/${store.slug}/t/${template.slug}`} className="catalog-home-card__media">
                    <img src={resolveMediaRef(template.thumb, db.media)} alt={`Template undangan ${template.name}`} loading="lazy" />
                    {discount > 0 && <span className="catalog-home-card__badge">{discount}%</span>}
                  </Link>
                  <div className="catalog-home-card__info">
                    <h3>
                      {template.name}
                      {categoryName ? ` | ${categoryName}` : ''}
                    </h3>
                    <div className="catalog-home-card__prices">
                      <span className="is-current">{rupiah(template.price)}</span>
                      {compare ? <s>{rupiah(compare)}</s> : null}
                    </div>
                    <div className="catalog-home-card__actions">
                      <Link to={`/a/${store.slug}/t/${template.slug}`} className="catalog-home-btn catalog-home-btn--preview">
                        PILIH
                      </Link>
                      <Link to={`/a/${store.slug}/checkout/${template.slug}`} className="catalog-home-btn catalog-home-btn--order">
                        ORDER
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {whatsapp ? (
        <section className="catalog-home-cta">
          <div className="catalog-home-cta__inner">
            <p className="catalog-home-cta__eyebrow">Butuh bantuan?</p>
            <h2>Tanya langsung ke {store.name}.</h2>
            <p>Konsultasikan pilihan desain, pembayaran, dan proses pembuatan undangan lewat WhatsApp.</p>
            <a href={whatsapp} target="_blank" rel="noreferrer" className="catalog-home-cta__button">
              <MessageCircle size={16} /> Chat via WhatsApp
            </a>
          </div>
        </section>
      ) : null}

      <div className="site-container" style={{ paddingBottom: 48 }}>
        <Link to="/katalog" className="site-link">
          Lihat katalog resmi bydreamy <ArrowUpRight size={15} />
        </Link>
      </div>
    </div>
  );
}
