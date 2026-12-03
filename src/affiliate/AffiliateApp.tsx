import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { getSession, SessionContext, subscribeAuth, type AdminSession } from '../admin/auth';
import { hydrateFromSupabase } from '../services/store/persistence';
import { setSnapshotSyncEnabled } from '../services/store';
import { getMyAffiliate } from '../services/affiliate';
import { passwordRecoveryRedirect } from '../services/supabase';
import { AffiliateLayout } from './AffiliateLayout';
import { AffiliateLoginPage } from './pages/AffiliateLoginPage';
import { AffiliateActivatePage } from './pages/AffiliateActivatePage';
import { AffiliateDashboardPage } from './pages/AffiliateDashboardPage';
import { AffiliateOrdersPage } from './pages/AffiliateOrdersPage';
import { AffiliateTemplatesPage } from './pages/AffiliateTemplatesPage';
import { AffiliatePagesPage } from './pages/AffiliatePagesPage';
import { AffiliateFinancePage } from './pages/AffiliateFinancePage';
import { AffiliateProfilePage } from './pages/AffiliateProfilePage';
import { PreviewPage } from '../admin/pages/PreviewPage';
import { PasswordPage } from '../admin/pages/PasswordPage';

export function AffiliateApp() {
  const location = useLocation();
  const [session, setSession] = useState<AdminSession | null>(null);
  const [storeSlug, setStoreSlug] = useState('');
  const [booted, setBooted] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeAuth((next) => {
      if (active) setSession(next);
    });

    void (async () => {
      const initial = await getSession();
      if (!active) return;
      setSession(initial);
      setSnapshotSyncEnabled(false);
      if (initial && initial.role !== 'admin') await hydrateFromSupabase();
      setBooted(true);
    })();

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!session || session.role !== 'affiliate') {
      setStoreSlug('');
      return;
    }
    getMyAffiliate()
      .then((affiliate) => {
        if (active) setStoreSlug(affiliate?.slug || '');
      })
      .catch((error) => {
        if (active) setBootError(error instanceof Error ? error.message : 'Profil toko tidak dapat dimuat.');
      });
    return () => {
      active = false;
    };
  }, [session?.affiliateId, session?.role]);

  const login = (next: AdminSession) => {
    setSession(next);
    setSnapshotSyncEnabled(false);
  };

  const logout = () => {
    setSession(null);
    window.location.assign('/affiliate');
  };

  if (!booted) {
    return (
      <div className="adm-boot" role="status" aria-live="polite">
        <span className="adm-boot__dot" /> Memuat sesi…
      </div>
    );
  }

  if (location.pathname === '/affiliate/activate') {
    return session && !passwordRecoveryRedirect ? <Navigate to="/affiliate" replace /> : <AffiliateActivatePage />;
  }

  if (!session) {
    return (
      <Routes>
        <Route path="*" element={<AffiliateLoginPage onLogin={login} />} />
      </Routes>
    );
  }

  if (session.role !== 'affiliate') {
    return <Navigate to="/admin" replace />;
  }

  return (
    <SessionContext.Provider value={session}>
      <Routes>
        <Route element={<AffiliateLayout session={session} storeSlug={storeSlug} onLogout={logout} />}>
          <Route index element={<AffiliateDashboardPage storeSlug={storeSlug} />} />
          <Route path="orders" element={<AffiliateOrdersPage />} />
          <Route path="templates" element={<AffiliateTemplatesPage />} />
          <Route path="pages" element={<AffiliatePagesPage />} />
          <Route path="finance" element={<AffiliateFinancePage />} />
          <Route path="profile" element={<AffiliateProfilePage storeSlug={storeSlug} />} />
          <Route path="password" element={<PasswordPage />} />
          <Route path="preview/:id" element={<PreviewPage />} />
          <Route path="*" element={<Navigate to="/affiliate" replace />} />
        </Route>
      </Routes>
      {bootError && (
        <div className="adm-alert adm-alert--error" role="alert" style={{ position: 'fixed', bottom: 16, right: 16, zIndex: 50 }}>
          {bootError}
        </div>
      )}
    </SessionContext.Provider>
  );
}
