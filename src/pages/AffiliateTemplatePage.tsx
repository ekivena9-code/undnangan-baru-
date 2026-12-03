import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Check } from 'lucide-react';
import { useDatabase } from '../services/store';
import { getAffiliateStorefront } from '../services/affiliate';
import type { AffiliateStorefront, AffiliateStorefrontTemplate } from '../data/types';
import { rupiah } from '../utils/format';
import { resolveMediaRef } from '../utils/mediaRef';

export function AffiliateTemplatePage() {
  const { slug = '', templateSlug = '' } = useParams();
  const db = useDatabase();
  const [store, setStore] = useState<AffiliateStorefront | null>(null);
  const [template, setTemplate] = useState<AffiliateStorefrontTemplate | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getAffiliateStorefront(slug)
      .then((data) => {
        if (!active) return;
        setStore(data);
        setTemplate(data?.templates.find((item) => item.slug === templateSlug) ?? null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, templateSlug]);

  if (loading) {
    return <div className="site-container site-empty"><h1>Memuat template…</h1></div>;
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

  const category = db.categories.find((item) => item.id === template.category);
  const compare = template.priceCompare && template.priceCompare > template.price ? template.priceCompare : 0;
  const features = [
    'Editor undangan pribadi',
    'RSVP & buku tamu digital',
    'QR check-in tamu',
    'Amplop digital & lokasi acara',
  ];

  return (
    <div className="template-detail">
      <div className="site-container">
        <div className="template-detail__crumbs">
          <Link to={`/a/${store.slug}`}>
            <ArrowLeft size={15} /> {store.storefrontTitle || store.name}
          </Link>
          <span>/</span>
          <span>{template.name}</span>
        </div>

        <div className="template-detail__intro">
          <div className="template-detail__copy">
            <p className="site-eyebrow">{category?.name || 'Template'} · {store.name}</p>
            <h1>
              {template.name}
              <span>Undangan Pernikahan Digital</span>
            </h1>
            <p>{template.description || category?.description || 'Desain undangan digital siap pakai dengan editor pribadi.'}</p>
            <div className="template-detail__price">
              {template.price > 0 ? (
                <>
                  {compare ? <s>{rupiah(compare)}</s> : null}
                  <strong>{rupiah(template.price)}</strong>
                  <span>dijual oleh {store.name}</span>
                </>
              ) : (
                <strong>Harga belum diisi</strong>
              )}
            </div>
            <div className="template-detail__actions">
              <Link className="site-btn site-btn--dark" to={`/a/${store.slug}/checkout/${template.slug}`}>
                Pesan Sekarang
              </Link>
              <Link className="site-btn site-btn--ghost" to={`/template/${template.slug}`}>
                Buka Demo <ArrowUpRight size={15} />
              </Link>
            </div>
            <dl className="template-detail__facts">
              <div>
                <dt>Penjual</dt>
                <dd>{store.name}</dd>
              </div>
              <div>
                <dt>Kategori</dt>
                <dd>{category?.name || '-'}</dd>
              </div>
              <div>
                <dt>Pembayaran</dt>
                <dd>Transfer ke penjual</dd>
              </div>
            </dl>
          </div>
          <div className="template-detail__cover">
            <img src={resolveMediaRef(template.thumb, db.media)} alt={template.name} />
            <div className="template-detail__cover-tag">{category?.name || store.name}</div>
          </div>
        </div>
      </div>

      <section className="template-features">
        <div className="site-container template-features__grid">
          <div>
            <p className="site-eyebrow">Yang kamu dapat</p>
            <h2>Satu harga, semua fitur inti undangan.</h2>
            <p>Pesanan diproses oleh {store.name}. Akun editor undangan aktif setelah pembayaran dikonfirmasi.</p>
          </div>
          <ul>
            {features.map((feature) => (
              <li key={feature}><Check size={15} /> {feature}</li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
