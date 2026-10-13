import { useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Plus, LogOut, X, Users, Building2, Settings, Cpu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSettingsStore } from '../store/settingsStore';
import styles from './Sidebar.module.css';

interface SidebarProps {
  onClose?: () => void;
}

export function Sidebar({ onClose }: SidebarProps) {
  const { user, signOut } = useAuth();
  const navigate          = useNavigate();
  const settings = useSettingsStore((state) => state.settings);
  const fetchSettings = useSettingsStore((state) => state.fetchSettings);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  // User initials for avatar
  const initials = user?.email
    ? user.email.slice(0, 2).toUpperCase()
    : 'CRM';

  return (
    <nav className={styles.sidebar} aria-label="Main navigation">
      {/* ── Logo ── */}
      <div className={styles.logoRow}>
        {settings?.logoUrl ? (
          <img src={settings.logoUrl} alt="Company Logo" className={styles.logoImage} />
        ) : (
          <span className={styles.logo}>
            Bossquh<span className={styles.logoAccent}>CRM</span>
          </span>
        )}
        {/* Mobile close button */}
        {onClose && (
          <button
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* ── Nav Links ── */}
      <div className={styles.navSection}>
        <p className={styles.navLabel}>Menu</p>
        <NavLink
          to="/internal"
          end
          className={({ isActive }) =>
            `${styles.navLink} ${isActive ? styles.active : ''}`
          }
          onClick={onClose}
        >
          <LayoutDashboard size={18} className={styles.navIcon} />
          <span>Dashboard</span>
        </NavLink>

        <NavLink
          to="/internal/new"
          className={({ isActive }) =>
            `${styles.navLink} ${isActive ? styles.active : ''}`
          }
          onClick={onClose}
        >
          <Plus size={18} className={styles.navIcon} />
          <span>Buat Penawaran</span>
        </NavLink>

        <NavLink
          to="/internal/settings"
          className={({ isActive }) =>
            `${styles.navLink} ${isActive ? styles.active : ''}`
          }
          onClick={onClose}
        >
          <Settings size={18} className={styles.navIcon} />
          <span>Settings</span>
        </NavLink>

        <NavLink
          to="/internal/architecture"
          className={({ isActive }) =>
            `${styles.navLink} ${isActive ? styles.active : ''}`
          }
          onClick={onClose}
        >
          <Cpu size={18} className={styles.navIcon} />
          <span>Sistem & Arsitektur</span>
        </NavLink>
      </div>

      {/* ── Master Data Links ── */}
      <div className={styles.navSection}>
        <p className={styles.navLabel}>MASTER DATA</p>
        <NavLink
          to="/internal/customers"
          className={({ isActive }) =>
            `${styles.navLink} ${isActive ? styles.active : ''}`
          }
          onClick={onClose}
        >
          <Building2 size={18} className={styles.navIcon} />
          <span>Data Customer</span>
        </NavLink>

        <NavLink
          to="/internal/users"
          className={({ isActive }) =>
            `${styles.navLink} ${isActive ? styles.active : ''}`
          }
          onClick={onClose}
        >
          <Users size={18} className={styles.navIcon} />
          <span>Data User</span>
        </NavLink>
      </div>


      {/* ── User Section (bottom) ── */}
      <div className={styles.userSection}>
        <div className={styles.userInfo}>
          <div className={styles.avatar} aria-hidden="true">
            {initials}
          </div>
          <div className={styles.userMeta}>
            <span className={styles.userEmail} title={user?.email ?? ''}>
              {user?.email ?? 'Internal User'}
            </span>
            <span className={styles.userRole}>Internal Admin</span>
          </div>
        </div>
        <button
          className={styles.signOutBtn}
          onClick={handleSignOut}
          aria-label="Sign out"
        >
          <LogOut size={16} />
          <span>Sign Out</span>
        </button>
      </div>
    </nav>
  );
}
