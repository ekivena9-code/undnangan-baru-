import { Outlet, useLocation } from 'react-router-dom';
import { SiteFooter } from '../components/site/SiteFooter';
import { SiteHeader } from '../components/site/SiteHeader';

export function CustomSiteLayout() {
  const { pathname } = useLocation();
  // Storefront affiliate tampil mandiri tanpa header/footer bydreamy agar
  // fokus ke toko mitra, tetapi tetap memakai dasar gaya situs.
  const bare = pathname.startsWith('/a/');

  return (
    <div className="bydreamy-site">
      {bare ? null : <SiteHeader />}
      <main>
        <Outlet />
      </main>
      {bare ? null : <SiteFooter />}
    </div>
  );
}
