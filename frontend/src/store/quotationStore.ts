// =============================================================================
// Zustand Store — QuotationStore with 1-Hour TTL Cache
// Interface matches business-logic.md Section 4 EXACTLY
// =============================================================================
import { create } from 'zustand';
import { getQuotations } from '../services/quotationService';
import { generateLink as apiGenerateLink } from '../services/api';
import api from '../services/api';
import type {
  Quotation,
  CreateQuotationDTO,
  UpdateQuotationDTO,
  GenerateLinkResponse,
} from '../types/quotation';

// ---------------------------------------------------------------------------
// TTL Constant
// ---------------------------------------------------------------------------
const TTL_MS = 3_600_000; // 1 hour

// ---------------------------------------------------------------------------
// Store Interface — matches business-logic.md Section 4
// ---------------------------------------------------------------------------
export interface QuotationStore {
  quotations:        Quotation[];
  selectedQuotation: Quotation | null;
  lastFetchedAt:     number | null; // Unix ms timestamp
  isLoading:         boolean;
  error:             string | null;

  // Actions
  fetchQuotations:  () => Promise<void>;
  createQuotation:  (data: CreateQuotationDTO) => Promise<void>;
  updateQuotation:  (id: string, data: Partial<UpdateQuotationDTO>) => Promise<void>;
  generateLink:     (quotationId: string, validityInDays: number) => Promise<GenerateLinkResponse>;
  invalidateCache:  () => void;
  setSelected:      (quotation: Quotation | null) => void;
}

// ---------------------------------------------------------------------------
// Store Implementation
// ---------------------------------------------------------------------------
export const useQuotationStore = create<QuotationStore>((set, get) => ({
  quotations:        [],
  selectedQuotation: null,
  lastFetchedAt:     null,
  isLoading:         false,
  error:             null,

  // -------------------------------------------------------------------------
  // fetchQuotations — respects TTL_MS cache
  // -------------------------------------------------------------------------
  fetchQuotations: async () => {
    const { lastFetchedAt, isLoading } = get();
    const shouldRefetch = !lastFetchedAt || (Date.now() - lastFetchedAt) > TTL_MS;

    if (!shouldRefetch || isLoading) return;

    set({ isLoading: true, error: null });
    try {
      const quotations = await getQuotations();
      set({
        quotations,
        lastFetchedAt: Date.now(),
        isLoading:     false,
        error:         null,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch quotations';
      set({ isLoading: false, error: message });
    }
  },

  // -------------------------------------------------------------------------
  // createQuotation — POST to Cloud Run, then invalidate cache
  // -------------------------------------------------------------------------
  createQuotation: async (data: CreateQuotationDTO) => {
    set({ isLoading: true, error: null });
    try {
      await api.post('/quotations', data);
      set({ lastFetchedAt: null, isLoading: false });
      await get().fetchQuotations();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create quotation';
      set({ isLoading: false, error: message });
      throw err;
    }
  },

  // -------------------------------------------------------------------------
  // updateQuotation — PUT to Cloud Run, then invalidate cache
  // -------------------------------------------------------------------------
  updateQuotation: async (id: string, data: Partial<UpdateQuotationDTO>) => {
    set({ isLoading: true, error: null });
    try {
      await api.put(`/quotations/${id}`, data);
      set({ lastFetchedAt: null, isLoading: false });
      await get().fetchQuotations();
      
      // Update selectedQuotation directly to trigger immediate preview update
      const updated = get().quotations.find((q) => q.docId === id) ?? null;
      if (updated) {
        set({ selectedQuotation: updated });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update quotation';
      set({ isLoading: false, error: message });
      throw err;
    }
  },

  // -------------------------------------------------------------------------
  // generateLink — delegates to api service, returns GenerateLinkResponse
  // -------------------------------------------------------------------------
  generateLink: async (quotationId: string, validityInDays: number) => {
    const response = await apiGenerateLink(quotationId, validityInDays);
    // Invalidate cache so status change DRAFT→SENT is reflected
    get().invalidateCache();
    return response;
  },

  // -------------------------------------------------------------------------
  // invalidateCache — sets lastFetchedAt = null so next call re-fetches
  // -------------------------------------------------------------------------
  invalidateCache: () => {
    set({ lastFetchedAt: null });
  },

  // -------------------------------------------------------------------------
  // setSelected — local selection for detail view
  // -------------------------------------------------------------------------
  setSelected: (quotation: Quotation | null) => {
    set({ selectedQuotation: quotation });
  },
}));
