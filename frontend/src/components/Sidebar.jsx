import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Bookmark,
  FolderKanban,
  Users,
  Link2,
  ListChecks,
  BarChart3,
  Star,
  LogIn,
  UserPlus,
  LogOut,
  X,
  UserCircle,
  QrCode,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const workspaceNavItems = [
  { to: '/',           label: 'Dashboard',      icon: LayoutDashboard, end: true },
  { to: '/links',      label: 'My Links',       icon: Bookmark },
  { to: '/collections',label: 'Collections',    icon: FolderKanban },
  { to: '/shared',     label: 'Shared With Me', icon: Users },
  { to: '/favourites', label: 'Favourites',     icon: Star },
  { to: '/shorten',    label: 'Shorten URL',    icon: Link2 },
  { to: '/short-links',label: 'My Short Links', icon: ListChecks },
  { to: '/qr-codes',   label: 'QR Codes',       icon: QrCode },
  { to: '/analytics',  label: 'Analytics',      icon: BarChart3 },
];

const accountNavItems = [
  { to: '/login',    label: 'Sign In',       icon: LogIn },
  { to: '/register', label: 'Create Account',icon: UserPlus },
];

export default function Sidebar({ isOpen, onClose }) {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    onClose();
    navigate('/login');
  };

  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>

        {/* Brand header */}
        <div className="sidebar-header">
          <NavLink to="/" className="brand" onClick={onClose}>
            <span className="brand-icon">
              <Link2 size={18} />
            </span>
            <span>LinkNest</span>
          </NavLink>
          <button
            type="button"
            className="menu-toggle-btn"
            style={{
              display: 'inline-flex',
              background: 'rgba(255,255,255,0.15)',
              borderColor: 'rgba(255,255,255,0.25)',
              color: '#ffffff',
            }}
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="sidebar-nav" aria-label="Main navigation">
          <div>
            <div className="nav-section-label">Workspace</div>
            <div className="nav-list">
              {workspaceNavItems.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={onClose}
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                >
                  <Icon size={17} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          </div>

          {!isAuthenticated && (
            <div>
              <div className="nav-section-label">Account</div>
              <div className="nav-list">
                {accountNavItems.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={onClose}
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={17} />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          )}
        </nav>

        {/* Footer – user info */}
        <div className="sidebar-footer">
          {isAuthenticated ? (
            <>
              {/* Profile nav link */}
              <NavLink
                to="/profile"
                onClick={onClose}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                style={{ marginBottom: 10 }}
              >
                <UserCircle size={17} />
                <span>My Profile</span>
              </NavLink>

              <div className="user-box">
                {/* Avatar initial */}
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    background: 'rgba(255,255,255,0.22)',
                    border: '1px solid rgba(255,255,255,0.35)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    color: '#ffffff',
                    flexShrink: 0,
                  }}
                  aria-hidden="true"
                >
                  {(user?.name || 'U')[0].toUpperCase()}
                </div>

                <div className="user-meta" style={{ flex: 1, minWidth: 0 }}>
                  <div className="user-name">{user?.name}</div>
                  <div className="user-email">{user?.email}</div>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 30,
                    height: 30,
                    borderRadius: '6px',
                    background: 'rgba(255,255,255,0.15)',
                    border: '1px solid rgba(255,255,255,0.25)',
                    color: '#ffffff',
                    cursor: 'pointer',
                    flexShrink: 0,
                    transition: 'background 150ms',
                  }}
                >
                  <LogOut size={14} />
                </button>
              </div>
            </>
          ) : (
            <span
              style={{
                fontSize: '0.75rem',
                color: 'rgba(255,255,255,0.55)',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: 'rgba(255,255,255,0.7)',
                  display: 'inline-block',
                }}
              />
              LinkNest
            </span>
          )}
        </div>
      </aside>
    </>
  );
}
