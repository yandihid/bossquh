// =============================================================================
// AppShell.tsx — CSS Grid layout: sidebar + header + main content
// =============================================================================
import { useState, useCallback } from 'react';
import { Sidebar } from './Sidebar';
import { Header }  from './Header';
import styles from './AppShell.module.css';

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const openSidebar  = useCallback(() => setSidebarOpen(true),  []);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  return (
    <div className={styles.shell}>
      {/* Mobile overlay backdrop */}
      {sidebarOpen && (
        <div
          className={styles.backdrop}
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside className={`${styles.sidebarSlot} ${sidebarOpen ? styles.sidebarOpen : ''}`}>
        <Sidebar onClose={closeSidebar} />
      </aside>

      {/* Header */}
      <header className={styles.headerSlot}>
        <Header onMenuClick={openSidebar} />
      </header>

      {/* Main content */}
      <main className={styles.main}>
        {children}
      </main>
    </div>
  );
}
