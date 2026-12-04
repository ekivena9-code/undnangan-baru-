import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Save } from 'lucide-react';
import { useDatabase, updatePage, updateSettings } from '../../services/store';
import type { SettingsRecord } from '../../data/types';
import { AdminTabs, PageHeader } from '../ui';
import { AnnouncementTab } from './settings/AnnouncementTab';
import { BankTab } from './settings/BankTab';
import { ContactTab } from './settings/ContactTab';
import { GeneralTab } from './settings/GeneralTab';
import { HomepageTab } from './settings/HomepageTab';
import { SETTINGS_TABS, type HomepageDraft, type SettingsTab } from './settings/types';
import { SeoPage } from './SeoPage';

const isSettingsTab = (value: string | null): value is SettingsTab =>
  Boolean(value && SETTINGS_TABS.some((item) => item.id === value));

export function SettingsPage({ initialTab = 'general', workspace = false }: { initialTab?: SettingsTab; workspace?: boolean }) {
  const db = useDatabase();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const queryTab = params.get('tab');
  const tab: SettingsTab = isSettingsTab(queryTab) ? queryTab : initialTab;
  const showSettingsTabs = !(workspace && initialTab === 'homepage');
  const [form, setForm] = useState<SettingsRecord>(db.settings);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setForm(db.settings);
  }, [db.settings]);

  const homePage = useMemo(() => db.pages.find((page) => page.route === '/') || db.pages.find((page) => page.kind === 'home'), [db.pages]);
  const [homeDraft, setHomeDraft] = useState<HomepageDraft>({
    title: homePage?.title || '',
    description: homePage?.description || '',
    status: homePage?.status || 'published',
  });

  useEffect(() => {
    if (!homePage) return;
    setHomeDraft({ title: homePage.title, description: homePage.description, status: homePage.status });
  }, [homePage?.id]);

  const set = <K extends keyof SettingsRecord>(key: K, value: SettingsRecord[K]) => setForm((current) => ({ ...current, [key]: value }));

  const save = () => {
    updateSettings(form);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  };

  const saveHome = () => {
    if (!homePage) return;
    updatePage(homePage.id, homeDraft);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  };

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Website"
        title={tab === 'homepage' ? 'Homepage & Halaman Website' : tab === 'seo' ? 'SEO & Metadata' : 'Pengaturan'}
        description={
          tab === 'homepage'
            ? 'Atur homepage, sorotan, dan seluruh halaman statis website.'
            : tab === 'seo'
              ? 'Atur metadata default website dan tinjau judul setiap halaman.'
              : 'Identitas brand, homepage, kontak, dan pengumuman situs.'
        }
        actions={
          <>
            {saved && <span className="adm-saved">Tersimpan ✓</span>}
            {tab !== 'homepage' && tab !== 'seo' && (
              <button type="button" className="adm-btn adm-btn--dark" onClick={save}>
                <Save size={15} /> Simpan Pengaturan
              </button>
            )}
          </>
        }
      />

      {showSettingsTabs && (
        <AdminTabs
          ariaLabel="Bagian pengaturan"
          className="adm-tabs--page"
          idPrefix="adm-settings"
          items={SETTINGS_TABS.map((item) => ({ id: item.id, label: item.label }))}
          value={tab}
          onChange={(nextTab) => {
            if (workspace) {
              if (nextTab === 'homepage') navigate('/admin/website?view=pages');
              else navigate(nextTab === 'general' ? '/admin/website?view=settings' : `/admin/website?view=settings&tab=${nextTab}`);
            } else if (nextTab === 'homepage') navigate('/admin/homepage');
            else navigate(nextTab === 'general' ? '/admin/settings' : `/admin/settings?tab=${nextTab}`);
          }}
        />
      )}

      <div
        role="tabpanel"
        id={`adm-settings-panel-${tab}`}
        aria-labelledby={`adm-settings-tab-${tab}`}
        tabIndex={0}
      >
        {tab === 'general' && <GeneralTab form={form} set={set} />}

        {tab === 'homepage' && (
          <HomepageTab
            homePage={homePage}
            templates={db.pages.filter((page) => page.kind === 'template')}
            categories={db.categories}
            draft={homeDraft}
            setDraft={setHomeDraft}
            onSave={saveHome}
          />
        )}

        {tab === 'bank' && <BankTab form={form} set={set} />}

        {tab === 'contact' && <ContactTab form={form} set={set} />}

        {tab === 'announcement' && <AnnouncementTab form={form} set={set} />}

        {tab === 'seo' && <SeoPage embedded />}
      </div>
    </div>
  );
}
