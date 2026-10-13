// =============================================================================
// QuotationDashboard.tsx — Main CRM dashboard with KPIs + table
// =============================================================================
import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  TrendingUp, FileText, CheckCircle, Clock,
  FileEdit, BarChart2, AlertCircle, RefreshCw, Plus, LayoutDashboard,
} from 'lucide-react';
import { AppShell }           from '../../layout/AppShell';
import { KPICard }            from './components/KPICard/KPICard';
import { QuotationTable }     from './components/QuotationTable/QuotationTable';
import { useQuotationStore }  from '../../store/quotationStore';
import { useQuotationStats }  from '../../hooks/useQuotationStats';
import { formatIDRCompact }   from '../../utils/formatters';
import { QuotationForm }      from '../../components/QuotationForm/QuotationForm';
import styles from './QuotationDashboard.module.css';


// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function QuotationDashboard() {
  const navigate                        = useNavigate();
  const location                        = useLocation();
  const { quotations, isLoading, error, fetchQuotations, invalidateCache } =
    useQuotationStore();
  const stats                           = useQuotationStats();
  const [refreshing, setRefreshing]     = useState(false);
  const showNewModal                    = location.pathname === '/internal/new';


  // ── Initial fetch (respects TTL cache) ──
  useEffect(() => {
    fetchQuotations();
  }, [fetchQuotations]);

  // ── Manual refresh ──
  const handleRefresh = async () => {
    setRefreshing(true);
    invalidateCache();
    await fetchQuotations();
    setRefreshing(false);
  };

  // ── Decisive stats for KPIs ──
  const decisive       = stats.approved + stats.rejected;
  const approvedPct    = decisive > 0
    ? `${((stats.approved / decisive) * 100).toFixed(0)}% dari keputusan`
    : 'Belum ada keputusan';

  return (
    <AppShell>
      <div className={styles.page}>
        {/* ── Page Title ── */}
        <div className={styles.pageHeader}>
          <div className={styles.pageTitleWrap}>
            <div className={styles.pageTitleRow}>
              <div className={styles.pageTitleIcon}>
                <LayoutDashboard size={22} />
              </div>
              <h1 className={styles.pageTitle}>Dashboard Penawaran</h1>
            </div>
            <p className={styles.pageSubtitle}>
              Ringkasan pipeline dan status semua penawaran
            </p>
          </div>
          <div className={styles.headerActions}>
            <button
              className={styles.refreshBtn}
              onClick={handleRefresh}
              disabled={isLoading || refreshing}
              aria-label="Refresh data"
            >
              <RefreshCw
                size={15}
                className={refreshing || isLoading ? styles.spinning : ''}
              />
              <span>Refresh</span>
            </button>
            <button
              className={styles.newBtn}
              onClick={() => navigate('/internal/new')}
            >
              <Plus size={15} />
              <span>Buat Penawaran</span>
            </button>
          </div>
        </div>

        {/* ── Error state ── */}
        {error && !isLoading && (
          <div className={styles.errorBanner}>
            <span className={styles.errorText}>⚠ {error}</span>
            <button className={styles.retryBtn} onClick={handleRefresh}>
              Coba Lagi
            </button>
          </div>
        )}

        {/* ── KPI Cards Grid ── */}
        <section className={styles.kpiGrid} aria-label="KPI metrics">
          {/* 1. Total Pipeline */}
          <KPICard
            title="Total Pipeline"
            value={isLoading ? '—' : formatIDRCompact(stats.totalPipeline)}
            subtitle="Tidak termasuk Kadaluarsa"
            icon={<TrendingUp size={20} />}
            color="blue"
          />

          {/* 2. Total Quotations */}
          <KPICard
            title="Total Penawaran"
            value={isLoading ? '—' : stats.total}
            subtitle="Semua status"
            icon={<FileText size={20} />}
            color="blue"
          />

          {/* 3. Approved */}
          <KPICard
            title="Disetujui"
            value={isLoading ? '—' : stats.approved}
            subtitle={approvedPct}
            icon={<CheckCircle size={20} />}
            color="green"
          />

          {/* 4. Pending Review (SENT) */}
          <KPICard
            title="Menunggu Review"
            value={isLoading ? '—' : stats.sent}
            subtitle="Status SENT"
            icon={<Clock size={20} />}
            color="amber"
          />

          {/* 5. Draft */}
          <KPICard
            title="Draft"
            value={isLoading ? '—' : stats.draft}
            subtitle="Belum terkirim"
            icon={<FileEdit size={20} />}
            color="amber"
          />

          {/* 6. Conversion Rate */}
          <KPICard
            title="Conversion Rate"
            value={isLoading ? '—' : `${stats.conversionRate.toFixed(1)}%`}
            subtitle="Approved / (Approved + Rejected)"
            icon={<BarChart2 size={20} />}
            color="green"
          />

          {/* 7. Expired */}
          <KPICard
            title="Kadaluarsa"
            value={isLoading ? '—' : stats.expired}
            subtitle="Penawaran expired"
            icon={<AlertCircle size={20} />}
            color="gray"
          />
        </section>

        {/* ── Skeleton for KPIs when loading ── */}
        {isLoading && (
          <div className={styles.kpiSkeleton}>
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className={`${styles.kpiSkeletonCard} skeleton`} />
            ))}
          </div>
        )}

        {/* ── Data Table ── */}
        <section className={styles.tableSection}>
          <div className={styles.tableSectionHeader}>
            <div>
              <h2 className={styles.tableSectionTitle}>Semua Penawaran</h2>
              <p className={styles.tableSectionSubtitle}>
                {isLoading ? 'Memuat…' : `${quotations.length} penawaran ditemukan`}
              </p>
            </div>
          </div>

          {/* Empty state (no data, not loading) */}
          {!isLoading && !error && quotations.length === 0 ? (
            <div className={styles.emptyState}>
              <FileText size={48} className={styles.emptyIcon} />
              <h3 className={styles.emptyTitle}>Belum ada penawaran</h3>
              <p className={styles.emptySubtitle}>
                Mulai buat penawaran pertama Anda untuk customer.
              </p>
              <button
                className={styles.newBtn}
                onClick={() => navigate('/internal/new')}
              >
                <Plus size={16} />
                <span>Buat Penawaran Pertama</span>
              </button>
            </div>
          ) : (
            <QuotationTable
              data={quotations}
              isLoading={isLoading}
            />
          )}
        </section>
      </div>
      {showNewModal && <QuotationForm />}
    </AppShell>
  );
}

