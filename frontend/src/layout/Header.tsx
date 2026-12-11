// =============================================================================
// Header.tsx — Top bar: hamburger (mobile) + breadcrumb + avatar + datetime
// =============================================================================
import { useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMemo, useState, useEffect } from 'react';
import styles from './Header.module.css';
import { ThemeToggle } from '../components/ThemeToggle/ThemeToggle';


interface HeaderProps {
  onMenuClick: () => void;
}

// ---------------------------------------------------------------------------
// Breadcrumb computation from pathname
// ---------------------------------------------------------------------------
function useBreadcrumbs() {
  const { pathname } = useLocation();

  return useMemo(() => {
    const crumbs: { label: string; path: string }[] = [
      { label: 'Dashboard', path: '/internal' },
    ];

    if (pathname === '/internal' || pathname === '/internal/') {
      return crumbs;
    }

    const staticRouteLabels: Record<string, string> = {
      '/internal/new': 'Buat Penawaran',
      '/internal/customers': 'Customers',
      '/internal/users': 'Users',
      '/internal/settings': 'Pengaturan Branding',
      '/internal/architecture': 'System Architecture',
    };

    const normalizedPath = pathname.endsWith('/') && pathname.length > 1
      ? pathname.slice(0, -1)
      : pathname;

    if (staticRouteLabels[normalizedPath]) {
      crumbs.push({ label: staticRouteLabels[normalizedPath], path: normalizedPath });
      return crumbs;
    }

    // /internal/:id — dynamic quotation detail
    const match = pathname.match(/^\/internal\/(.+)$/);
    if (match) {
      crumbs.push({ label: 'Detail Penawaran', path: pathname });
    }

    return crumbs;
  }, [pathname]);
}

// ---------------------------------------------------------------------------
// Live clock
// ---------------------------------------------------------------------------
function useClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export function Header({ onMenuClick }: HeaderProps) {
  const breadcrumbs = useBreadcrumbs();
  const { user }    = useAuth();
  const now         = useClock();

  const initials = user?.email
    ? user.email.slice(0, 2).toUpperCase()
    : 'U';

  const dateStr = now.toLocaleDateString('id-ID', {
    weekday: 'short',
    day:     'numeric',
    month:   'short',
    year:    'numeric',
  });

  const timeStr = now.toLocaleTimeString('id-ID', {
    hour:   '2-digit',
    minute: '2-digit',
  });

  return (
    <div className={styles.header}>
      {/* ── Left: hamburger (mobile) + breadcrumb ── */}
      <div className={styles.left}>
        <button
          className={styles.menuBtn}
          onClick={onMenuClick}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>

        <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
          {breadcrumbs.map((crumb, idx) => (
            <span key={crumb.path} className={styles.breadcrumbItem}>
              {idx > 0 && (
                <span className={styles.separator} aria-hidden="true">/</span>
              )}
              <span
                className={
                  idx === breadcrumbs.length - 1
                    ? styles.breadcrumbCurrent
                    : styles.breadcrumbLink
                }
              >
                {crumb.label}
              </span>
            </span>
          ))}
        </nav>
      </div>

      {/* ── Right: date/time + theme toggle + avatar ── */}
      <div className={styles.right}>
        <div className={styles.clock}>
          <span className={styles.time}>{timeStr}</span>
          <span className={styles.date}>{dateStr}</span>
        </div>
        <ThemeToggle />
        <div
          className={styles.avatar}
          title={user?.email ?? 'User'}
          aria-label={`Logged in as ${user?.email ?? 'User'}`}
        >
          {initials}
        </div>
      </div>
    </div>
  );
}
