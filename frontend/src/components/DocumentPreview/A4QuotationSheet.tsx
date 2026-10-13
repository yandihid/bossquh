// =============================================================================
// A4QuotationSheet.tsx — Premium B2B A4 Document Preview Component
// =============================================================================
import { useEffect, useState } from 'react';
import { formatIDR, formatDate } from '../../utils/formatters';
import { useSettingsStore } from '../../store/settingsStore';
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

export function A4QuotationSheet({ quotation, settings: propSettings }: A4QuotationSheetProps) {
  const storeSettings = useSettingsStore((state) => state.settings);
  const fetchSettings = useSettingsStore((state) => state.fetchSettings);

  useEffect(() => {
    // Only fetch settings if not passed via props and store settings are empty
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
    openingRemarks = "Dengan hormat,\nBersama surat ini, kami mengajukan penawaran harga untuk...",
    closingRemarks = "Demikian penawaran ini kami sampaikan. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.",
    signatoryName = "",
    signatoryRole = "Sales Team",
    esignUrl = "",
    _denormalized: customer,
    items = [],
  } = quotation;

  // Calculate discount amount for global display
  let calculatedDiscount = 0;
  if (globalDiscountType === 'PERCENTAGE') {
    calculatedDiscount = subtotal * (globalDiscountValue / 100);
  } else if (globalDiscountType === 'FIXED') {
    calculatedDiscount = globalDiscountValue;
  }

  // Fallback defaults if settings document doesn't exist yet
  const companyName  = settings?.companyName || 'PT Bossquh Solusi Teknologi';
  const addressLine1 = settings?.addressLine1 || 'Sudirman Central Business District (SCBD)';
  const addressLine2 = settings?.addressLine2 || 'Jakarta Selatan, Indonesia';
  const contactInfo  = settings?.contactInfo || 'support@bossquh.com | +62 (21) 5088-0123';
  const logoUrl      = settings?.logoUrl || '';

  const [base64Logo, setBase64Logo] = useState<string | null>(null);

  useEffect(() => {
    if (!logoUrl) return;
    
    // Add cache buster to force a fresh CORS request
    const fetchUrl = logoUrl + (logoUrl.includes('?') ? '&' : '?') + 'nocache=' + Date.now();
    
    fetch(fetchUrl)
      .then((response) => response.blob())
      .then((blob) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          setBase64Logo(reader.result as string);
        };
        reader.readAsDataURL(blob);
      })
      .catch((err) => {
        console.error('Failed to convert logo to base64', err);
        setBase64Logo(null);
      });
  }, [logoUrl]);

  const [base64Esign, setBase64Esign] = useState<string | null>(null);

  useEffect(() => {
    const activeEsignUrl = esignUrl || settings?.esignUrl || '';
    if (!activeEsignUrl) {
      setBase64Esign(null);
      return;
    }
    
    // Add cache buster to force a fresh CORS request
    const fetchUrl = activeEsignUrl + (activeEsignUrl.includes('?') ? '&' : '?') + 'nocache=' + Date.now();
    
    fetch(fetchUrl)
      .then((response) => response.blob())
      .then((blob) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          setBase64Esign(reader.result as string);
        };
        reader.readAsDataURL(blob);
      })
      .catch((err) => {
        console.error('Failed to convert esign to base64', err);
        setBase64Esign(null);
      });
  }, [esignUrl, settings?.esignUrl]);
  const isMultiPage = items.length > 3;

  if (isMultiPage) {
    return (
      <div id="printable-quotation-sheet" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Page 1: Content, Table, Summary */}
        <div className={styles.a4Page}>
          {/* Header Info */}
          <div className={styles.headerSection}>
            <div className={styles.companyInfo}>
              {base64Logo || logoUrl ? (
                <img src={base64Logo || logoUrl} alt="Company Logo" className={styles.customLogo} />
              ) : (
                <div className={styles.logoWrap}>
                  <span className={styles.logoText}>B</span>
                  <span className={styles.logoBrand}>Bossquh</span>
                </div>
              )}
              <p className={styles.companyMeta}>{companyName}</p>
              <p className={styles.companyMeta}>{addressLine1}</p>
              <p className={styles.companyMeta}>{addressLine2}</p>
              <p className={styles.companyMeta}>{contactInfo}</p>
            </div>

            <div className={styles.documentMeta}>
              <h1 className={styles.docTitle}>QUOTATION</h1>
              <div className={styles.metaGrid}>
                <span className={styles.metaLabel}>No. Referensi:</span>
                <span className={styles.metaVal}>{quotationNumber || `Q-${docId.slice(-8).toUpperCase()}`}</span>
                
                <span className={styles.metaLabel}>Tanggal Quotation:</span>
                <span className={styles.metaVal}>{formatDate(quotationDate || createdAt)}</span>

                <span className={styles.metaLabel}>Berlaku Sampai:</span>
                <span className={styles.metaVal}>{formatDate(validUntil)}</span>
              </div>
            </div>
          </div>

          <hr className={styles.divider} />

          {/* Recipient Block */}
          <div className={styles.recipientBlock}>
            <p>Kepada Yth.</p>
            <p className={styles.recipientName}>{customer.customerName}</p>
            <p className={styles.recipientCompany}>{customer.company}</p>
            {customer.showEmailOnPdf !== false && customer.contactEmail && (
              <p className={styles.recipientContact}>{customer.contactEmail}</p>
            )}
            {customer.showPhoneOnPdf !== false && customer.phone && (
              <p className={styles.recipientContact}>{customer.phone}</p>
            )}
          </div>

          {/* Opening Remarks */}
          <div className={styles.remarksBlock}>
            <p>{openingRemarks}</p>
          </div>

          {/* Items Table */}
          <div className={styles.tableSection}>
            <table className={styles.invoiceTable}>
              <thead>
                <tr>
                  <th className={styles.textCenter} style={{ width: '40px' }}>NO</th>
                  <th className={styles.textLeft}>ITEM & SPESIFIKASI</th>
                  <th className={styles.textCenter}>QTY</th>
                  <th className={styles.textRight}>HARGA SATUAN</th>
                  <th className={styles.textRight}>TOTAL</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={index}>
                    <td className={styles.textCenter} style={{ verticalAlign: 'top' }}>{index + 1}</td>
                    <td className={styles.textLeft}>
                      <div className={styles.itemName}>{item.description}</div>
                      {item.itemDescription && (
                        <div className={styles.itemDescription}>{item.itemDescription}</div>
                      )}
                    </td>
                    <td className={styles.textCenter} style={{ verticalAlign: 'top' }}>{item.qty} {item.unit || ''}</td>
                    <td className={styles.textRight} style={{ verticalAlign: 'top' }}>{formatIDR(item.unitPrice)}</td>
                    <td className={styles.textRight} style={{ verticalAlign: 'top' }}>
                      {formatIDR(item.subtotalAfterDiscount ?? item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Summary Section */}
          <div className={styles.summarySection} style={{ marginBottom: 0 }}>
            <div className={styles.termsBox}>
              <h4 className={styles.termsTitle}>Keterangan / S&K</h4>
              <ol className={styles.termsList}>
                <li>Harga yang tercantum sudah merupakan harga net.</li>
                <li>Pembayaran dilakukan selambat-lambatnya 14 hari kerja.</li>
                <li>Penawaran ini berlaku sesuai dengan tanggal validitas di atas.</li>
              </ol>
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
        </div>

        {/* Page 2: Closing Remarks & Signatures */}
        <div className={styles.a4Page}>
          {/* Secondary Header */}
          <div className={styles.headerSection} style={{ marginBottom: '15px', marginTop: '15px' }}>
            {base64Logo || logoUrl ? (
              <img src={base64Logo || logoUrl} alt="Company Logo" className={styles.customLogo} style={{ maxHeight: '35px' }} />
            ) : (
              <div className={styles.logoWrap}>
                <span className={styles.logoText} style={{ width: '24px', height: '24px', fontSize: '14px' }}>B</span>
                <span className={styles.logoBrand} style={{ fontSize: '18px' }}>Bossquh</span>
              </div>
            )}
            <div className={styles.documentMeta} style={{ textAlign: 'right' }}>
              <span style={{ fontSize: '11px', color: '#64748b' }}>
                Penawaran: <strong>{quotationNumber || `Q-${docId.slice(-8).toUpperCase()}`}</strong>
              </span>
            </div>
          </div>
          <hr className={styles.divider} style={{ marginBottom: '25px' }} />

          {/* Closing Remarks in flex area to push signature down */}
          <div className={styles.remarksBlock} style={{ flexGrow: 1 }}>
            <p>{closingRemarks}</p>
          </div>

          {/* Signature Section */}
          <div className={styles.signatureSection} style={{ marginTop: 'auto', marginBottom: '40px' }}>
            <div className={styles.sigBox}>
              <p className={styles.sigLabel} style={base64Esign ? { marginBottom: '10px' } : undefined}>Hormat kami,</p>
              {base64Esign && (
                <div className={styles.esignContainer}>
                  <img src={base64Esign} alt="eSign" className={styles.esignImage} />
                </div>
              )}
              <div className={styles.sigLine} />
              <p className={styles.sigName}>{signatoryName || companyName}</p>
              <p className={styles.sigRole}>{signatoryRole || 'Sales Team'}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Single-page layout
  return (
    <div className={styles.a4Page} id="printable-quotation-sheet">
      {/* Header Info */}
      <div className={styles.headerSection}>
        <div className={styles.companyInfo}>
          {base64Logo || logoUrl ? (
            <img src={base64Logo || logoUrl} alt="Company Logo" className={styles.customLogo} />
          ) : (
            <div className={styles.logoWrap}>
              <span className={styles.logoText}>B</span>
              <span className={styles.logoBrand}>Bossquh</span>
            </div>
          )}
          <p className={styles.companyMeta}>{companyName}</p>
          <p className={styles.companyMeta}>{addressLine1}</p>
          <p className={styles.companyMeta}>{addressLine2}</p>
          <p className={styles.companyMeta}>{contactInfo}</p>
        </div>

        <div className={styles.documentMeta}>
          <h1 className={styles.docTitle}>QUOTATION</h1>
          <div className={styles.metaGrid}>
            <span className={styles.metaLabel}>No. Referensi:</span>
            <span className={styles.metaVal}>{quotationNumber || `Q-${docId.slice(-8).toUpperCase()}`}</span>
            
            <span className={styles.metaLabel}>Tanggal Quotation:</span>
            <span className={styles.metaVal}>{formatDate(quotationDate || createdAt)}</span>

            <span className={styles.metaLabel}>Berlaku Sampai:</span>
            <span className={styles.metaVal}>{formatDate(validUntil)}</span>
          </div>
        </div>
      </div>

      <hr className={styles.divider} />

      {/* Recipient Block */}
      <div className={styles.recipientBlock}>
        <p>Kepada Yth.</p>
        <p className={styles.recipientName}>{customer.customerName}</p>
        <p className={styles.recipientCompany}>{customer.company}</p>
        {customer.showEmailOnPdf !== false && customer.contactEmail && (
          <p className={styles.recipientContact}>{customer.contactEmail}</p>
        )}
        {customer.showPhoneOnPdf !== false && customer.phone && (
          <p className={styles.recipientContact}>{customer.phone}</p>
        )}
      </div>

      {/* Opening Remarks */}
      <div className={styles.remarksBlock}>
        <p>{openingRemarks}</p>
      </div>

      {/* Items Table */}
      <div className={styles.tableSection}>
        <table className={styles.invoiceTable}>
          <thead>
            <tr>
              <th className={styles.textCenter} style={{ width: '40px' }}>NO</th>
              <th className={styles.textLeft}>ITEM & SPESIFIKASI</th>
              <th className={styles.textCenter}>QTY</th>
              <th className={styles.textRight}>HARGA SATUAN</th>
              <th className={styles.textRight}>TOTAL</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className={styles.emptyTable}>Belum ada item dalam penawaran ini.</td>
              </tr>
            ) : (
              items.map((item, index) => {
                return (
                  <tr key={index}>
                    <td className={styles.textCenter} style={{ verticalAlign: 'top' }}>{index + 1}</td>
                    <td className={styles.textLeft}>
                      <div className={styles.itemName}>{item.description}</div>
                      {item.itemDescription && (
                        <div className={styles.itemDescription}>
                          {item.itemDescription}
                        </div>
                      )}
                    </td>
                    <td className={styles.textCenter} style={{ verticalAlign: 'top' }}>{item.qty} {item.unit || ''}</td>
                    <td className={styles.textRight} style={{ verticalAlign: 'top' }}>{formatIDR(item.unitPrice)}</td>
                    <td className={styles.textRight} style={{ verticalAlign: 'top' }}>
                      {formatIDR(item.subtotalAfterDiscount ?? item.subtotal)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Summary Section */}
      <div className={styles.summarySection}>
        <div className={styles.termsBox}>
          <h4 className={styles.termsTitle}>Keterangan / S&K</h4>
          <ol className={styles.termsList}>
            <li>Harga yang tercantum sudah merupakan harga net.</li>
            <li>Pembayaran dilakukan selambat-lambatnya 14 hari kerja.</li>
            <li>Penawaran ini berlaku sesuai dengan tanggal validitas di atas.</li>
          </ol>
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

      {/* Closing Remarks */}
      <div className={styles.remarksBlock}>
        <p>{closingRemarks}</p>
      </div>

      {/* Signature Section */}
      <div className={styles.signatureSection}>
        <div className={styles.sigBox}>
          <p className={styles.sigLabel} style={base64Esign ? { marginBottom: '10px' } : undefined}>Hormat kami,</p>
          {base64Esign && (
            <div className={styles.esignContainer}>
              <img src={base64Esign} alt="eSign" className={styles.esignImage} />
            </div>
          )}
          <div className={styles.sigLine} />
          <p className={styles.sigName}>{signatoryName || companyName}</p>
          <p className={styles.sigRole}>{signatoryRole || 'Sales Team'}</p>
        </div>
      </div>
    </div>
  );
}
