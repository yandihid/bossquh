// =============================================================================
// CustomerActionPanel.tsx — Right column action panel for Customer Portal
// =============================================================================
import { Clock, ShieldCheck, Check, AlertTriangle } from 'lucide-react';
import { formatIDR, formatDate } from '../../utils/formatters';
import type { QuotationStatus } from '../../types/quotation';
import { DiscussionPanel } from '../../components/Discussion/DiscussionPanel';
import styles from './CustomerQuotationView.module.css';

interface CustomerActionPanelProps {
  status: QuotationStatus;
  expiresAt: string | null;
  countdown: {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isExpired: boolean;
    status: 'normal' | 'warning' | 'critical' | 'expired';
  };
  docId: string;
  quotationNumber?: string;
  amount: number;
  validUntil: string;
  isSubmitting: boolean;
  onApprove: () => void;
  onReject: () => void;
}

const STATUS_LABELS: Record<QuotationStatus, string> = {
  DRAFT:    'Draft',
  SENT:     'Terkirim',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
  EXPIRED:  'Kadaluarsa',
};

function getPillClass(status: QuotationStatus): string {
  switch (status) {
    case 'APPROVED': return styles.pillSuccess;
    case 'SENT':
    case 'DRAFT':    return styles.pillWarning;
    case 'REJECTED': return styles.pillDanger;
    default:         return styles.pillNeutral;
  }
}

export function CustomerActionPanel({
  status,
  expiresAt,
  countdown,
  docId,
  quotationNumber,
  amount,
  validUntil,
  isSubmitting,
  onApprove,
  onReject,
}: CustomerActionPanelProps) {
  const canAct = status === 'SENT' || status === 'DRAFT';

  // Countdown wrapper class
  const countdownClass = `${styles.countdownWrapper} ${
    countdown.status === 'critical' ? styles.countdownCritical :
    countdown.status === 'warning'  ? styles.countdownWarning  :
    countdown.isExpired             ? styles.countdownExpired   :
    styles.countdownNormal
  }`;

  return (
    <div className={styles.stickyPanel}>
      {/* Secured Document Trust Badge */}
      <div className={styles.trustBadge}>
        <ShieldCheck size={14} />
        <span>Secured Document by Bossquh CRM</span>
      </div>

      {/* Status & Details Card */}
      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>Status Dokumen</h2>
          <span className={`${styles.statusPill} ${getPillClass(status)}`}>
            {STATUS_LABELS[status]}
          </span>
        </div>

        <div className={styles.actionCardBody}>
          {/* Countdown timer */}
          {canAct && expiresAt && !countdown.isExpired && (
            <div className={countdownClass} role="timer" aria-live="polite">
              <span className={styles.countdownIcon}>
                <Clock size={16} />
              </span>
              <span className={styles.countdownLabel}>Batas Respons:</span>
              <span className={styles.countdownValue}>
                {countdown.days > 0 && `${countdown.days}h `}
                {countdown.hours > 0 && `${countdown.hours}j `}
                {`${countdown.minutes}m`}
                {countdown.days === 0 && countdown.hours === 0 && ` ${countdown.seconds}d`}
              </span>
            </div>
          )}

          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>No. Penawaran</span>
            <span className={styles.metaVal}>{quotationNumber || `#${docId.slice(-8).toUpperCase()}`}</span>
          </div>
          
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>Total Penawaran</span>
            <span className={styles.metaValAmount}>{formatIDR(amount)}</span>
          </div>

          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>Berlaku Hingga</span>
            <span className={styles.metaVal}>{formatDate(validUntil)}</span>
          </div>
        </div>
      </section>

      {/* Discussion & Negotiation Panel (Realtime) */}
      <DiscussionPanel quotationId={docId} userRole="CUSTOMER" />

      {/* Decision Actions Buttons */}
      {canAct && (
        <div className={styles.decisionActions}>
          <button
            type="button"
            className={styles.btnApproveNew}
            onClick={onApprove}
            disabled={isSubmitting}
            aria-label="Setujui penawaran ini"
          >
            <Check size={16} strokeWidth={3} />
            Setujui Penawaran
          </button>
          
          <button
            type="button"
            className={styles.btnRejectNew}
            onClick={onReject}
            disabled={isSubmitting}
            aria-label="Tolak penawaran ini"
          >
            <AlertTriangle size={15} />
            Tolak Penawaran
          </button>
        </div>
      )}
    </div>
  );
}
