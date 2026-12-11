import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import StatusBadge from '../components/StatusBadge';
import { useApiHealth } from '../hooks/useApiHealth';

const PAGE_TITLES = {
  '/': 'Dashboard',
  '/links': 'My Links',
  '/collections': 'Collections',
  '/shared': 'Shared With Me',
  '/shorten': 'Shorten URL',
  '/short-links': 'My Short Links',
  '/analytics': 'Analytics',
  '/favourites': 'Favourites',
  '/profile': 'My Profile',
};

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();
  const { health, loading, error, refresh } = useApiHealth();

  const pageTitle =
    PAGE_TITLES[pathname] || (pathname.startsWith('/shared/') ? 'Shared Collection' : 'LinkNest');

  return (
    <div className="app-shell">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="main-wrapper">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-toggle-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <h1 className="topbar-title">{pageTitle}</h1>
          </div>

          <StatusBadge loading={loading} error={error} health={health} />
        </header>

        <main className="main-content">
          <Outlet context={{ health, loading, error, refresh }} />
        </main>
      </div>
    </div>
  );
}
