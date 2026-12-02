import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDatabase } from '../services/store';
import { resolveMediaRef } from '../utils/mediaRef';

function formatPrice(value?: number) {
  return value && value > 0 ? `Rp. ${new Intl.NumberFormat('id-ID').format(value)}` : '';
}

export function CatalogPage() {
  const db = useDatabase();
  const { category } = useParams();
  const activeCategory = db.categories.find((item) => item.slug === category);
  const templates = useMemo(() => {
    const list = db.pages.filter((item) => item.kind === 'template' && item.status === 'published');
    return list
      .filter((item) => (activeCategory ? item.category === activeCategory.id : true))
      .sort((a, b) => a.order - b.order);
  }, [db.pages, activeCategory]);

  const tabs = [{ slug: '', name: 'Semua' }, ...db.categories.map((item) => ({ slug: item.slug, name: item.name }))];
  const whatsapp = `https://api.whatsapp.com/send?phone=${db.settings.whatsapp}`;

  return (
    <div className="catalog catalog--home">
      <section className="catalog-home-section">
        <div className="catalog-home-heading">
          <h2>Choose Your Design</h2>
          <p>Silahkan klik Preview untuk melihat detail tampilan</p>
        </div>

        <div className="catalog-home-tabs" role="tablist" aria-label="Kategori desain">
          {tabs.map((tab, index) => {
            const active = (activeCategory?.slug ?? '') === tab.slug;
            return (
              <Link
                key={tab.slug || 'all'}
                to={tab.slug ? `/katalog/${tab.slug}` : '/katalog'}
                role="tab"
                aria-selected={active}
                className={[
                  'catalog-home-tab',
                  active ? 'is-active' : '',
                  index === 0 ? 'is-first' : '',
                  index === tabs.length - 1 ? 'is-last' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {tab.name}
              </Link>
            );
          })}
        </div>

        <div className="catalog-home-grid">
          {templates.map((template) => {
            const categoryName = db.categories.find((item) => item.id === template.category)?.name;
            const price = formatPrice(template.price);
            const compare = formatPrice(template.priceCompare);
            const discount =
              template.price && template.priceCompare && template.priceCompare > template.price
                ? Math.round((1 - template.price / template.priceCompare) * 100)
                : 0;

            return (
              <article className="catalog-home-card" key={template.id}>
                <Link to={template.route} className="catalog-home-card__media" target="_blank" rel="noreferrer">
                  <img src={resolveMediaRef(template.thumb, db.media)} alt={`Template undangan ${template.label}`} loading="lazy" />
                  {discount > 0 && <span className="catalog-home-card__badge">{discount}%</span>}
                </Link>
                <div className="catalog-home-card__info">
                  <h3>
                    {template.templateName || template.label}
                    {categoryName ? ` | ${categoryName}` : ''}
                  </h3>
                  <div className="catalog-home-card__prices">
                    {price ? <span className="is-current">{price}</span> : <span>Harga belum diisi</span>}
                    {compare && discount > 0 && <s>{compare}</s>}
                  </div>
                  <div className="catalog-home-card__actions">
                    <Link to={template.route} className="catalog-home-btn catalog-home-btn--preview" target="_blank" rel="noreferrer">
                      PREVIEW
                    </Link>
                    <Link to={`/checkout/${template.slug}`} className="catalog-home-btn catalog-home-btn--order" target="_blank" rel="noreferrer">
                      ORDER
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="catalog-home-cta">
        <div className="catalog-home-cta__inner">
          <p className="catalog-home-cta__eyebrow">Butuh bantuan memilih?</p>
          <h2>Konsultasikan tema pernikahanmu bersama bydreamy.</h2>
          <p>Tim kami membantu memilih desain, menyiapkan konten, dan mengatur undangan sampai siap dibagikan.</p>
          <a href={whatsapp} target="_blank" rel="noreferrer" className="catalog-home-cta__button">
            Chat via WhatsApp
          </a>
        </div>
      </section>
    </div>
  );
}
