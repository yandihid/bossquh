// =============================================================================
// GenerateLinkModal — Generate customer-facing quotation links
// =============================================================================
import { useState, useEffect } from 'react';
import { Link2, X, Copy, Check, Clock } from 'lucide-react';
import { format, formatDistanceToNow, parseISO } from 'date-fns';
import toast from 'react-hot-toast';
import QRCode from 'qrcode';
import { useQuotationStore } from '../../store/quotationStore';
import type { GenerateLinkResponse } from '../../types/quotation';
import styles from './GenerateLinkModal.module.css';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface GenerateLinkModalProps {
  quotationId: string;
  onClose:     () => void;
}

const VALIDITY_OPTIONS = [
  { value: 7,  label: '7 days' },
  { value: 14, label: '14 days' },
  { value: 30, label: '30 days' },
  { value: 60, label: '60 days' },
  { value: 90, label: '90 days' },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function GenerateLinkModal({ quotationId, onClose }: GenerateLinkModalProps) {
  const generateLink = useQuotationStore((s) => s.generateLink);

  const [validityInDays, setValidityInDays] = useState(14);
  const [isLoading,      setIsLoading]      = useState(false);
  const [result,         setResult]         = useState<GenerateLinkResponse | null>(null);
  const [copied,         setCopied]         = useState(false);
  const [qrCodeUrl,      setQrCodeUrl]      = useState<string>('');

  // Auto-generate QR code when result URL changes
  useEffect(() => {
    if (result?.url) {
      let active = true;
      QRCode.toDataURL(result.url, {
        width: 256,
        margin: 2,
        color: {
          dark: '#1e293b',  // Slate 800
          light: '#ffffff'  // Clean white
        }
      })
        .then((url) => {
          if (active) setQrCodeUrl(url);
        })
        .catch((err) => {
          console.error('Failed to generate QR Code', err);
        });
      return () => {
        active = false;
      };
    } else {
      setQrCodeUrl('');
    }
  }, [result?.url]);

  // Close on Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  // -------------------------------------------------------------------------
  // Generate
  // -------------------------------------------------------------------------
  const handleGenerate = async () => {
    setIsLoading(true);
    try {
      const res = await generateLink(quotationId, validityInDays);
      setResult(res);
      toast.success('Link generated successfully!');
    } catch (err: unknown) {
      const isAxiosError = typeof err === 'object' && err !== null && 'response' in err;
      const respData = isAxiosError ? (err as { response?: { data?: { message?: string; error?: string } } }).response?.data : null;
      const errMsg = respData?.message || respData?.error || (err instanceof Error ? err.message : 'Failed to generate link. Please try again.');
      toast.error(errMsg);
    } finally {
      setIsLoading(false);
    }
  };

  // -------------------------------------------------------------------------
  // Copy URL
  // -------------------------------------------------------------------------
  const handleCopy = async () => {
    if (!result?.url) return;
    try {
      await navigator.clipboard.writeText(result.url);
      setCopied(true);
      toast.success('URL copied to clipboard!');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Failed to copy URL');
    }
  };

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------
  return (
    <div
      className={styles.backdrop}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className={styles.modal}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.iconWrap}>
              <Link2 size={20} />
            </div>
            <div>
              <p className={styles.title} id="modal-title">Generate Customer Link</p>
              <p className={styles.subtitle}>Create a secure, time-limited link for the customer</p>
            </div>
          </div>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className={styles.body}>
          {/* Validity select */}
          <div className={styles.field}>
            <label className={styles.label}>Link Validity Period</label>
            <select
              className={styles.select}
              value={validityInDays}
              onChange={(e) => setValidityInDays(Number(e.target.value))}
              disabled={isLoading || !!result}
            >
              {VALIDITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Generate button (hidden once result shown) */}
          {!result && (
            <button
              className={styles.generateBtn}
              onClick={handleGenerate}
              disabled={isLoading}
            >
              {isLoading ? <span className={styles.spinner} /> : <Link2 size={15} />}
              {isLoading ? 'Generating…' : 'Generate Secure Link'}
            </button>
          )}

          {/* Result Panel */}
          {result && (
            <div className={styles.result}>
              <p className={styles.resultTitle}>✓ Link Ready</p>

              {/* URL + Copy */}
              <div className={styles.urlRow}>
                <div className={styles.urlBox}>{result.url}</div>
                <button
                  className={`${styles.copyBtn} ${copied ? styles.copied : ''}`}
                  onClick={handleCopy}
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>

              {/* Expiry Info */}
              <div className={styles.expiryRow}>
                <Clock size={14} />
                <span>Expires</span>
                <span className={styles.expiryBadge}>
                  {formatDistanceToNow(parseISO(result.expiresAt), { addSuffix: true })}
                </span>
                <span style={{ color: 'var(--text-muted)' }}>
                  ({format(parseISO(result.expiresAt), 'dd MMM yyyy, HH:mm')})
                </span>
              </div>

              {/* QR Code Section */}
              <div className={styles.qrWrap}>
                <div className={styles.qrBox}>
                  {qrCodeUrl ? (
                    <img src={qrCodeUrl} alt="QR Code" className={styles.qrImage} />
                  ) : (
                    <span className={styles.qrSpinner} />
                  )}
                </div>
                <p className={styles.qrLabel}>{result.url}</p>
              </div>

              {/* Generate Another */}
              <button
                className={styles.generateBtn}
                onClick={() => { setResult(null); setCopied(false); setQrCodeUrl(''); }}
              >
                <Link2 size={15} /> Generate New Link
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <button className={styles.closeFooterBtn} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
