import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children, title, showBack, narrow }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = isAdmin
    ? [
        { to: '/admin', label: 'Dashboard', end: true },
        { to: '/admin/employees', label: 'Employees' },
        { to: '/admin/approvals', label: 'Approvals' },
        { to: '/admin/reports', label: 'Reports' },
      ]
    : [
        { to: '/', label: 'Home', end: true },
        { to: '/add', label: 'Add Expense' },
        { to: '/add-petty-cash', label: 'Add Petty Cash' },
        { to: '/history', label: 'History' },
        { to: '/profile', label: 'Profile' },
      ];

  useEffect(() => {
    // Close the mobile menu after navigation or role change.
    setMobileMenuOpen(false);
  }, [location.pathname, isAdmin]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    // Prevent background scroll while menu is open.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  return (
    <div className="app-wrapper">
      <header className="app-header">
        {showBack ? (
          <button onClick={() => navigate(-1)} style={styles.backBtn}>← Back</button>
        ) : (
          <Link to={isAdmin ? '/admin' : '/'} className="app-logo">
            <span className="app-logo-company">Art of Healing Cancer</span>
            <span className="app-logo-tool">Expense Manager</span>
          </Link>
        )}

        <button
          type="button"
          className="mobile-menu-toggle"
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((v) => !v)}
        >
          Menu
        </button>

        <nav className="app-nav">
          {navLinks.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `app-nav-link${isActive ? ' active' : ''}`}
            >
              {label}
            </NavLink>
          ))}
          {user?.name && (
            <span className="user-name-badge">
              <span className="user-name-label">Signed in as</span>
              <span className="user-name-value">{user.name}</span>
            </span>
          )}
          <button onClick={logout} style={styles.logout}>Logout</button>
        </nav>
      </header>

      {mobileMenuOpen && (
        <div
          className="mobile-menu-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="mobile-menu-panel" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="mobile-menu-close"
              aria-label="Close menu"
              onClick={() => setMobileMenuOpen(false)}
            >
              ✕ Close
            </button>

            <div className="mobile-nav-links">
              {navLinks.map(({ to, label, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) => `app-nav-link mobile-nav-link${isActive ? ' active' : ''}`}
                >
                  {label}
                </NavLink>
              ))}
            </div>

            <div className="mobile-menu-footer">
              {user?.name && (
                <span className="user-name-badge mobile-user-name-badge">
                  <span className="user-name-label">Signed in as</span>
                  <span className="user-name-value">{user.name}</span>
                </span>
              )}
              <button type="button" className="mobile-logout" onClick={logout}>
                Logout
              </button>
            </div>
          </div>
        </div>
      )}

      <main className={`app-main ${narrow ? 'narrow' : ''}`}>
        {title && <h1 style={styles.pageTitle}>{title}</h1>}
        {children}
      </main>
    </div>
  );
}

const styles = {
  backBtn: { background: 'none', color: '#64748b', fontSize: 14 },
  logout: { background: 'none', color: '#DC2626', fontSize: 14 },
  pageTitle: { fontSize: 24, fontWeight: 600, marginBottom: 24 },
};
