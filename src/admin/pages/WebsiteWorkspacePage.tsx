import { useSearchParams } from 'react-router-dom';
import { AdminTabs } from '../ui';
import { NavigationPage } from './NavigationPage';
import { SettingsPage } from './SettingsPage';

type WebsiteView = 'pages' | 'navigation' | 'settings';

export function WebsiteWorkspacePage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('view');
  const activeView: WebsiteView = requested === 'navigation' || requested === 'settings' ? requested : 'pages';

  const setView = (view: WebsiteView) => {
    const next = new URLSearchParams(params);
    next.set('view', view);
    if (view !== 'settings') next.delete('tab');
    setParams(next, { replace: true });
  };

  return (
    <div className="adm-page">
      <AdminTabs<WebsiteView>
        ariaLabel="Bagian pengelolaan website"
        className="adm-tabs--page"
        idPrefix="adm-website-workspace"
        items={[
          { id: 'pages', label: 'Halaman' },
          { id: 'navigation', label: 'Navigasi & Footer' },
          { id: 'settings', label: 'Pengaturan & SEO' },
        ]}
        value={activeView}
        onChange={setView}
      />
      <div
        role="tabpanel"
        id={`adm-website-workspace-panel-${activeView}`}
        aria-labelledby={`adm-website-workspace-tab-${activeView}`}
        tabIndex={0}
      >
        {activeView === 'pages' && <SettingsPage initialTab="homepage" workspace />}
        {activeView === 'navigation' && <NavigationPage />}
        {activeView === 'settings' && <SettingsPage initialTab="general" workspace />}
      </div>
    </div>
  );
}
