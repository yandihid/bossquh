// =============================================================================
// CustomerQuotationView.tsx — Public Customer-Facing Quotation Approval Page
// Route: /q/:token
// Auth: None (token is the auth mechanism)
// Design: UI/UX Pro Max · Glass-morphism · Mobile-First · WCAG AA
// All 7 states: loading | valid | already_actioned | expired | revoked | error | success
// =============================================================================
import { useState, useCallback, useRef, useEffect } from 'react';
import { useParams } from 'react-router-dom';

import { useTokenVerification } from './useTokenVerification';
import { useCountdown }          from '../../hooks/useCountdown';
import { A4QuotationSheet }     from '../../components/DocumentPreview/A4QuotationSheet';
import { CustomerActionPanel }  from './CustomerActionPanel';
import { downloadQuotationPDF } from '../../utils/pdfGenerator';
import { computeQuotationLayout } from '../../utils/quotationPagination';


import styles from './CustomerQuotationView.module.css';

// ── Lucide-compatible inline SVG icons (no emoji, per UI/UX Pro Max) ─────────
// We inline SVGs to stay fully self-contained (no separate icon import needed)

function IconBuilding({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
      <path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>
    </svg>
  );
}

function IconClock({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      <circle cx="12" cy="12" r="10"/>
      <polyline points="12 6 12 12 16 14"/>
    </svg>
  );
}

function IconShieldOff({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      <path d="M19.69 14a6.9 6.9 0 0 0 .31-2V5l-8-3-3.16 1.18"/>
      <path d="M4.73 4.73L4 5v7c0 6 8 10 8 10a20.29 20.29 0 0 0 5.62-4.38"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

function IconWifiOff({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      <line x1="1" y1="1" x2="23" y2="23"/>
      <path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/>
      <path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/>
      <path d="M10.71 5.05A16 16 0 0 1 22.56 9"/>
      <path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/>
      <path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
      <line x1="12" y1="20" x2="12.01" y2="20"/>
    </svg>
  );
}

function IconCheckCircle({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
      className={className} aria-hidden="true">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
      <polyline points="22 4 12 14.01 9 11.01"/>
    </svg>
  );
}


function IconRefreshCw({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      <polyline points="23 4 23 10 17 10"/>
      <polyline points="1 20 1 14 7 14"/>
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
    </svg>
  );
}

function IconCheck({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      <polyline className={styles.successSvgPath} points="20 6 9 17 4 12"/>
    </svg>
  );
}

function IconX({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      <line className={styles.rejectSvgPath} x1="18" y1="6" x2="6" y2="18"/>
      <line className={styles.rejectSvgPath} x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  );
}



// ── Confirmation panel type ───────────────────────────────────────────────────
type PendingAction = 'APPROVE' | 'REJECT' | null;

// =============================================================================
// 1. SKELETON LOADING STATE
// =============================================================================
function SkeletonView() {
  return (
    <div className={styles.page} role="status" aria-label="Memuat penawaran...">
      <div className={styles.skeletonCard}>
        <div className={`${styles.skeletonBlock} ${styles.skeletonBadge}`}   />
        <div className={`${styles.skeletonBlock} ${styles.skeletonTitle}`}   />
        <div className={`${styles.skeletonBlock} ${styles.skeletonSub}`}     />
        <div className={`${styles.skeletonBlock} ${styles.skeletonAmount}`}  />
        <div className={`${styles.skeletonBlock} ${styles.skeletonCountdown}`} />
        <div className={styles.skeletonGrid}>
          <div className={`${styles.skeletonBlock} ${styles.skeletonCell}`} />
          <div className={`${styles.skeletonBlock} ${styles.skeletonCell}`} />
          <div className={`${styles.skeletonBlock} ${styles.skeletonCell}`} />
          <div className={`${styles.skeletonBlock} ${styles.skeletonCell}`} />
        </div>
        <div className={`${styles.skeletonBlock} ${styles.skeletonTable}`}  />
        <div className={`${styles.skeletonBlock} ${styles.skeletonBtn1}`}   />
        <div className={`${styles.skeletonBlock} ${styles.skeletonBtn2}`}   />
      </div>
    </div>
  );
}

// =============================================================================
// 2. ACTION SUCCESS SCREEN (post-submit)
// =============================================================================
function SuccessView({ action }: { action: 'APPROVED' | 'REJECTED' }) {
  const approved = action === 'APPROVED';
  return (
    <div className={styles.page}>
      <div className={styles.successCard} role="main">
        <div
          className={`${styles.successIconWrapper} ${
            approved ? styles.successIconApprove : styles.successIconReject
          }`}
        >
          {approved
            ? <IconCheck size={42} />
            : <IconX     size={42} />
          }
        </div>

        <h1 className={styles.successTitle}>
          {approved ? 'Penawaran Disetujui!' : 'Penawaran Ditolak'}
        </h1>
        <p className={styles.successSubtitle}>
          {approved
            ? 'Terima kasih! Penawaran telah disetujui. Tim kami akan segera menghubungi Anda untuk langkah selanjutnya.'
            : 'Terima kasih atas respons Anda. Penawaran telah ditolak. Hubungi pengirim jika ingin mendiskusikan lebih lanjut.'
          }
        </p>
      </div>
      <p className={styles.footer}>Bossquh CRM &mdash; Sistem Pengelolaan Penawaran</p>
    </div>
  );
}

// =============================================================================
// 3. TERMINAL STATE SCREENS (expired / revoked / already_actioned / error)
// =============================================================================
interface StateViewProps {
  icon:        React.ReactNode;
  iconClass:   string;
  title:       string;
  description: string;
  extra?:      React.ReactNode;
}

function StateView({ icon, iconClass, title, description, extra }: StateViewProps) {
  return (
    <div className={styles.page}>
      <div className={styles.stateCard} role="main">
        <div className={`${styles.stateIconWrapper} ${iconClass}`}>
          {icon}
        </div>
        <h1 className={styles.stateTitle}>{title}</h1>
        <p className={styles.stateDescription}>{description}</p>
        {extra}
      </div>
      <p className={styles.footer}>Bossquh CRM &mdash; Sistem Pengelolaan Penawaran</p>
    </div>
  );
}

// =============================================================================
// 4. MAIN COMPONENT
// =============================================================================
export default function CustomerQuotationView() {
  const { token = '' } = useParams<{ token: string }>();

  const {
    status,
    quotationData,
    error,
    isSubmitting,
    actionResult,
    submitAction,
    retry,
  } = useTokenVerification(token);

  const [scale, setScale] = useState(1);
  const deskRef = useRef<HTMLDivElement>(null);

  // ── Resize Observer for dynamic scaling ──
  useEffect(() => {
    if (!deskRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const width = entry.contentRect.width;
        // Desk width minus horizontal paddings (16px left + 16px right = 32px)
        const availableWidth = width - 32;
        if (availableWidth < 794) {
          setScale(availableWidth / 794);
        } else {
          setScale(1);
        }
      }
    });
    observer.observe(deskRef.current);
    return () => observer.disconnect();
  }, [quotationData]);

  // ── Note state ──────────────────────────────────────────────────────────────
  const [note, setNote]           = useState('');

  // ── Confirmation panel state ─────────────────────────────────────────────────
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  // ── Countdown (uses link.expiresAt) ─────────────────────────────────────────
  const expiresAt  = quotationData?.link?.expiresAt ?? null;
  const countdown  = useCountdown(expiresAt);



  // ── Handlers ─────────────────────────────────────────────────────────────────
  const openConfirm  = useCallback((action: 'APPROVE' | 'REJECT') => setPendingAction(action), []);
  const cancelAction = useCallback(() => setPendingAction(null), []);

  const confirmAction = useCallback(async () => {
    if (!pendingAction) return;
    await submitAction(pendingAction, note);
    setPendingAction(null);
  }, [pendingAction, submitAction, note]);

  // ── Route: Action Success ─────────────────────────────────────────────────────
  if (actionResult) {
    return <SuccessView action={actionResult} />;
  }

  // ── Route: Loading (skeleton) ─────────────────────────────────────────────────
  if (status === 'loading') {
    return <SkeletonView />;
  }

  // ── Route: Expired (404) ──────────────────────────────────────────────────────
  if (status === 'expired') {
    return (
      <StateView
        icon={<IconClock size={40} />}
        iconClass={styles.stateIconAmber}
        title="Tautan Telah Kadaluarsa"
        description="Tautan penawaran ini sudah tidak aktif. Silakan hubungi pengirim untuk mendapatkan tautan baru."
      />
    );
  }

  // ── Route: Revoked (410) ──────────────────────────────────────────────────────
  if (status === 'revoked') {
    return (
      <StateView
        icon={<IconShieldOff size={40} />}
        iconClass={styles.stateIconRed}
        title="Tautan Telah Dicabut"
        description="Tautan penawaran ini telah dicabut oleh pengirim dan tidak lagi dapat diakses."
      />
    );
  }

  // ── Route: Already Actioned (409) ─────────────────────────────────────────────
  if (status === 'already_actioned') {
    return (
      <StateView
        icon={<IconCheckCircle size={40} />}
        iconClass={styles.stateIconGreen}
        title="Penawaran Sudah Direspons"
        description="Penawaran ini telah disetujui atau ditolak sebelumnya."
        extra={
          <div className={styles.actionedContact}>
            Jika Anda ingin mengubah respons atau berdiskusi lebih lanjut, silakan hubungi pengirim penawaran secara langsung.
          </div>
        }
      />
    );
  }

  // ── Route: Network / Server Error ─────────────────────────────────────────────
  if (status === 'error') {
    return (
      <StateView
        icon={<IconWifiOff size={40} />}
        iconClass={styles.stateIconGray}
        title="Terjadi Kesalahan"
        description={error ?? 'Gagal memuat penawaran. Periksa koneksi internet Anda.'}
        extra={
          <button
            className={styles.btnRetry}
            onClick={retry}
            type="button"
            aria-label="Coba muat ulang halaman"
          >
            <IconRefreshCw size={16} />
            Coba Lagi
          </button>
        }
      />
    );
  }

  // ── Route: VALID — Main quotation card ───────────────────────────────────────
  if (status !== 'valid' || !quotationData) return null;

  const { quotation } = quotationData;
  const { _denormalized: d, status: qStatus, validUntil, docId, amount } = quotation;
  const layoutPageCount = computeQuotationLayout(quotation, quotationData.settings?.termsAndConditions).pageCount;


  return (
    <>
      <div className={styles.page}>
        <div className={styles.splitLayout}>
          
          {/* ═══════════════════════════════════════════════════════════════
              LEFT PANE — Document Preview (70%)
              ═══════════════════════════════════════════════════════════════ */}
          <div className={styles.documentPane}>
            <div className={styles.documentToolbar}>
              <div className={styles.toolbarLeft}>
                <span className={styles.companyBadgeInline}>
                  <IconBuilding size={12} />
                  {d.company}
                </span>
              </div>
              <button
                className={styles.btnToolbarPrint}
                onClick={() => downloadQuotationPDF('printable-quotation-sheet', `Quotation-${quotation.quotationNumber || `Q-${docId.slice(-8).toUpperCase()}`}.pdf`)}
              >
                Cetak / Simpan PDF
              </button>
            </div>
            <div className={styles.documentDesk} ref={deskRef}>
              <div
                className={styles.documentScaleWrap}
                style={{
                  '--scale-factor': scale,
                  height: `calc(1123px * ${layoutPageCount} * var(--scale-factor, 1) + ${20 * Math.max(0, layoutPageCount - 1)}px * var(--scale-factor, 1))`
                } as React.CSSProperties}
              >
                <div>
                  <A4QuotationSheet quotation={quotation} settings={quotationData.settings} />
                </div>
              </div>
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════════════
              RIGHT PANE — Actions & Discussions (30%)
              ═══════════════════════════════════════════════════════════════ */}
          <div className={styles.actionsPane}>
            <CustomerActionPanel
              status={qStatus}
              expiresAt={expiresAt}
              countdown={countdown}
              docId={docId}
              quotationNumber={quotation.quotationNumber}
              amount={amount}
              validUntil={validUntil}
              isSubmitting={isSubmitting}
              onApprove={() => openConfirm('APPROVE')}
              onReject={() => openConfirm('REJECT')}
            />
          </div>

        </div>
        
        <p className={styles.publicFooter}>
          Bossquh CRM &mdash; Portal Penawaran B2B Resmi
        </p>
      </div>

      {/* ── Inline Confirmation Panel (NOT browser confirm()) ──────────── */}
      {pendingAction && (
        <>
          {/* Backdrop */}
          <div
            className={styles.backdrop}
            onClick={cancelAction}
            role="presentation"
            aria-hidden="true"
          />

          {/* Panel */}
          <div
            className={styles.confirmPanel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-desc"
          >
            {/* Drag handle (mobile only, hidden on desktop via CSS) */}
            <div className={styles.dragHandle} aria-hidden="true" />

            <h2 id="confirm-title" className={styles.confirmTitle}>
              {pendingAction === 'APPROVE'
                ? 'Konfirmasi Persetujuan'
                : 'Konfirmasi Penolakan'
              }
            </h2>

            <p id="confirm-desc" className={styles.confirmDescription}>
              {pendingAction === 'APPROVE'
                ? 'Apakah Anda yakin ingin Menyetujui penawaran ini? Tindakan ini tidak dapat dibatalkan.'
                : 'Apakah Anda yakin ingin Menolak penawaran ini? Tindakan ini tidak dapat dibatalkan.'
              }
            </p>

            {/* Interactive decision note input */}
            <div style={{ marginBottom: '20px', textAlign: 'left' }}>
              <label htmlFor="confirm-note-input" className={styles.confirmNoteLabel} style={{ display: 'block', marginBottom: '6px' }}>
                Catatan / Alasan (Opsional)
              </label>
              <textarea
                id="confirm-note-input"
                placeholder={pendingAction === 'APPROVE'
                  ? 'Masukkan catatan persetujuan Anda di sini (misal: jadwal pengiriman, PO number)...'
                  : 'Masukkan alasan penolakan Anda di sini agar kami dapat merespons revisi...'
                }
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 2000))}
                maxLength={2000}
                rows={3}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  minHeight: '80px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--surface-border)',
                  background: 'var(--surface-input)',
                  color: 'var(--text-primary)',
                  padding: '10px 12px',
                  fontSize: 'var(--text-sm)',
                  fontFamily: 'var(--font-sans)',
                  resize: 'vertical',
                  outline: 'none',
                }}
              />
            </div>

            <div className={styles.confirmActions}>
              {pendingAction === 'APPROVE' ? (
                <button
                  type="button"
                  className={styles.btnConfirmApprove}
                  onClick={confirmAction}
                  disabled={isSubmitting}
                  aria-label={isSubmitting ? 'Memproses persetujuan...' : 'Ya, setujui penawaran'}
                >
                  {isSubmitting
                    ? <><span className={styles.btnSpinner} aria-hidden="true" /> Memproses...</>
                    : <>Ya, Setujui</>
                  }
                </button>
              ) : (
                <button
                  type="button"
                  className={styles.btnConfirmReject}
                  onClick={confirmAction}
                  disabled={isSubmitting}
                  aria-label={isSubmitting ? 'Memproses penolakan...' : 'Ya, tolak penawaran'}
                >
                  {isSubmitting
                    ? <><span className={styles.btnSpinner} aria-hidden="true" /> Memproses...</>
                    : <>Ya, Tolak</>
                  }
                </button>
              )}

              <button
                type="button"
                className={styles.btnCancel}
                onClick={cancelAction}
                disabled={isSubmitting}
                aria-label="Batalkan tindakan ini"
              >
                Batal
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
