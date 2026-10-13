// =============================================================================
// constants.ts — Application-wide constants
// =============================================================================
import type { QuotationStatus } from '../types/quotation';

/** Zustand store TTL: 1 hour in milliseconds */
export const STORE_TTL_MS = 3_600_000;

/** API base URL from Vite env */
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL as string;

/** Frontend base URL for link sharing */
export const FRONTEND_URL = import.meta.env.VITE_FRONTEND_URL as string | undefined;

/** Link validity options in days */
export const LINK_VALIDITY_OPTIONS = [
  { label: '7 hari',  value: 7  },
  { label: '14 hari', value: 14 },
  { label: '30 hari', value: 30 },
  { label: '60 hari', value: 60 },
  { label: '90 hari', value: 90 },
] as const;

/** Max character length for notes/messages */
export const MAX_NOTE_LENGTH = 2000;

/** Pagination page size for AdvancedDataTable */
export const TABLE_PAGE_SIZE = 20;

/** Status display labels */
export const STATUS_LABELS: Record<QuotationStatus, string> = {
  DRAFT:    'Draft',
  SENT:     'Terkirim',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
  EXPIRED:  'Kadaluarsa',
};

/** Status to pill class mapping */
export const STATUS_PILL_CLASS: Record<QuotationStatus, string> = {
  APPROVED: 'pill-success',
  SENT:     'pill-warning',
  DRAFT:    'pill-warning',
  REJECTED: 'pill-danger',
  EXPIRED:  'pill-neutral',
};

/** KPI countdown color thresholds (ms) */
export const COUNTDOWN_CRITICAL_MS = 3_600_000;   // < 1h  → red pulse
export const COUNTDOWN_WARNING_MS  = 86_400_000;  // < 24h → amber
