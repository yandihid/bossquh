// =============================================================================
// quotationPagination.ts — Adaptive A4 Single-Page Fit & Multi-Page Pagination
// =============================================================================

export type SheetDensity = 'standard' | 'compact' | 'dense';

export const A4_WIDTH_PX = 794;
export const A4_HEIGHT_PX = 1123;
const SAFETY_BUFFER_PX = 24;

export interface PaginatableItem {
  description: string;
  itemDescription?: string;
  qty: number;
  unit?: string;
  unitPrice: number;
  discountType: 'PERCENTAGE' | 'FIXED' | 'NONE';
  discountValue: number;
  subtotal: number;
  subtotalAfterDiscount: number;
}

export interface PaginatableQuotation {
  docId?: string;
  quotationNumber?: string;
  amount?: number;
  subtotal?: number;
  globalDiscountType?: 'PERCENTAGE' | 'FIXED' | 'NONE';
  globalDiscountValue?: number;
  openingRemarks?: string;
  closingRemarks?: string;
  esignUrl?: string;
  _denormalized?: {
    customerName?: string;
    contactEmail?: string;
    company?: string;
    phone?: string;
    showEmailOnPdf?: boolean;
    showPhoneOnPdf?: boolean;
  };
  items?: PaginatableItem[];
}

export interface PaginatedQuotationItem {
  index: number;
  item: PaginatableItem;
}

export interface QuotationPageSlice {
  pageIndex: number;
  totalPages: number;
  items: PaginatedQuotationItem[];
  isFirstPage: boolean;
  isLastPage: boolean;
  showSummary: boolean;
  showClosingAndSignature: boolean;
}

export interface QuotationLayoutPlan {
  density: SheetDensity;
  pages: QuotationPageSlice[];
  pageCount: number;
}

interface DensityMetrics {
  verticalPaddingPx: number;
  headerAndDividerPx: number;
  introBandPx: number;
  continuationHeaderPx: number;
  remarksLinePx: number;
  remarksCharsPerLine: number;
  openingMarginBottomPx: number;
  closingMarginTopPx: number;
  closingMarginBottomPx: number;
  tableHeaderPx: number;
  tableMarginBottomPx: number;
  rowPaddingPx: number;
  itemTitleLinePx: number;
  itemTitleCharsPerLine: number;
  itemSpecLinePx: number;
  itemSpecCharsPerLine: number;
  itemSpecMarginTopPx: number;
  itemDiscountExtraPx: number;
  summaryBasePx: number;
  summaryGlobalDiscountExtraPx: number;
  summaryMarginBottomPx: number;
  signatureWithEsignPx: number;
  signatureWithoutEsignPx: number;
  footerReservedPx: number;
}

const DENSITY_METRICS: Record<SheetDensity, DensityMetrics> = {
  standard: {
    verticalPaddingPx: 58,
    headerAndDividerPx: 134,
    introBandPx: 84,
    continuationHeaderPx: 58,
    remarksLinePx: 17.5,
    remarksCharsPerLine: 92,
    openingMarginBottomPx: 14,
    closingMarginTopPx: 14,
    closingMarginBottomPx: 12,
    tableHeaderPx: 30,
    tableMarginBottomPx: 14,
    rowPaddingPx: 16,
    itemTitleLinePx: 16,
    itemTitleCharsPerLine: 40,
    itemSpecLinePx: 14,
    itemSpecCharsPerLine: 48,
    itemSpecMarginTopPx: 3,
    itemDiscountExtraPx: 14,
    summaryBasePx: 98,
    summaryGlobalDiscountExtraPx: 18,
    summaryMarginBottomPx: 14,
    signatureWithEsignPx: 128,
    signatureWithoutEsignPx: 112,
    footerReservedPx: 34,
  },
  compact: {
    verticalPaddingPx: 46,
    headerAndDividerPx: 116,
    introBandPx: 74,
    continuationHeaderPx: 54,
    remarksLinePx: 16,
    remarksCharsPerLine: 100,
    openingMarginBottomPx: 10,
    closingMarginTopPx: 12,
    closingMarginBottomPx: 10,
    tableHeaderPx: 26,
    tableMarginBottomPx: 10,
    rowPaddingPx: 12,
    itemTitleLinePx: 14.5,
    itemTitleCharsPerLine: 44,
    itemSpecLinePx: 12.5,
    itemSpecCharsPerLine: 52,
    itemSpecMarginTopPx: 2,
    itemDiscountExtraPx: 13,
    summaryBasePx: 88,
    summaryGlobalDiscountExtraPx: 16,
    summaryMarginBottomPx: 10,
    signatureWithEsignPx: 108,
    signatureWithoutEsignPx: 94,
    footerReservedPx: 28,
  },
  dense: {
    verticalPaddingPx: 38,
    headerAndDividerPx: 102,
    introBandPx: 66,
    continuationHeaderPx: 50,
    remarksLinePx: 14.5,
    remarksCharsPerLine: 108,
    openingMarginBottomPx: 8,
    closingMarginTopPx: 10,
    closingMarginBottomPx: 8,
    tableHeaderPx: 24,
    tableMarginBottomPx: 8,
    rowPaddingPx: 9,
    itemTitleLinePx: 13.5,
    itemTitleCharsPerLine: 48,
    itemSpecLinePx: 11.5,
    itemSpecCharsPerLine: 56,
    itemSpecMarginTopPx: 2,
    itemDiscountExtraPx: 12,
    summaryBasePx: 80,
    summaryGlobalDiscountExtraPx: 15,
    summaryMarginBottomPx: 8,
    signatureWithEsignPx: 94,
    signatureWithoutEsignPx: 82,
    footerReservedPx: 24,
  },
};

const DEFAULT_OPENING = 'Dengan hormat,\nBersama surat ini, kami mengajukan penawaran harga untuk...';
const DEFAULT_CLOSING = 'Demikian penawaran ini kami sampaikan. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.';

/** Count wrapped display lines including explicit line breaks. */
function estimateWrappedLines(text: string | undefined, charsPerLine: number): number {
  const trimmed = (text ?? '').trim();
  if (!trimmed) return 0;

  return trimmed.split(/\r?\n/).reduce((total, paragraph) => {
    const clean = paragraph.trim();
    if (!clean) return total + 1;
    return total + Math.max(1, Math.ceil(clean.length / charsPerLine));
  }, 0);
}

function estimateRemarksHeight(
  text: string | undefined,
  lineHeightPx: number,
  charsPerLine: number
): number {
  const lines = estimateWrappedLines(text, charsPerLine);
  return lines * lineHeightPx;
}

function estimateItemHeight(item: PaginatableItem, metrics: DensityMetrics): number {
  const titleLines = Math.max(1, estimateWrappedLines(item.description, metrics.itemTitleCharsPerLine));
  let height = metrics.rowPaddingPx + titleLines * metrics.itemTitleLinePx;

  if (item.itemDescription?.trim()) {
    const specLines = estimateWrappedLines(item.itemDescription, metrics.itemSpecCharsPerLine);
    height += metrics.itemSpecMarginTopPx + specLines * metrics.itemSpecLinePx;
  }

  const hasItemDiscount = item.discountType !== 'NONE' && (item.discountValue ?? 0) > 0;
  if (hasItemDiscount) {
    height += metrics.itemDiscountExtraPx;
  }

  return Math.ceil(height);
}

function hasGlobalDiscount(quotation: PaginatableQuotation): boolean {
  const dtype = quotation.globalDiscountType ?? 'NONE';
  const dval = quotation.globalDiscountValue ?? 0;
  return dtype !== 'NONE' && dval > 0;
}

function estimateSummaryAndClosingHeight(
  quotation: PaginatableQuotation,
  metrics: DensityMetrics
): number {
  const closingText = quotation.closingRemarks ?? DEFAULT_CLOSING;
  const closingHeight =
    estimateRemarksHeight(closingText, metrics.remarksLinePx, metrics.remarksCharsPerLine) +
    (closingText.trim() ? metrics.closingMarginTopPx + metrics.closingMarginBottomPx : 0);

  const summaryHeight =
    metrics.summaryBasePx +
    (hasGlobalDiscount(quotation) ? metrics.summaryGlobalDiscountExtraPx : 0) +
    metrics.summaryMarginBottomPx;

  const signatureHeight = metrics.signatureWithEsignPx;

  return Math.ceil(summaryHeight + closingHeight + signatureHeight);
}

function estimatePage1ChromeHeight(
  quotation: PaginatableQuotation,
  metrics: DensityMetrics
): number {
  const openingText = quotation.openingRemarks ?? DEFAULT_OPENING;
  const openingHeight =
    estimateRemarksHeight(openingText, metrics.remarksLinePx, metrics.remarksCharsPerLine) +
    (openingText.trim() ? metrics.openingMarginBottomPx : 0);

  return Math.ceil(metrics.headerAndDividerPx + metrics.introBandPx + openingHeight);
}

function estimateSinglePageHeight(
  quotation: PaginatableQuotation,
  density: SheetDensity
): number {
  const metrics = DENSITY_METRICS[density];
  const items = quotation.items ?? [];
  const itemsHeight =
    items.length === 0
      ? 60
      : items.reduce((sum, item) => sum + estimateItemHeight(item, metrics), 0);

  return (
    metrics.verticalPaddingPx +
    estimatePage1ChromeHeight(quotation, metrics) +
    metrics.tableHeaderPx +
    itemsHeight +
    metrics.tableMarginBottomPx +
    estimateSummaryAndClosingHeight(quotation, metrics) +
    metrics.footerReservedPx
  );
}

/** Return the next denser tier, or null if already at maximum density. */
export function getNextTighterDensity(density: SheetDensity): SheetDensity | null {
  if (density === 'standard') return 'compact';
  if (density === 'compact') return 'dense';
  return null;
}

/**
 * Compute an adaptive A4 layout plan that strongly prioritizes fitting all
 * content onto 1 proportional page, falling back to balanced multi-page
 * pagination only when even dense formatting exceeds a single A4 sheet.
 */
export function computeQuotationLayout(quotation: PaginatableQuotation): QuotationLayoutPlan {
  const items = quotation.items ?? [];
  const indexedItems: PaginatedQuotationItem[] = items.map((item, index) => ({ index, item }));

  const singlePageTiers: SheetDensity[] = ['standard', 'compact', 'dense'];
  for (const density of singlePageTiers) {
    if (estimateSinglePageHeight(quotation, density) <= A4_HEIGHT_PX - SAFETY_BUFFER_PX) {
      return {
        density,
        pageCount: 1,
        pages: [
          {
            pageIndex: 0,
            totalPages: 1,
            items: indexedItems,
            isFirstPage: true,
            isLastPage: true,
            showSummary: true,
            showClosingAndSignature: true,
          },
        ],
      };
    }
  }

  // Multi-page fallback uses compact density for crisp readability across pages.
  const density: SheetDensity = 'compact';
  const metrics = DENSITY_METRICS[density];
  const maxContentHeight = A4_HEIGHT_PX - SAFETY_BUFFER_PX - metrics.verticalPaddingPx - metrics.footerReservedPx;

  const page1TableBudget =
    maxContentHeight -
    estimatePage1ChromeHeight(quotation, metrics) -
    metrics.tableHeaderPx -
    metrics.tableMarginBottomPx;

  const contTableBudget =
    maxContentHeight -
    metrics.continuationHeaderPx -
    metrics.tableHeaderPx -
    metrics.tableMarginBottomPx;

  const tailHeight = estimateSummaryAndClosingHeight(quotation, metrics);

  const rawPages: Array<{ items: PaginatedQuotationItem[]; usedTableHeight: number; budget: number }> = [];
  let cursor = 0;

  while (cursor < indexedItems.length) {
    const isFirst = rawPages.length === 0;
    const budget = Math.max(120, isFirst ? page1TableBudget : contTableBudget);
    const pageItems: PaginatedQuotationItem[] = [];
    let used = 0;

    while (cursor < indexedItems.length) {
      const nextItem = indexedItems[cursor];
      const itemH = estimateItemHeight(nextItem.item, metrics);
      if (pageItems.length > 0 && used + itemH > budget) {
        break;
      }
      pageItems.push(nextItem);
      used += itemH;
      cursor++;
    }

    rawPages.push({ items: pageItems, usedTableHeight: used, budget });
  }

  const lastPage = rawPages[rawPages.length - 1];
  const fitsTailOnLastPage = lastPage.usedTableHeight + tailHeight <= lastPage.budget;

  const slices: QuotationPageSlice[] = rawPages.map((page, idx) => ({
    pageIndex: idx,
    totalPages: 0,
    items: page.items,
    isFirstPage: idx === 0,
    isLastPage: false,
    showSummary: false,
    showClosingAndSignature: false,
  }));

  if (fitsTailOnLastPage) {
    const finalSlice = slices[slices.length - 1];
    finalSlice.isLastPage = true;
    finalSlice.showSummary = true;
    finalSlice.showClosingAndSignature = true;
  } else {
    // Rebalance trailing items onto a clean final page with summary & signature
    // so the final page is cohesive rather than holding only remarks.
    const carriedItems: PaginatedQuotationItem[] = [];
    const prevPage = rawPages[rawPages.length - 1];
    const maxCarryBudget = Math.max(0, contTableBudget - tailHeight);
    let carriedHeight = 0;

    while (prevPage.items.length > 4 && carriedItems.length < 4) {
      const candidate = prevPage.items[prevPage.items.length - 1];
      const candH = estimateItemHeight(candidate.item, metrics);
      if (carriedHeight + candH > maxCarryBudget) break;
      prevPage.items.pop();
      carriedItems.unshift(candidate);
      carriedHeight += candH;
    }

    slices[slices.length - 1].items = prevPage.items;
    slices.push({
      pageIndex: slices.length,
      totalPages: 0,
      items: carriedItems,
      isFirstPage: false,
      isLastPage: true,
      showSummary: true,
      showClosingAndSignature: true,
    });
  }

  const totalPages = slices.length;
  for (let i = 0; i < totalPages; i++) {
    slices[i].pageIndex = i;
    slices[i].totalPages = totalPages;
  }

  return {
    density,
    pageCount: totalPages,
    pages: slices,
  };
}
