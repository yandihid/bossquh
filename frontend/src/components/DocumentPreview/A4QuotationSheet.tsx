// =============================================================================
// A4QuotationSheet.tsx — Executive B2B A4 Quotation Preview & Print Component
// =============================================================================
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { formatIDR, formatDate } from '../../utils/formatters';
import { useSettingsStore } from '../../store/settingsStore';
import {
  A4_HEIGHT_PX,
  computeQuotationLayout,
  getNextTighterDensity,
  type SheetDensity,
} from '../../utils/quotationPagination';
import type { CompanySettings } from '../../types/quotation';
import styles from './A4QuotationSheet.module.css';

interface A4QuotationSheetProps {
  quotation: {
    docId: string;
    quotationNumber?: string;
    amount: number;
    subtotal?: number;
    globalDiscountType?: 'PERCENTAGE' | 'FIXED' | 'NONE';
    globalDiscountValue?: number;
    validUntil: string;
    createdAt?: string;
    quotationDate?: string;
    openingRemarks?: string;
    closingRemarks?: string;
    signatoryName?: string;
    signatoryRole?: string;
    esignUrl?: string;
    _denormalized: {
      customerName: string;
      contactEmail: string;
      company: string;
      phone?: string;
      showEmailOnPdf?: boolean;
      showPhoneOnPdf?: boolean;
    };
    items?: Array<{
      description: string;
      itemDescription?: string;
      qty: number;
      unit?: string;
      unitPrice: number;
      discountType: 'PERCENTAGE' | 'FIXED' | 'NONE';
      discountValue: number;
      subtotal: number;
      subtotalAfterDiscount: number;
    }>;
  };
  settings?: CompanySettings;
}

const DEFAULT_OPENING = 'Dengan hormat,\nBersama surat ini, kami mengajukan penawaran harga untuk...';
const DEFAULT_CLOSING = 'Demikian penawaran ini kami sampaikan. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.';

const DENSITY_CLASS_MAP: Record<SheetDensity, string> = {
  standard: styles.densityStandard,
  compact: styles.densityCompact,
  dense: styles.densityDense,
};

function useCorsSafeImage(url: string): string {
  const [cached, setCached] = useState<{ url: string; dataUrl: string } | null>(null);

  useEffect(() => {
    if (!url || url.startsWith('data:')) return;
    let cancelled = false;
    const fetchUrl = url + (url.includes('?') ? '&' : '?') + 'nocache=' + Date.now();

    fetch(fetchUrl)
      .then((response) => response.blob())
      .then((blob) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (!cancelled && typeof reader.result === 'string') {
            setCached({ url, dataUrl: reader.result });
          }
        };
        reader.readAsDataURL(blob);
      })
      .catch((err) => {
        console.error('[A4QuotationSheet] Failed to convert image to base64:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [url]);

  if (!url) return '';
  if (url.startsWith('data:')) return url;
  if (cached?.url === url) return cached.dataUrl;
  return url;
}

export function A4QuotationSheet({ quotation, settings: propSettings }: A4QuotationSheetProps) {
  const storeSettings = useSettingsStore((state) => state.settings);
  const fetchSettings = useSettingsStore((state) => state.fetchSettings);

  useEffect(() => {
    if (!propSettings && !storeSettings) {
      fetchSettings();
    }
  }, [propSettings, storeSettings, fetchSettings]);

  const settings = propSettings ?? storeSettings;

  const {
    docId,
    quotationNumber,
    amount,
    subtotal = quotation.amount,
    globalDiscountType = 'NONE',
    globalDiscountValue = 0,
    validUntil,
    createdAt = new Date().toISOString(),
    quotationDate,
    openingRemarks = DEFAULT_OPENING,
    closingRemarks = DEFAULT_CLOSING,
    signatoryName = '',
    signatoryRole = 'Sales Team',
    esignUrl = '',
    _denormalized: customer,
    items = [],
  } = quotation;

  let calculatedDiscount = 0;
  if (globalDiscountType === 'PERCENTAGE') {
    calculatedDiscount = subtotal * (globalDiscountValue / 100);
  } else if (globalDiscountType === 'FIXED') {
    calculatedDiscount = globalDiscountValue;
  }

  const companyName = settings?.companyName || 'PT Bossquh Solusi Teknologi';
  const addressLine1 = settings?.addressLine1 || 'Sudirman Central Business District (SCBD)';
  const addressLine2 = settings?.addressLine2 || 'Jakarta Selatan, Indonesia';
  const contactInfo = settings?.contactInfo || 'support@bossquh.com | +62 (21) 5088-0123';
  const logoUrl = settings?.logoUrl || '';
  const rawEsignUrl = esignUrl || settings?.esignUrl || '';

  const activeLogoSrc = useCorsSafeImage(logoUrl);
  const activeEsignSrc = useCorsSafeImage(rawEsignUrl);

  const refNumber = quotationNumber || `Q-${docId.slice(-8).toUpperCase()}`;

  const contactParts: string[] = [];
  if (customer.showEmailOnPdf !== false && customer.contactEmail) {
    contactParts.push(customer.contactEmail);
  }
  if (customer.showPhoneOnPdf !== false && customer.phone) {
    contactParts.push(customer.phone);
  }
  const compactContactLine = contactParts.join(' \u2022 ');

  const layoutPlan = useMemo(() => computeQuotationLayout(quotation), [quotation]);
  const [densityOverride, setDensityOverride] = useState<{
    key: A4QuotationSheetProps['quotation'];
    density: SheetDensity;
  } | null>(null);
  const singlePageRef = useRef<HTMLDivElement>(null);

  const effectiveDensity: SheetDensity =
    layoutPlan.pageCount === 1 && densityOverride?.key === quotation
      ? densityOverride.density
      : layoutPlan.density;

  useLayoutEffect(() => {
    if (layoutPlan.pageCount !== 1 || !singlePageRef.current) return;
    if (singlePageRef.current.scrollHeight > A4_HEIGHT_PX) {
      const nextTier = getNextTighterDensity(effectiveDensity);
      if (nextTier) {
        setDensityOverride({ key: quotation, density: nextTier });
      }
    }
  }, [layoutPlan.pageCount, effectiveDensity, quotation]);

  const densityClass = DENSITY_CLASS_MAP[effectiveDensity];

  return (
    <div id="printable-quotation-sheet" className={styles.pagesContainer}>
      {layoutPlan.pages.map((page) => (
        <div
          key={page.pageIndex}
          ref={layoutPlan.pageCount === 1 ? singlePageRef : undefined}
          className={`${styles.a4Page} ${densityClass}`}
        >
          <div className={styles.headerStrip} />

          {page.isFirstPage ? (
            <>
              {/* Header Info */}
              <div className={styles.headerSection}>
                <div className={styles.companyInfo}>
                  {activeLogoSrc ? (
                    <img
                      src={activeLogoSrc}
                      alt="Company Logo"
                      className={styles.customLogo}
                      crossOrigin={activeLogoSrc.startsWith('data:') ? undefined : 'anonymous'}
                    />
                  ) : (
                    <div className={styles.logoWrap}>
                      <span className={styles.logoText}>B</span>
                      <span className={styles.logoBrand}>Bossquh</span>
                    </div>
                  )}
                  <p className={styles.companyName}>{companyName}</p>
                  <p className={styles.companyMeta}>{addressLine1}</p>
                  <p className={styles.companyMeta}>{addressLine2}</p>
                  <p className={styles.companyMeta}>{contactInfo}</p>
                </div>

                <div className={styles.documentMeta}>
                  <h1 className={styles.docTitle}>QUOTATION</h1>
                  <div className={styles.metaBox}>
                    <div className={styles.metaGrid}>
                      <span className={styles.metaLabel}>No. Referensi:</span>
                      <span className={styles.metaVal}>{refNumber}</span>

                      <span className={styles.metaLabel}>Tanggal:</span>
                      <span className={styles.metaVal}>{formatDate(quotationDate || createdAt)}</span>

                      <span className={styles.metaLabel}>Berlaku Sampai:</span>
                      <span className={styles.metaVal}>{formatDate(validUntil)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <hr className={styles.divider} />

              {/* Recipient + Total Summary Strip */}
              <div className={styles.introBand}>
                <div className={styles.recipientBlock}>
                  <p className={styles.recipientLabel}>Kepada Yth.</p>
                  <p className={styles.recipientName}>{customer.customerName}</p>
                  <p className={styles.recipientCompany}>{customer.company}</p>
                  {compactContactLine && (
                    <p className={styles.recipientContact}>{compactContactLine}</p>
                  )}
                </div>

                <div className={styles.quickSummaryBox}>
                  <span className={styles.quickSummaryLabel}>Total Penawaran</span>
                  <span className={styles.quickSummaryValue}>{formatIDR(amount)}</span>
                  <span className={styles.quickSummaryMeta}>
                    {items.length} Item &bull; {calculatedDiscount > 0 ? 'Termasuk Diskon' : 'Harga Net'}
                  </span>
                </div>
              </div>

              {/* Opening Remarks */}
              {openingRemarks.trim() && (
                <div className={styles.remarksBlock}>
                  <p>{openingRemarks}</p>
                </div>
              )}
            </>
          ) : (
            <div className={styles.contHeader}>
              {activeLogoSrc ? (
                <img
                  src={activeLogoSrc}
                  alt="Company Logo"
                  className={styles.contLogo}
                  crossOrigin={activeLogoSrc.startsWith('data:') ? undefined : 'anonymous'}
                />
              ) : (
                <div className={styles.logoWrap} style={{ marginBottom: 0 }}>
                  <span className={styles.logoText} style={{ width: '22px', height: '22px', lineHeight: '22px', fontSize: '12px' }}>B</span>
                  <span className={styles.logoBrand} style={{ fontSize: '15px' }}>Bossquh</span>
                </div>
              )}
              <span className={styles.contMeta}>
                QUOTATION (Lanjutan) &bull; <strong>{refNumber}</strong>
              </span>
            </div>
          )}

          {/* Items Table */}
          {page.items.length > 0 || page.isFirstPage ? (
            <div className={styles.tableSection}>
              <table className={styles.invoiceTable}>
                <thead>
                  <tr>
                    <th className={`${styles.textCenter} ${styles.colNo}`}>NO</th>
                    <th className={`${styles.textLeft} ${styles.colSpec}`}>ITEM &amp; SPESIFIKASI</th>
                    <th className={`${styles.textCenter} ${styles.colQty}`}>QTY</th>
                    <th className={`${styles.textRight} ${styles.colUnitPrice}`}>HARGA SATUAN</th>
                    <th className={`${styles.textRight} ${styles.colTotal}`}>TOTAL</th>
                  </tr>
                </thead>
                <tbody>
                  {page.items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className={styles.emptyTable}>
                        Belum ada item dalam penawaran ini.
                      </td>
                    </tr>
                  ) : (
                    page.items.map(({ index, item }) => {
                      const hasItemDiscount =
                        item.discountType !== 'NONE' && (item.discountValue ?? 0) > 0;
                      const discountLabel =
                        item.discountType === 'PERCENTAGE'
                          ? `Disc. ${item.discountValue}%`
                          : `Disc. ${formatIDR(item.discountValue)}`;

                      return (
                        <tr key={index}>
                          <td className={styles.textCenter}>{index + 1}</td>
                          <td className={styles.textLeft}>
                            <div className={styles.itemName}>{item.description}</div>
                            {item.itemDescription && (
                              <div className={styles.itemDescription}>{item.itemDescription}</div>
                            )}
                          </td>
                          <td className={styles.textCenter}>
                            {item.qty} {item.unit || ''}
                          </td>
                          <td className={styles.textRight}>{formatIDR(item.unitPrice)}</td>
                          <td className={styles.textRight}>
                            <div>{formatIDR(item.subtotalAfterDiscount ?? item.subtotal)}</div>
                            {hasItemDiscount && (
                              <>
                                <div className={styles.itemOriginalPrice}>
                                  {formatIDR(item.subtotal)}
                                </div>
                                <div className={styles.itemDiscountBadge}>{discountLabel}</div>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          ) : null}

          {/* Summary & Terms */}
          {page.showSummary && (
            <div className={styles.summarySection}>
              <div className={styles.termsBox}>
                <h4 className={styles.termsTitle}>Keterangan / S&amp;K</h4>
                <div className={styles.termsList}>
                  <div className={styles.termsItem}>
                    <span className={styles.termsNum}>1.</span>
                    <span className={styles.termsText}>Harga yang tercantum sudah merupakan harga net.</span>
                  </div>
                  <div className={styles.termsItem}>
                    <span className={styles.termsNum}>2.</span>
                    <span className={styles.termsText}>Pembayaran dilakukan selambat-lambatnya 14 hari kerja.</span>
                  </div>
                  <div className={styles.termsItem}>
                    <span className={styles.termsNum}>3.</span>
                    <span className={styles.termsText}>Penawaran ini berlaku sesuai dengan tanggal validitas di atas.</span>
                  </div>
                </div>
              </div>

              <div className={styles.pricingBox}>
                <div className={styles.priceRow}>
                  <span>Subtotal:</span>
                  <span>{formatIDR(subtotal)}</span>
                </div>

                {calculatedDiscount > 0 && (
                  <div className={styles.priceRow}>
                    <span>
                      Diskon ({globalDiscountType === 'PERCENTAGE' ? `${globalDiscountValue}%` : 'Fixed'}):
                    </span>
                    <span className={styles.discountVal}>-{formatIDR(calculatedDiscount)}</span>
                  </div>
                )}

                <div className={styles.priceRowTotal}>
                  <span>Total Bayar:</span>
                  <span>{formatIDR(amount)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Closing Remarks & Signature */}
          {page.showClosingAndSignature && (
            <>
              {closingRemarks.trim() && (
                <div className={styles.closingRemarksBlock}>
                  <p>{closingRemarks}</p>
                </div>
              )}

              <div className={styles.signatureSection}>
                <div className={styles.sigBox}>
                  <p className={styles.sigLabel}>Hormat kami,</p>
                  {activeEsignSrc ? (
                    <div className={styles.esignContainer}>
                      <img
                        src={activeEsignSrc}
                        alt="eSign"
                        className={styles.esignImage}
                        crossOrigin={activeEsignSrc.startsWith('data:') ? undefined : 'anonymous'}
                      />
                    </div>
                  ) : (
                    <div className={styles.sigBlankSpace} />
                  )}
                  <div className={styles.sigLine} />
                  <p className={styles.sigName}>{signatoryName || companyName}</p>
                  <p className={styles.sigRole}>{signatoryRole || 'Sales Team'}</p>
                </div>
              </div>
            </>
          )}

          {/* Bottom Corporate Footer */}
          <div className={styles.pageFooter}>
            <span>{companyName} &bull; Dokumen Penawaran Resmi</span>
            <span>
              {refNumber} &bull; Halaman {page.pageIndex + 1} dari {page.totalPages}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
