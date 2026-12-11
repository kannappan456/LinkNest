import { Link, Outlet, useLocation } from 'react-router-dom';
import { Link2, Bookmark, Scissors, FolderKanban, BarChart3 } from 'lucide-react';

const FEATURES = [
  { icon: Bookmark,      text: 'Save and organise useful links' },
  { icon: Scissors,      text: 'Create and share shortened URLs' },
  { icon: FolderKanban,  text: 'Organise bookmarks into collections' },
  { icon: BarChart3,     text: 'Track link performance with analytics' },
];

export default function AuthLayout() {
  const { pathname } = useLocation();
  const isLogin = pathname === '/login';

  return (
    <div className="auth-shell">
      <div className="auth-container">

        {/* ============================================================
            LEFT PANEL — full-height branding hero
        ============================================================ */}
        <div className="auth-visual">
          {/* Background decorative shapes */}
          <div className="auth-visual-bg">
            <div className="auth-wave-1" />
            <div className="auth-wave-2" />
            <div className="auth-wave-3" />
            <div className="auth-wave-4" />
          </div>

          {/* Top: logo */}
          <div className="auth-visual-logo">
            <div className="auth-visual-logo-icon">
              <Link2 size={24} color="#ffffff" strokeWidth={2.5} />
            </div>
            <span className="auth-visual-logo-text">LinkNest</span>
          </div>

          {/* Centre: headline + tagline + features */}
          <div className="auth-visual-content">
            <h1 className="auth-visual-headline">
              Your Links.{' '}
              <span className="auth-headline-accent">Your Space.</span>
              <br />
              Your Control.
            </h1>

            <p className="auth-visual-tagline">
              A unified workspace to save bookmarks, shorten URLs, track clicks
              and keep everything organised — without the clutter.
            </p>

            <div className="auth-visual-features">
              {FEATURES.map(({ icon: Icon, text }) => (
                <div className="auth-feature-item" key={text}>
                  <div className="auth-feature-icon-wrap">
                    <Icon size={16} strokeWidth={2} />
                  </div>
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom: decorative stat strip */}
          <div className="auth-visual-stats">
            <div className="auth-stat-item">
              <span className="auth-stat-number">∞</span>
              <span className="auth-stat-label">Links saved</span>
            </div>
            <div className="auth-stat-divider" />
            <div className="auth-stat-item">
              <span className="auth-stat-number">Fast</span>
              <span className="auth-stat-label">Short URLs</span>
            </div>
            <div className="auth-stat-divider" />
            <div className="auth-stat-item">
              <span className="auth-stat-number">Live</span>
              <span className="auth-stat-label">Analytics</span>
            </div>
          </div>
        </div>

        {/* ============================================================
            RIGHT PANEL — authentication form
        ============================================================ */}
        <div className="auth-form-panel">
          <div className="auth-form-inner">
            {/* Sign In / Create Account tab switcher */}
            <div className="auth-tabs">
              <Link
                to="/login"
                className={`auth-tab ${isLogin ? 'active' : ''}`}
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className={`auth-tab ${!isLogin ? 'active' : ''}`}
              >
                Create Account
              </Link>
            </div>

            {/* Page-specific form rendered here */}
            <Outlet />
          </div>
        </div>

      </div>
    </div>
  );
}
