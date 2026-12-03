import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  ChevronRight,
  CircleDollarSign,
  KeyRound,
  LayoutTemplate,
  LogOut,
  Mail,
  Menu,
  ShoppingBag,
  Store,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { AdminSession } from '../admin/auth';
import { logout } from '../admin/auth';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV: NavItem[] = [
  { to: '/affiliate', end: true, label: 'Ringkasan', icon: BarChart3 },
  { to: '/affiliate/orders', label: 'Pesanan', icon: ShoppingBag },
  { to: '/affiliate/templates', label: 'Template & Harga', icon: LayoutTemplate },
  { to: '/affiliate/pages', label: 'Undangan', icon: Mail },
  { to: '/affiliate/finance', label: 'Komisi', icon: CircleDollarSign },
  { to: '/affiliate/profile', label: 'Profil Toko', icon: Store },
  { to: '/affiliate/password', label: 'Ganti Password', icon: KeyRound },
];

export function AffiliateLayout({
  session,
  storeSlug,
  onLogout,
}: {
  session: AdminSession;
  storeSlug?: string;
  onLogout: () => void;
}) {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const activeLabel =
    NAV.find((item) => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)))?.label ||
    'Dashboard';

  return (
    <div className={`adm-shell ${open ? 'is-nav-open' : ''}`}>
      <aside className="adm-sidebar">
        <div className="adm-sidebar__brand">
          <Link to="/affiliate" className="adm-wordmark">
            bydreamy
          </Link>
          <span>Affiliate</span>
          <button type="button" className="adm-sidebar__close" onClick={() => setOpen(false)} aria-label="Tutup menu">
            <X size={18} />
          </button>
        </div>
        <nav className="adm-nav" aria-label="Navigasi dashboard affiliate">
          <div className="adm-nav__group">
            <p>Dashboard Affiliate</p>
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) => (isActive ? 'is-active' : undefined)}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                  <ChevronRight size={14} className="adm-nav__chevron" />
                </NavLink>
              );
            })}
          </div>
        </nav>
        <div className="adm-sidebar__foot">
          <div className="adm-sidebar__promo">
            <Store size={18} />
            <strong>Kelola toko sendiri</strong>
            <p>Atur harga jual, pantau pesanan, dan cek komisi dari satu tempat.</p>
            {storeSlug ? <Link to={`/a/${storeSlug}`} target="_blank">Buka toko →</Link> : null}
          </div>
          <div className="adm-user">
            <span className="adm-avatar">{session.name.slice(0, 1)}</span>
            <div>
              <strong>{session.name}</strong>
              <small>{session.email}</small>
            </div>
            <button
              type="button"
              className="adm-icon-btn"
              title="Keluar"
              onClick={() => {
                void logout().finally(() => onLogout());
              }}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="adm-main">
        <header className="adm-topbar">
          <button type="button" className="adm-icon-btn adm-topbar__menu" onClick={() => setOpen(true)} aria-label="Buka menu">
            <Menu size={19} />
          </button>
          <div className="adm-crumbs">
            <Link to="/affiliate">Affiliate</Link>
            <ChevronRight size={13} />
            <span>{activeLabel}</span>
          </div>
          <div className="adm-topbar__right">
            {storeSlug ? (
              <Link to={`/a/${storeSlug}`} className="adm-btn adm-btn--ghost adm-btn--sm" target="_blank" rel="noreferrer">
                <Store size={14} /> Lihat Toko
              </Link>
            ) : null}
          </div>
        </header>
        <div className="adm-content">
          <Outlet />
        </div>
      </div>
      {open && <div className="adm-sidebar__scrim" onClick={() => setOpen(false)} />}
    </div>
  );
}
