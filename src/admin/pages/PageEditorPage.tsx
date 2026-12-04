import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Eye, RefreshCw, Save } from 'lucide-react';
import { deletePage, useDatabase } from '../../services/store';
import { usePageHtml } from '../../hooks/usePageHtml';
import { buildCatalogSync } from '../../utils/catalogSync';
import { AdminTabs, StatusPill } from '../ui';
import { AdvancedTab } from './page-editor/AdvancedTab';
import { ContentTab } from './page-editor/ContentTab';
import { DetailsCard } from './page-editor/DetailsCard';
import { ImagesTab } from './page-editor/ImagesTab';
import { parseSections } from './page-editor/parseSections';
import { PublicationCard } from './page-editor/PublicationCard';
import { SectionsTab } from './page-editor/SectionsTab';
import { SeoTab } from './page-editor/SeoTab';
import { TechnicalCard } from './page-editor/TechnicalCard';
import { usePageAssets } from './page-editor/usePageAssets';
import { usePageEditor } from './page-editor/usePageEditor';

type EditorTab = 'sections' | 'images' | 'content' | 'seo' | 'advanced';

export function PageEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const db = useDatabase();
  const location = useLocation();
  const isNew = !id;
  const page = isNew ? undefined : db.pages.find((item) => item.id === Number(id));
  const isHomepageRoute = location.pathname.startsWith('/admin/homepage');
  const backTo = isHomepageRoute ? '/admin/homepage' : '/admin/pages';
  const backLabel = isHomepageRoute ? 'Halaman Website' : 'Template Demo';
  const { html } = usePageHtml(page);
  const editor = usePageEditor({ page, isNew, navigate });
  const [tab, setTab] = useState<EditorTab>('sections');

  const assets = usePageAssets(page, html);
  const sections = useMemo(() => (html ? parseSections(html, assets.cssText) : []), [html, assets.cssText]);
  const category = db.categories.find((item) => item.id === page?.category);
  const hasCatalog = Boolean(html && html.includes('id="sp-catalog"'));

  const syncCatalog = () => {
    if (!html) return;
    const result = buildCatalogSync(html, db.pages);
    if (result.matched === 0) {
      window.alert('Section "Choose Your Design" tidak ditemukan di halaman ini.');
      return;
    }
    editor.setOverrides((current) => ({ ...current, ...result.textOverrides }));
    editor.setLinkOverrides((current) => ({ ...current, ...result.linkOverrides }));
    window.alert(
      `Katalog disinkronkan dari ${result.matched} template demo. Tekan Simpan Perubahan untuk menerapkan.` +
        (result.unmatched.length ? `\nTemplate tidak dikenali: ${result.unmatched.join(', ')}` : ''),
    );
  };

  if (!isNew && !page) {
    return (
      <div className="adm-page">
        <div className="adm-empty">
          <h3>Halaman tidak ditemukan</h3>
          <Link className="adm-btn adm-btn--dark" to={backTo}>
            Kembali ke {backLabel}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="adm-page adm-page--editor">
      <div className="adm-editor-head">
        <Link to={backTo} className="adm-back">
          <ArrowLeft size={15} /> {backLabel}
        </Link>
        <div>
          <p className="adm-eyebrow">
            {isNew ? 'Halaman Baru' : page?.kind === 'template' ? 'Template Demo' : 'Editor Halaman'}
          </p>
          <h1>{editor.draft.label || 'Halaman Tanpa Judul'}</h1>
          <div className="adm-editor-head__meta">
            {!isNew && <StatusPill status={editor.draft.status} />}
            {!isNew && <code className="adm-code">{page?.route}</code>}
            {category && <span className="adm-muted">{category.name} Series</span>}
            {editor.saved && <span className="adm-saved">Tersimpan ✓</span>}
          </div>
        </div>
        <div className="adm-editor-head__actions">
          {!isNew && (
            <Link to={`/admin/preview/${page!.id}`} className="adm-btn adm-btn--ghost">
              <Eye size={15} /> Preview
            </Link>
          )}
          {!isNew && page?.status === 'published' && (
            <Link to={page.route} target="_blank" className="adm-btn adm-btn--ghost">
              <ArrowUpRight size={15} /> Buka
            </Link>
          )}
          {!isNew && hasCatalog && (
            <button type="button" className="adm-btn adm-btn--ghost" onClick={syncCatalog} title="Ambil harga dan tautan dari Template Demo">
              <RefreshCw size={15} /> Sinkronkan Katalog
            </button>
          )}
          <button type="button" className="adm-btn adm-btn--dark" onClick={editor.save}>
            <Save size={15} /> {isNew ? 'Buat Halaman' : 'Simpan Perubahan'}
          </button>
        </div>
      </div>

      <div className="adm-editor">
        <div className="adm-editor__main">
          <AdminTabs<EditorTab>
            ariaLabel="Bagian editor halaman"
            idPrefix="adm-page-editor"
            items={[
              { id: 'sections', label: `Section & Teks (${sections.length})` },
              { id: 'images', label: `Gambar & Aset (${assets.groups.length})` },
              { id: 'content', label: 'Konten HTML' },
              { id: 'seo', label: 'SEO' },
              { id: 'advanced', label: 'Lanjutan' },
            ]}
            value={tab}
            onChange={setTab}
          />

          {tab === 'sections' && (
            <div role="tabpanel" id="adm-page-editor-panel-sections" aria-labelledby="adm-page-editor-tab-sections" tabIndex={0}>
              <SectionsTab
                sections={sections}
                isNew={isNew}
                hidden={editor.hidden}
                setHidden={editor.setHidden}
                overrides={editor.overrides}
                setOverrides={editor.setOverrides}
                fontOverrides={editor.fontOverrides}
                setFontOverrides={editor.setFontOverrides}
                linkOverrides={editor.linkOverrides}
                setLinkOverrides={editor.setLinkOverrides}
                media={db.media}
                imageOverrides={editor.imageOverrides}
                setImageOverrides={editor.setImageOverrides}
              />
            </div>
          )}

          {tab === 'images' && (
            <div role="tabpanel" id="adm-page-editor-panel-images" aria-labelledby="adm-page-editor-tab-images" tabIndex={0}>
              <ImagesTab
                groups={assets.groups}
                media={db.media}
                loading={assets.cssLoading}
                overrides={editor.imageOverrides}
                setOverrides={editor.setImageOverrides}
              />
            </div>
          )}

          {tab === 'content' && (
            <div role="tabpanel" id="adm-page-editor-panel-content" aria-labelledby="adm-page-editor-tab-content" tabIndex={0}>
              <ContentTab
                page={page}
                useCustomHtml={editor.useCustomHtml}
                setUseCustomHtml={editor.setUseCustomHtml}
                customHtml={editor.customHtml}
                setCustomHtml={editor.setCustomHtml}
                extraHtml={editor.extraHtml}
                setExtraHtml={editor.setExtraHtml}
              />
            </div>
          )}

          {tab === 'seo' && (
            <div role="tabpanel" id="adm-page-editor-panel-seo" aria-labelledby="adm-page-editor-tab-seo" tabIndex={0}>
              <SeoTab draft={editor.draft} route={page?.route} setField={editor.setField} />
            </div>
          )}

          {tab === 'advanced' && (
            <div role="tabpanel" id="adm-page-editor-panel-advanced" aria-labelledby="adm-page-editor-tab-advanced" tabIndex={0}>
              <AdvancedTab
                draft={editor.draft}
                page={page}
                isNew={isNew}
                setField={editor.setField}
                onDelete={() => {
                  if (!page) return;
                  deletePage(page.id);
                  navigate(backTo);
                }}
              />
            </div>
          )}
        </div>

        <aside className="adm-editor__side">
          <PublicationCard
            draft={editor.draft}
            page={page}
            isNew={isNew}
            setField={editor.setField}
            save={editor.save}
          />
          <DetailsCard draft={editor.draft} categories={db.categories} setField={editor.setField} isTemplate={page?.kind === 'template'} />
          {!isNew && page && (
            <TechnicalCard
              page={page}
              orders={db.orders}
              hidden={editor.hidden}
              overrides={editor.overrides}
              imageOverrides={editor.imageOverrides}
            />
          )}
        </aside>
      </div>
    </div>
  );
}
