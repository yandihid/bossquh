// =============================================================================
// useQuotationStats.ts — Memoized KPI computation from Zustand store
// =============================================================================
import { useMemo } from 'react';
import { useQuotationStore } from '../store/quotationStore';
import type { QuotationStatus } from '../types/quotation';

export interface QuotationStats {
  total:          number;
  totalPipeline:  number;   // SUM(amount) where status != EXPIRED
  approved:       number;
  sent:           number;
  draft:          number;
  rejected:       number;
  expired:        number;
  conversionRate: number;   // APPROVED / (APPROVED + REJECTED) * 100
  avgDealSize:    number;   // totalPipeline / (total - expired)
  byStatus:       Record<QuotationStatus, number>;
}

/**
 * Derives KPI metrics from the Zustand quotation store.
 * Memoized — only re-computes when quotations array changes.
 */
export function useQuotationStats(): QuotationStats {
  const quotations = useQuotationStore((s) => s.quotations);

  return useMemo(() => {
    const byStatus: Record<QuotationStatus, number> = {
      DRAFT:    0,
      SENT:     0,
      APPROVED: 0,
      REJECTED: 0,
      EXPIRED:  0,
    };

    let totalPipeline = 0;

    for (const q of quotations) {
      byStatus[q.status as QuotationStatus] = (byStatus[q.status as QuotationStatus] ?? 0) + 1;
      if (q.status !== 'EXPIRED') totalPipeline += q.amount;
    }

    const total    = quotations.length;
    const { DRAFT: draft, SENT: sent, APPROVED: approved, REJECTED: rejected, EXPIRED: expired } = byStatus;
    const decisive = approved + rejected;
    const conversionRate = decisive > 0 ? (approved / decisive) * 100 : 0;
    const activeCount    = total - expired;
    const avgDealSize    = activeCount > 0 ? totalPipeline / activeCount : 0;

    return {
      total,
      totalPipeline,
      approved,
      sent,
      draft,
      rejected,
      expired,
      conversionRate,
      avgDealSize,
      byStatus,
    };
  }, [quotations]);
}
