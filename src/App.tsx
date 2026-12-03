import { useEffect, type ReactNode } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { ClonedPage } from './components/cloned/ClonedPage';
import { SeoManager } from './components/SeoManager';
import { SiteFooter } from './components/site/SiteFooter';
import { SiteHeader } from './components/site/SiteHeader';
import { CustomSiteLayout } from './layouts/CustomSiteLayout';
import { CatalogPage } from './pages/CatalogPage';
import { HomePage } from './pages/HomePage';
import { DigitalGuestbookPage } from './pages/DigitalGuestbookPage';
import { ContactUsPage } from './pages/ContactUsPage';
import { reactTemplateMarkups } from './pages/reactTemplates';
import { ReactPage } from './pages/ReactPage';
import { TemplateDetailPage } from './pages/TemplateDetailPage';
import { AboutPage } from './pages/AboutPage';
import { ShareWaPage } from './pages/ShareWaPage';
import { LayarSapaPage } from './pages/LayarSapaPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { CheckoutStatusPage } from './pages/CheckoutStatusPage';
import { AffiliateStorePage } from './pages/AffiliateStorePage';
import { AffiliateTemplatePage } from './pages/AffiliateTemplatePage';
import { AffiliateCheckoutPage } from './pages/AffiliateCheckoutPage';
import { NotFoundPage } from './components/site/NotFoundPage';
import { AdminApp } from './admin/AdminApp';
import { AffiliateApp } from './affiliate/AffiliateApp';
import { useDatabase } from './services/store';
import { canonicalPath, isAdminPath } from './utils/route';
import { assetUrl } from './utils/assetUrl';
import { mediaFontFamilyName } from './utils/mediaFont';

/**
 * Every cloned WordPress page is served on its original route so the design,
 * navigation and links inside the markup behave exactly like the live site.
 * Header dan footer bersama untuk halaman ber-markah WordPress dipasang di luar
 * markah itu, supaya reset gaya halaman React tidak menyeret isinya.
 */
function SiteChrome({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="bydreamy-site">
        <SiteHeader />
      </div>
      {children}
      <div className="bydreamy-site">
        <SiteFooter />
      </div>
    </>
  );
}

function CloneRoutes() {
  const db = useDatabase();
  const location = useLocation();

  const path = canonicalPath(location.pathname);
  const page = db.pages.find(
    (item) => canonicalPath(item.route) === path || item.slug === path.replace(/^\//, ''),
  );

  if (!page) return <NotFoundPage />;
  // Drafts stay available in the dashboard preview but are not public.
  if (page.status === 'draft') return <NotFoundPage />;
  if (page.kind === 'home') {
    // Admin custom HTML still wins; otherwise the homepage is React-rendered.
    return (
      <div className="bydreamy-home-shell">
        <SiteChrome>
          {page.contentHtml ? (
            <ClonedPage key={page.id} pageId={page.id} />
          ) : (
            <HomePage key={page.id} page={page} />
          )}
        </SiteChrome>
      </div>
    );
  }
  // These original WordPress pages are now React components; admin custom HTML
  // still takes precedence when present.
  if (!page.contentHtml) {
    if (page.slug === 'digital-guestbook') {
      return (
        <SiteChrome>
          <DigitalGuestbookPage key={page.id} page={page} />
        </SiteChrome>
      );
    }
    if (page.slug === 'contact-us') {
      return (
        <SiteChrome>
          <ContactUsPage />
        </SiteChrome>
      );
    }
    // Template undangan demo dirender React; tampilan, struktur dan UX tetap
    // sama karena kelas Elementor dan stylesheet halamannya dipakai apa adanya.
    const TemplateMarkup = reactTemplateMarkups[page.slug];
    if (TemplateMarkup) {
      return <ReactPage key={page.id} page={page} Markup={TemplateMarkup} />;
    }
  }
  return <ClonedPage key={page.id} pageId={page.id} />;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!isAdminPath(pathname)) window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function MediaFonts() {
  const db = useDatabase();

  useEffect(() => {
    const fonts = db.media.filter((item) => item.type === 'font' && item.url);
    if (!fonts.length) return;

    const style = document.createElement('style');
    style.textContent = fonts
      .map(
        (font) =>
          `@font-face{font-family:'${mediaFontFamilyName(font.id)}';src:url('${assetUrl(font.url).replace(/'/g, '%27')}');font-display:swap;}`,
      )
      .join('\n');
    document.head.appendChild(style);
    return () => style.remove();
  }, [db.media]);

  return null;
}

export function App() {
  return (
    <>
      <MediaFonts />
      <ScrollToTop />
      <SeoManager />
      <Routes>
        <Route path="/admin/*" element={<AdminApp />} />
        <Route path="/affiliate/*" element={<AffiliateApp />} />

        <Route element={<CustomSiteLayout />}>
          <Route path="/katalog" element={<CatalogPage />} />
          <Route path="/katalog/:category" element={<CatalogPage />} />
          <Route path="/template/:slug" element={<TemplateDetailPage />} />
          <Route path="/checkout/:slug" element={<CheckoutPage />} />
          <Route path="/checkout/status" element={<CheckoutStatusPage />} />
          <Route path="/a/:slug" element={<AffiliateStorePage />} />
          <Route path="/a/:slug/t/:templateSlug" element={<AffiliateTemplatePage />} />
          <Route path="/a/:slug/checkout/:templateSlug" element={<AffiliateCheckoutPage />} />
          <Route path="/tentang" element={<AboutPage />} />
          <Route path="/share-wa" element={<ShareWaPage />} />
        </Route>

        <Route path="/layar-sapa" element={<LayarSapaPage />} />
        <Route path="/*" element={<CloneRoutes />} />
      </Routes>
    </>
  );
}
