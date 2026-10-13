// =============================================================================
// useTokenVerification.ts — CustomerQuotationView
// Handles: GET /verify-link/:token + POST /customer-action/:token
// Auth: None (public endpoints — token is the auth mechanism)
// Business Logic Reference: business-logic.md Section 2 & Section 6
// Self-contained: reads VITE_API_BASE_URL directly from import.meta.env
// =============================================================================
import { useState, useEffect, useCallback, useRef } from 'react';
import type { VerifyLinkResponse } from '../../types/quotation';

// ── API Base (self-contained — no constants import) ─────────────────────────
const API_BASE = import.meta.env.VITE_API_BASE_URL as string;

// ── Verification Status State Machine ───────────────────────────────────────
export type VerificationStatus =
  | 'loading'
  | 'valid'
  | 'expired'
  | 'revoked'
  | 'already_actioned'
  | 'error';

export interface UseTokenVerificationResult {
  status:        VerificationStatus;
  quotationData: VerifyLinkResponse | null;
  error:         string | null;
  isSubmitting:  boolean;
  actionResult:  'APPROVED' | 'REJECTED' | null;
  submitAction:  (action: 'APPROVE' | 'REJECT', note?: string) => Promise<void>;
  retry:         () => void;
}

// ── HTTP → Internal Status Mapper ───────────────────────────────────────────
function mapHttpToStatus(httpCode: number): VerificationStatus {
  if (httpCode === 404) return 'expired';
  if (httpCode === 410) return 'revoked';
  if (httpCode === 409) return 'already_actioned';
  return 'error';
}

function defaultErrorMessage(s: VerificationStatus): string {
  switch (s) {
    case 'expired':          return 'Tautan ini tidak ditemukan atau telah kadaluarsa.';
    case 'revoked':          return 'Tautan ini telah dicabut oleh pengirim.';
    case 'already_actioned': return 'Penawaran ini telah direspons sebelumnya.';
    default:                 return 'Terjadi kesalahan jaringan. Silakan coba lagi.';
  }
}

// ── Hook ─────────────────────────────────────────────────────────────────────
export function useTokenVerification(token: string): UseTokenVerificationResult {
  const [status, setStatus]               = useState<VerificationStatus>('loading');
  const [quotationData, setQuotationData] = useState<VerifyLinkResponse | null>(null);
  const [error, setError]                 = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting]   = useState(false);
  const [actionResult, setActionResult]   = useState<'APPROVED' | 'REJECTED' | null>(null);
  const [retryCount, setRetryCount]       = useState(0);
  const abortRef                          = useRef<AbortController | null>(null);

  // ── Verification Effect ────────────────────────────────────────────────────
  useEffect(() => {
    if (!token) {
      setStatus('expired');
      setQuotationData(null);
      setError('Tautan tidak valid.');
      return;
    }

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus('loading');
    setQuotationData(null);
    setError(null);

    const verify = async () => {
      try {
        const res = await fetch(`${API_BASE}/verify-link/${token}`, {
          method:  'GET',
          headers: { Accept: 'application/json' },
          signal:  controller.signal,
        });

        if (controller.signal.aborted) return;

        if (res.ok) {
          const data: VerifyLinkResponse = await res.json();
          setStatus('valid');
          setQuotationData(data);
          setError(null);
        } else {
          const derivedStatus = mapHttpToStatus(res.status);
          let msg = defaultErrorMessage(derivedStatus);
          try {
            const body = await res.json();
            if (typeof body?.message === 'string' && body.message.length > 0) msg = body.message;
          } catch { /* ignore */ }
          setStatus(derivedStatus);
          setQuotationData(null);
          setError(msg);
        }
      } catch {
        if (controller.signal.aborted) return;
        setStatus('error');
        setQuotationData(null);
        setError('Gagal terhubung ke server. Periksa koneksi internet Anda.');
      }
    };

    verify();
    return () => { controller.abort(); };
  }, [token, retryCount]);

  const retry = useCallback(() => setRetryCount((c) => c + 1), []);

  // ── Customer Action: APPROVE | REJECT ────────────────────────────────────────
  const submitAction = useCallback(
    async (action: 'APPROVE' | 'REJECT', note?: string) => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      try {
        const payload: { action: string; note?: string } = { action };
        if (note && note.trim().length > 0) payload.note = note.trim();

        const res = await fetch(`${API_BASE}/customer-action/${token}`, {
          method:  'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body:    JSON.stringify(payload),
        });

        if (res.ok) {
          const data = await res.json();
          setActionResult(data.quotationStatus as 'APPROVED' | 'REJECTED');
        } else {
          const derivedStatus = mapHttpToStatus(res.status);
          setStatus(derivedStatus);
          setError('Tindakan ini tidak dapat diselesaikan. Tautan mungkin telah berubah status.');
        }
      } catch {
        setError('Pengiriman gagal — periksa koneksi internet Anda dan coba lagi.');
      } finally {
        setIsSubmitting(false);
      }
    },
    [token, isSubmitting]
  );

  return { status, quotationData, error, isSubmitting, actionResult, submitAction, retry };
}
