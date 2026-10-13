// =============================================================================
// StatusPill — Maps QuotationStatus to correct pill class + lucide icon
// =============================================================================
import {
  CheckCircle2,
  Send,
  FileText,
  XCircle,
  Clock,
} from 'lucide-react';
import { QuotationStatus } from '../../types/quotation';
import styles from './StatusPill.module.css';

interface StatusPillProps {
  status: QuotationStatus;
}

const STATUS_MAP: Record<
  QuotationStatus,
  { label: string; pillClass: string; Icon: React.ComponentType<{ size?: number }> }
> = {
  [QuotationStatus.APPROVED]: {
    label:     'Approved',
    pillClass: 'pill-success',
    Icon:      CheckCircle2,
  },
  [QuotationStatus.SENT]: {
    label:     'Sent',
    pillClass: 'pill-warning',
    Icon:      Send,
  },
  [QuotationStatus.DRAFT]: {
    label:     'Draft',
    pillClass: 'pill-warning',
    Icon:      FileText,
  },
  [QuotationStatus.REJECTED]: {
    label:     'Rejected',
    pillClass: 'pill-danger',
    Icon:      XCircle,
  },
  [QuotationStatus.EXPIRED]: {
    label:     'Expired',
    pillClass: 'pill-neutral',
    Icon:      Clock,
  },
};

export function StatusPill({ status }: StatusPillProps) {
  const { label, pillClass, Icon } = STATUS_MAP[status] ?? STATUS_MAP[QuotationStatus.DRAFT];

  return (
    <span className={`${styles.pill} ${pillClass}`}>
      <span className={styles.icon}>
        <Icon size={11} />
      </span>
      {label}
    </span>
  );
}
