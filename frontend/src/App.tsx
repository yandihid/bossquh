// =============================================================================
// App.tsx — React Router v6 with Firebase Auth guard via AuthContext
// =============================================================================
import { Suspense, lazy, useEffect, useState } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { QuotationDashboard }    from './features/quotation-management/QuotationDashboard';
import { QuotationDetail }       from './features/quotation-management/QuotationDetail';
import { AppShell }              from './layout/AppShell';
import { ThemeProvider }         from './context/ThemeContext';
import { useSettingsStore }      from './store/settingsStore';


// Lazy-load customer-facing view (separate bundle chunk)
const CustomerQuotationView = lazy(() => import('./pages/CustomerQuotationView/CustomerQuotationView'));
const CustomerList = lazy(() => import('./features/master-data/CustomerList'));
const UserList     = lazy(() => import('./features/master-data/UserList'));
const Settings     = lazy(() => import('./features/settings/Settings'));
const SystemArchitecture = lazy(() => import('./features/system-architecture/SystemArchitecture'));

import loginStyles from './LoginForm.module.css';

// ---------------------------------------------------------------------------
// Login Form — uses AuthContext.signIn
// ---------------------------------------------------------------------------
function LoginForm() {
  const { signIn }              = useAuth();
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);
  const settings = useSettingsStore((state) => state.settings);
  const fetchSettings = useSettingsStore((state) => state.fetchSettings);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signIn(email, password);
    } catch {
      setError('Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={loginStyles.page}>
      <div className={loginStyles.pageBg} />
      <div className={loginStyles.card}>
        {settings?.logoUrl ? (
          <div className={loginStyles.logoWrapper}>
            <img src={settings.logoUrl} alt="Bossquh Logo" className={loginStyles.brandLogoImg} />
          </div>
        ) : (
          <div className={loginStyles.brandRow}>
            <div className={loginStyles.brandIcon}>B</div>
            <h1 className={loginStyles.logo}>
              Bossquh<span className={loginStyles.logoAccent}>CRM</span>
            </h1>
          </div>
        )}
        <p className={loginStyles.subtitle}>Sign in to access the internal dashboard</p>
        <div className={loginStyles.divider} />
        <form onSubmit={handleSubmit} noValidate>
          <div className={loginStyles.fieldGroup}>
            <label className={loginStyles.label}>Email</label>
            <input
              type="email"
              className={loginStyles.input}
              placeholder="admin@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div className={loginStyles.fieldGroup}>
            <label className={loginStyles.label}>Password</label>
            <input
              type="password"
              className={loginStyles.input}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error && <p className={loginStyles.errorMsg}>{error}</p>}
          <button type="submit" className={loginStyles.btn} disabled={loading}>
            {loading ? 'Signing in…' : 'Sign In →'}
          </button>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Auth Guard — reads from AuthContext
// ---------------------------------------------------------------------------
function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, authLoaded } = useAuth();

  if (!authLoaded) {
    return (
      <div className={loginStyles.loadingContainer}>
        Loading…
      </div>
    );
  }
  if (!user) return <LoginForm />;
  return <>{children}</>;
}

// ---------------------------------------------------------------------------
// Scroll Reset
// ---------------------------------------------------------------------------
function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

// ---------------------------------------------------------------------------
// Inner App (needs to be inside BrowserRouter for hooks)
// ---------------------------------------------------------------------------
function InnerApp() {
  return (
    <>
      <ScrollReset />
      <Suspense
        fallback={
          <div className={loginStyles.loadingContainer}>
            Loading…
          </div>
        }
      >
        <Routes>
          {/* Root → redirect to /internal */}
          <Route path="/" element={<Navigate to="/internal" replace />} />

          {/* Internal — protected routes */}
          <Route
            path="/internal"
            element={
              <RequireAuth>
                <QuotationDashboard />
              </RequireAuth>
            }
          />
          <Route
            path="/internal/new"
            element={
              <RequireAuth>
                <QuotationDashboard />
              </RequireAuth>
            }
          />
          <Route
            path="/internal/customers"
            element={
              <RequireAuth>
                <AppShell>
                  <CustomerList />
                </AppShell>
              </RequireAuth>
            }
          />
          <Route
            path="/internal/users"
            element={
              <RequireAuth>
                <AppShell>
                  <UserList />
                </AppShell>
              </RequireAuth>
            }
          />
          <Route
            path="/internal/settings"
            element={
              <RequireAuth>
                <AppShell>
                  <Settings />
                </AppShell>
              </RequireAuth>
            }
          />
          <Route
            path="/internal/architecture"
            element={
              <RequireAuth>
                <AppShell>
                  <SystemArchitecture />
                </AppShell>
              </RequireAuth>
            }
          />
          <Route
            path="/internal/:id"
            element={
              <RequireAuth>
                <QuotationDetail />
              </RequireAuth>
            }
          />
          <Route
            path="/internal/:id/edit"
            element={
              <RequireAuth>
                <QuotationDetail />
              </RequireAuth>
            }
          />

          {/* Customer — public, no auth */}
          <Route path="/q/:token" element={<CustomerQuotationView />} />

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/internal" replace />} />
        </Routes>
      </Suspense>

      {/* react-hot-toast */}
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: 'var(--surface-elevated)',
            color:      'var(--text-primary)',
            border:     '1px solid var(--surface-border)',
            fontFamily: 'var(--font-sans)',
            fontSize:   '0.875rem',
          },
        }}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// App Root — wraps everything in AuthProvider + BrowserRouter
// ---------------------------------------------------------------------------
export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <InnerApp />
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

