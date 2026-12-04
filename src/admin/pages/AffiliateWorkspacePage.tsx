import { useSearchParams } from 'react-router-dom';
import { AdminTabs } from '../ui';
import { AdminAffiliatesPage } from './AdminAffiliatesPage';
import { AdminAffiliateFinancePage } from './AdminAffiliateFinancePage';
import { AdminAffiliatePagesPage } from './AdminAffiliatePagesPage';

type AffiliateView = 'partners' | 'finance' | 'pages';

export function AffiliateWorkspacePage() {
  const [params, setParams] = useSearchParams();
  const activeView: AffiliateView =
    params.get('view') === 'finance' ? 'finance' : params.get('view') === 'pages' ? 'pages' : 'partners';

  const setView = (view: AffiliateView) => {
    const next = new URLSearchParams(params);
    if (view === 'partners') next.delete('view');
    else next.set('view', view);
    setParams(next, { replace: true });
  };

  return (
    <div className="adm-page">
      <AdminTabs<AffiliateView>
        ariaLabel="Bagian pengelolaan affiliate"
        className="adm-tabs--page"
        idPrefix="adm-affiliate-workspace"
        items={[
          { id: 'partners', label: 'Mitra' },
          { id: 'finance', label: 'Komisi' },
          { id: 'pages', label: 'Halaman' },
        ]}
        value={activeView}
        onChange={setView}
      />
      <div
        role="tabpanel"
        id={`adm-affiliate-workspace-panel-${activeView}`}
        aria-labelledby={`adm-affiliate-workspace-tab-${activeView}`}
        tabIndex={0}
      >
        {activeView === 'partners' && <AdminAffiliatesPage />}
        {activeView === 'finance' && <AdminAffiliateFinancePage />}
        {activeView === 'pages' && <AdminAffiliatePagesPage />}
      </div>
    </div>
  );
}