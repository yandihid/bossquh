// =============================================================================
// QuotationDetail.tsx — Two-column detail view: quotation info + notes
// =============================================================================
import { useEffect, useState, useRef }  from 'react';
import { useParams, useNavigate, useLocation }       from 'react-router-dom';
import {
  ArrowLeft, Link2, RefreshCw, FileText, FileEdit
} from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell }           from '../../layout/AppShell';
import { StatusPill }         from '../../components/StatusPill/StatusPill';
import { GenerateLinkModal }  from '../../components/GenerateLinkModal/GenerateLinkModal';
import { A4QuotationSheet }   from '../../components/DocumentPreview/A4QuotationSheet';
import { useQuotationStore }  from '../../store/quotationStore';
import { useSettingsStore }   from '../../store/settingsStore';
import { formatIDR, formatDate, formatRelative } from '../../utils/formatters';
import { downloadQuotationPDF } from '../../utils/pdfGenerator';
import { computeQuotationLayout } from '../../utils/quotationPagination';
import { DiscussionPanel } from '../../components/Discussion/DiscussionPanel';
import { QuotationForm } from '../../components/QuotationForm/QuotationForm';
import styles from './QuotationDetail.module.css';

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function QuotationDetail() {
  const { id }     = useParams<{ id: string }>();
  const navigate   = useNavigate();
  const location   = useLocation();

  const {
    quotations, selectedQuotation, setSelected,
    fetchQuotations, isLoading, error,
    invalidateCache,
    updateQuotation,
  } = useQuotationStore();
  const settings = useSettingsStore((state) => state.settings);

  const [showLinkModal, setShowLinkModal] = useState(false);
  const [scale, setScale] = useState(1);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const isEditing = location.pathname.endsWith('/edit');

  // ── Find / set selected quotation ──
  useEffect(() => {
    if (!quotations.length) {
      fetchQuotations();
    }
  }, [fetchQuotations, quotations.length]);

  useEffect(() => {
    const found = quotations.find((q) => q.docId === id) ?? null;
    setSelected(found);
  }, [quotations, id, setSelected]);

  // ── Resize Observer for dynamic scaling ──
  useEffect(() => {
    if (!workspaceRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const width = entry.contentRect.width;
        // Workspace width minus horizontal paddings (20px left + 20px right = 40px)
        const availableWidth = width - 40;
        if (availableWidth < 794) {
          setScale(availableWidth / 794);
        } else {
          setScale(1);
        }
      }
    });
    observer.observe(workspaceRef.current);
    return () => observer.disconnect();
  }, [selectedQuotation]);

  // ── Handle refresh ──
  const handleRefresh = () => {
    invalidateCache();
    fetchQuotations();
  };

  // ── Loading state ──
  if (isLoading && !selectedQuotation) {
    return (
      <AppShell>
        <div className={styles.loadingPage}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`${styles.skeletonBlock} skeleton`} />
          ))}
        </div>
      </AppShell>
    );
  }

  // ── Error / not found ──
  if (error || (!isLoading && !selectedQuotation)) {
    return (
      <AppShell>
        <div className={styles.notFound}>
          <h2 className={styles.notFoundTitle}>
            {error ? 'Terjadi Kesalahan' : 'Penawaran Tidak Ditemukan'}
          </h2>
          <p className={styles.notFoundSubtitle}>
            {error ?? `Penawaran dengan ID "${id}" tidak ditemukan.`}
          </p>
          <div className={styles.notFoundActions}>
            <button className={styles.backBtn} onClick={() => navigate('/internal')}>
              <ArrowLeft size={16} /> Kembali ke Dashboard
            </button>
            {error && (
              <button className={styles.retryBtn} onClick={handleRefresh}>
                <RefreshCw size={16} /> Coba Lagi
              </button>
            )}
          </div>
        </div>
      </AppShell>
    );
  }

  const q = selectedQuotation!;
  const layoutPageCount = computeQuotationLayout(q, settings?.termsAndConditions).pageCount;

  return (
    <AppShell>
      <div className={styles.page}>
        {/* ── Back navigation ── */}
        <button
          className={styles.backBtn}
          onClick={() => navigate('/internal')}
        >
          <ArrowLeft size={16} />
          <span>Kembali ke Dashboard</span>
        </button>

        {/* ── Two-column split-pane layout ── */}
        <div className={styles.columns}>

          {/* ═══════════════════════════════════════════════════════════════
              LEFT COLUMN — Live A4 Document Preview (70%)
              ═══════════════════════════════════════════════════════════════ */}
          <div className={styles.leftCol}>
            <div className={styles.documentToolbar}>
              <div className={styles.toolbarLeft}>
                <FileText size={16} />
                <span className={styles.toolbarTitle}>Live Document Preview (A4)</span>
              </div>
              <button
                className={styles.toolbarPrintBtn}
                onClick={() => downloadQuotationPDF('printable-quotation-sheet', `Quotation-${q.quotationNumber || `Q-${q.docId.slice(-8).toUpperCase()}`}.pdf`)}
              >
                Cetak / Unduh PDF
              </button>
            </div>
            <div className={styles.documentWorkspace} ref={workspaceRef}>
              <div
                className={styles.a4ScaleWrapper}
                style={{
                  '--scale-factor': scale,
                  height: `calc(1123px * ${layoutPageCount} * var(--scale-factor, 1) + ${20 * Math.max(0, layoutPageCount - 1)}px * var(--scale-factor, 1))`
                } as React.CSSProperties}
              >
                <div>
                  <A4QuotationSheet quotation={q} />
                </div>
              </div>
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════════════
              RIGHT COLUMN — Action & Communication Panel (30%)
              ═══════════════════════════════════════════════════════════════ */}
          <div className={styles.rightCol}>
            <div className={styles.stickyPanel}>
              
              {/* Status & Aksi Card */}
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h2 className={styles.cardTitle}>Status & Aksi</h2>
                  <StatusPill status={q.status} />
                </div>
                <div className={styles.actionBody}>
                  <div className={styles.metaInfoRow}>
                    <span className={styles.metaInfoLabel}>No. Penawaran</span>
                    <span className={styles.metaInfoValue}>{q.quotationNumber || `#${q.docId.slice(-8).toUpperCase()}`}</span>
                  </div>
                  <div className={styles.metaInfoRow}>
                    <span className={styles.metaInfoLabel}>Total Nilai</span>
                    <span className={styles.metaInfoValueAmount}>{formatIDR(q.amount)}</span>
                  </div>
                  <div className={styles.metaInfoRow}>
                    <span className={styles.metaInfoLabel}>Berlaku Hingga</span>
                    <span className={styles.metaInfoValue}>
                      {formatDate(q.validUntil)}
                      <span className={styles.metaRelative}>{` (${formatRelative(q.validUntil)})`}</span>
                    </span>
                  </div>
                  
                  <div className={styles.primaryActions}>
                    {!['APPROVED', 'REJECTED', 'EXPIRED'].includes(q.status) ? (
                      <button
                        className={styles.editActionBtn}
                        onClick={() => navigate(`/internal/${q.docId}/edit`)}
                      >
                        <FileEdit size={15} />
                        <span>Edit Penawaran</span>
                      </button>
                    ) : (
                      <button
                        className={styles.resetStatusBtn}
                        onClick={async () => {
                          try {
                            await updateQuotation(q.docId, { status: 'SENT' });
                            toast.success('Status penawaran berhasil diubah kembali ke TERKIRIM (SENT).');
                          } catch (err) {
                            console.error(err);
                            toast.error('Gagal mengatur ulang status penawaran.');
                          }
                        }}
                      >
                        <RefreshCw size={15} />
                        <span>Reset ke Terkirim (SENT)</span>
                      </button>
                    )}

                    <button
                      className={styles.generateLinkBtn}
                      onClick={() => setShowLinkModal(true)}
                    >
                      <Link2 size={15} />
                      <span>Generate Tautan</span>
                    </button>
                    
                    <button
                      className={styles.printActionBtn}
                      onClick={() => downloadQuotationPDF('printable-quotation-sheet', `Quotation-${q.quotationNumber || `Q-${q.docId.slice(-8).toUpperCase()}`}.pdf`)}
                    >
                      Unduh PDF
                    </button>
                  </div>
                </div>
              </section>

              {/* Riwayat Komunikasi Card */}
              <div style={{ flex: 1, minHeight: 400, marginTop: 16 }}>
                <DiscussionPanel quotationId={q.docId} userRole="ADMIN" />
              </div>

            </div>
          </div>
        </div>
      </div>

      {/* Generate Link Modal */}
      {showLinkModal && (
        <GenerateLinkModal
          quotationId={q.docId}
          onClose={() => setShowLinkModal(false)}
        />
      )}

      {/* Edit Quotation Modal */}
      {isEditing && <QuotationForm />}
    </AppShell>
  );
}
