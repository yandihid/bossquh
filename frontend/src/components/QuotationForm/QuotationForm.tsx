// =============================================================================
// QuotationForm — Create / Edit quotation with validation + dynamic items + discounts
// =============================================================================
import { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FileText, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { useQuotationStore } from '../../store/quotationStore';
import { useCustomerStore } from '../../store/customerStore';
import { useSettingsStore } from '../../store/settingsStore';
import { calculateQuotation } from '../../utils/calculators';
import {
  DEFAULT_TERMS_AND_CONDITIONS,
  resolveTermsAndConditions,
} from '../../utils/quotationPagination';
import type { Customer } from '../../types/quotation';
import styles from './QuotationForm.module.css';

interface FormErrors {
  customer?: string;
  validUntil?: string;
  items?: string;
}

const compressImageToWebP = (file: File, quality = 0.8): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const maxDim = 400;
        
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        
        canvas.width = width;
        canvas.height = height;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Failed to get Canvas rendering context'));
          return;
        }
        
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/webp', quality);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Failed to load image element'));
      img.src = event.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read file as Data URL'));
    reader.readAsDataURL(file);
  });
};

interface ItemRow {
  description: string;
  itemDescription: string;
  qty: string;
  unit: string;
  unitPrice: string;
  discountType: 'PERCENTAGE' | 'FIXED' | 'NONE';
  discountValue: string;
}

const EMPTY_ITEM: ItemRow = {
  description: '',
  itemDescription: '',
  qty: '1',
  unit: 'pcs',
  unitPrice: '',
  discountType: 'NONE',
  discountValue: '0',
};

// ---------------------------------------------------------------------------
// IDR Formatter
// ---------------------------------------------------------------------------
function formatIDR(val: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val);
}

export function QuotationForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id;

  const createQuotation = useQuotationStore((s) => s.createQuotation);
  const updateQuotation = useQuotationStore((s) => s.updateQuotation);
  const quotations = useQuotationStore((s) => s.quotations);
  const fetchQuotations = useQuotationStore((s) => s.fetchQuotations);
  const isLoading = useQuotationStore((s) => s.isLoading);

  const { customers, fetchCustomers } = useCustomerStore();
  const settings = useSettingsStore((s) => s.settings);
  const fetchSettings = useSettingsStore((s) => s.fetchSettings);

  // Selected customer profile
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [validUntil, setValidUntil] = useState('');
  const [quotationDate, setQuotationDate] = useState('');
  const [notes, setNotes] = useState('');
  const [openingRemarks, setOpeningRemarks] = useState('Dengan hormat,\nBersama surat ini, kami mengajukan penawaran harga untuk...');
  const [closingRemarks, setClosingRemarks] = useState('Demikian penawaran ini kami sampaikan. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.');
  const [termsAndConditions, setTermsAndConditions] = useState<string[]>([
    ...DEFAULT_TERMS_AND_CONDITIONS,
  ]);
  const [termsTouched, setTermsTouched] = useState(false);
  const [signatoryName, setSignatoryName] = useState('');
  const [signatoryRole, setSignatoryRole] = useState('Sales Team');
  const [esignBase64, setEsignBase64] = useState('');
  const [esignUrl, setEsignUrl] = useState('');
  const [esignPreviewUrl, setEsignPreviewUrl] = useState('');
  const [esignCompressing, setEsignCompressing] = useState(false);
  const [items, setItems] = useState<ItemRow[]>([{ ...EMPTY_ITEM }]);
  const [globalDiscountType, setGlobalDiscountType] = useState<'PERCENTAGE' | 'FIXED' | 'NONE'>('NONE');
  const [globalDiscountValue, setGlobalDiscountValue] = useState('0');
  const [errors, setErrors] = useState<FormErrors>({});

  const esignFileInputRef = useRef<HTMLInputElement>(null);

  // ── Fetch dependencies ──
  useEffect(() => {
    fetchCustomers();
    fetchSettings();
    if (isEdit && quotations.length === 0) {
      fetchQuotations();
    }
  }, [fetchCustomers, fetchSettings, isEdit, quotations.length, fetchQuotations]);

  // ── Pre-fill form if editing ──
  const quotation = isEdit ? quotations.find((q) => q.docId === id) : null;
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    const hasCustomTerms = isEdit && Boolean(quotation?.termsAndConditions?.length);
    if (!hasCustomTerms && !termsTouched && settings?.termsAndConditions?.length) {
      setTermsAndConditions(resolveTermsAndConditions(undefined, settings.termsAndConditions));
    }
  }, [isEdit, quotation?.termsAndConditions, termsTouched, settings]);

  useEffect(() => {
    if (isEdit && quotation && customers.length > 0 && !initialized) {
      const cust = customers.find((c) => c.docId === quotation.customerId);
      setSelectedCustomer(cust || null);

      // format ISO date to YYYY-MM-DD
      const dateObj = new Date(quotation.validUntil);
      const yyyy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dd = String(dateObj.getDate()).padStart(2, '0');
      setValidUntil(`${yyyy}-${mm}-${dd}`);

      if (quotation.quotationDate || quotation.createdAt) {
        const qDate = new Date(quotation.quotationDate || quotation.createdAt);
        const qYyyy = qDate.getFullYear();
        const qMm = String(qDate.getMonth() + 1).padStart(2, '0');
        const qDd = String(qDate.getDate()).padStart(2, '0');
        setQuotationDate(`${qYyyy}-${qMm}-${qDd}`);
      }

      setNotes(quotation.notes || '');
      setOpeningRemarks(quotation.openingRemarks || 'Dengan hormat,\nBersama surat ini, kami mengajukan penawaran harga untuk...');
      setClosingRemarks(quotation.closingRemarks || 'Demikian penawaran ini kami sampaikan. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.');
      setTermsAndConditions(
        resolveTermsAndConditions(quotation.termsAndConditions, settings?.termsAndConditions)
      );
      setSignatoryName(quotation.signatoryName || '');
      setSignatoryRole(quotation.signatoryRole || 'Sales Team');
      setEsignUrl(quotation.esignUrl || '');
      setEsignPreviewUrl(quotation.esignUrl || '');
      setGlobalDiscountType(quotation.globalDiscountType || 'NONE');
      setGlobalDiscountValue(String(quotation.globalDiscountValue || 0));

      if (quotation.items && quotation.items.length > 0) {
        setItems(
          quotation.items.map((item) => ({
            description: item.description,
            itemDescription: item.itemDescription || '',
            qty: String(item.qty),
            unit: item.unit || 'pcs',
            unitPrice: String(item.unitPrice),
            discountType: item.discountType || 'NONE',
            discountValue: String(item.discountValue || 0),
          }))
        );
      }
      setInitialized(true);
    }
  }, [isEdit, quotation, customers, settings, initialized]);

  // -------------------------------------------------------------------------
  // Calculations
  // -------------------------------------------------------------------------
  const calcInputItems = items.map((i) => ({
    qty: parseFloat(i.qty) || 0,
    unitPrice: parseFloat(i.unitPrice) || 0,
    discountType: i.discountType,
    discountValue: parseFloat(i.discountValue) || 0,
  }));

  const calcResult = calculateQuotation(
    calcInputItems,
    globalDiscountType,
    parseFloat(globalDiscountValue) || 0
  );

  // -------------------------------------------------------------------------
  // Validation
  // -------------------------------------------------------------------------
  const validate = useCallback((): boolean => {
    const errs: FormErrors = {};
    if (!selectedCustomer) errs.customer = 'Please select a customer';
    if (!validUntil) {
      errs.validUntil = 'Valid Until date is required';
    } else if (!isEdit) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const valDate = new Date(validUntil);
      valDate.setHours(0, 0, 0, 0);
      if (valDate < today) {
        errs.validUntil = 'Date must be today or in the future';
      }
    }

    const validItems = items.filter((i) => i.description.trim());
    if (validItems.length === 0) errs.items = 'Please add at least one item with description';

    if (validUntil && quotationDate && new Date(validUntil) < new Date(quotationDate)) {
      errs.validUntil = 'Valid Until must be after quotation date';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  }, [selectedCustomer, validUntil, quotationDate, items, isEdit]);

  // -------------------------------------------------------------------------
  // Row Handlers
  // -------------------------------------------------------------------------
  const addItem = () => setItems((prev) => [...prev, { ...EMPTY_ITEM }]);

  const removeItem = (idx: number) => {
    setItems((prev) => {
      const filtered = prev.filter((_, i) => i !== idx);
      return filtered.length === 0 ? [{ ...EMPTY_ITEM }] : filtered;
    });
  };

  const updateItem = (idx: number, field: keyof ItemRow, value: string) => {
    setItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleTermChange = (idx: number, value: string) => {
    setTermsTouched(true);
    setTermsAndConditions((prev) => prev.map((item, i) => (i === idx ? value : item)));
  };

  const handleAddTerm = () => {
    if (termsAndConditions.length >= 20) {
      toast.error('Maksimal 20 poin Keterangan / S&K.');
      return;
    }
    setTermsTouched(true);
    setTermsAndConditions((prev) => [...prev, '']);
  };

  const handleRemoveTerm = (idx: number) => {
    if (termsAndConditions.length <= 1) return;
    setTermsTouched(true);
    setTermsAndConditions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUseSettingsDefaultTerms = () => {
    setTermsTouched(true);
    setTermsAndConditions(resolveTermsAndConditions(undefined, settings?.termsAndConditions));
  };


  // -------------------------------------------------------------------------
  // Submit
  // -------------------------------------------------------------------------
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || !selectedCustomer) {
      toast.error('Mohon periksa data formulir. Terdapat isian yang belum valid.');
      return;
    }

    const cleanedTerms = termsAndConditions.map((t) => t.trim()).filter(Boolean);
    if (cleanedTerms.length === 0) {
      toast.error('Minimal 1 poin Keterangan / S&K harus diisi.');
      return;
    }

    const mappedItems = items
      .filter((i) => i.description.trim())
      .map((i, idx) => {
        const itemCalc = calcResult.items[idx] || { subtotal: 0, discount: 0, subtotalAfterDiscount: 0 };
        return {
          description: i.description,
          itemDescription: i.itemDescription.trim() || undefined,
          qty: parseFloat(i.qty) || 1,
          unit: i.unit.trim() || undefined,
          unitPrice: parseFloat(i.unitPrice) || 0,
          discountType: i.discountType,
          discountValue: parseFloat(i.discountValue) || 0,
          subtotal: itemCalc.subtotal,
          subtotalAfterDiscount: itemCalc.subtotalAfterDiscount,
        };
      });

    const dto = {
      customerId: selectedCustomer.docId,
      subtotal: calcResult.subtotal,
      globalDiscountType,
      globalDiscountValue: parseFloat(globalDiscountValue) || 0,
      amount: calcResult.grandTotal,
      validUntil: new Date(validUntil).toISOString(),
      ...(quotationDate ? { quotationDate: new Date(quotationDate).toISOString() } : {}),
      items: mappedItems,
      notes: notes.trim() || undefined,
      openingRemarks: openingRemarks.trim() || undefined,
      closingRemarks: closingRemarks.trim() || undefined,
      termsAndConditions: cleanedTerms,
      signatoryName: signatoryName.trim() || undefined,
      signatoryRole: signatoryRole.trim() || undefined,
      esignUrl: esignUrl || undefined,
      esignBase64: esignBase64 || undefined,
    };

    try {
      if (isEdit && id) {
        await updateQuotation(id, dto);
        toast.success('Quotation updated successfully!');
        navigate(`/internal/${id}`);
      } else {
        await createQuotation(dto);
        toast.success('Quotation created successfully!');
        navigate('/internal');
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string; error?: string } } };
      const serverMsg = axiosErr?.response?.data?.message || axiosErr?.response?.data?.error;
      toast.error(serverMsg ? `Gagal menyimpan: ${serverMsg}` : (isEdit ? 'Failed to update quotation. Please try again.' : 'Failed to create quotation. Please try again.'));
      console.error('[QuotationForm] Save error:', err);
    }
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.card}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerIcon}>
            <FileText size={20} />
          </div>
          <div className={styles.headerText}>
            <h2>{isEdit ? 'Edit Quotation' : 'New Quotation'}</h2>
            <p>{isEdit ? 'Update the details of this customer quotation' : 'Fill in the details to create a new customer quotation'}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className={styles.body}>
            {/* Customer Select Dropdown */}
            <div className={styles.row}>
              <div className={styles.field}>
                <label className={styles.label}>
                  Customer <span className={styles.required}>*</span>
                </label>
                <select
                  className={`${styles.select} ${errors.customer ? styles.error : ''}`}
                  value={selectedCustomer?.docId || ''}
                  onChange={(e) => {
                    const cust = customers.find((c) => c.docId === e.target.value);
                    setSelectedCustomer(cust || null);
                    if (errors.customer) {
                      setErrors((prev) => ({ ...prev, customer: undefined }));
                    }
                  }}
                >
                  <option value="">Pilih Customer...</option>
                  {customers.map((c) => (
                    <option key={c.docId} value={c.docId}>
                      {c.name} — {c.company} ({c.contactEmail})
                    </option>
                  ))}
                </select>
                {selectedCustomer && (
                  <div style={{ fontSize: '0.8rem', color: 'var(--accent-green)', marginTop: 4 }}>
                    ✓ Selected: {selectedCustomer.company} ({selectedCustomer.contactEmail})
                  </div>
                )}
                {errors.customer && <span className={styles.errorMsg}>{errors.customer}</span>}
              </div>


              <div className={styles.field}>
                <label className={styles.label}>
                  Tanggal Quotation <span className={styles.required}>*</span>
                </label>
                <input
                  type="date"
                  className={styles.input}
                  value={quotationDate}
                  onChange={(e) => {
                    setQuotationDate(e.target.value);
                  }}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>
                  Valid Until <span className={styles.required}>*</span>
                </label>
                <input
                  type="date"
                  className={`${styles.input} ${errors.validUntil ? styles.error : ''}`}
                  value={validUntil}
                  onChange={(e) => {
                    setValidUntil(e.target.value);
                    setErrors((p) => ({ ...p, validUntil: undefined }));
                  }}
                />
                {errors.validUntil && <span className={styles.errorMsg}>{errors.validUntil}</span>}
              </div>
            </div>

            {/* Line Items Section */}
            <div className={styles.itemsSection}>
              <p className={styles.sectionTitle}>Line Items *</p>
              {errors.items && <span className={styles.errorMsg}>{errors.items}</span>}

              {items.map((item, idx) => {
                const itemCalc = calcResult.items[idx] || { subtotal: 0, discount: 0, subtotalAfterDiscount: 0 };
                return (
                  <div key={idx} className={styles.itemContainer}>
                    <div className={styles.itemRowDiscount}>
                      <input
                        className={styles.itemInput}
                        placeholder="Description"
                        value={item.description}
                        onChange={(e) => updateItem(idx, 'description', e.target.value)}
                      />
                      <input
                        type="number"
                        className={styles.itemInput}
                        placeholder="Qty"
                        value={item.qty}
                        min={1}
                        onChange={(e) => updateItem(idx, 'qty', e.target.value)}
                      />
                      <input
                        className={styles.itemInput}
                        placeholder="Unit"
                        value={item.unit}
                        onChange={(e) => updateItem(idx, 'unit', e.target.value)}
                      />
                      <input
                        type="number"
                        className={styles.itemInput}
                        placeholder="Unit Price"
                        value={item.unitPrice}
                        min={0}
                        onChange={(e) => updateItem(idx, 'unitPrice', e.target.value)}
                      />
                      <div style={{ display: 'flex', gap: 4 }}>
                        <select
                          className={styles.discountSelect}
                          value={item.discountType}
                          onChange={(e) => updateItem(idx, 'discountType', e.target.value)}
                        >
                          <option value="NONE">No Disc</option>
                          <option value="PERCENTAGE">%</option>
                          <option value="FIXED">Rp</option>
                        </select>
                        {item.discountType !== 'NONE' && (
                          <input
                            type="number"
                            className={styles.discountInput}
                            placeholder="0"
                            value={item.discountValue}
                            onChange={(e) => updateItem(idx, 'discountValue', e.target.value)}
                          />
                        )}
                      </div>
                      <span className={styles.subtotal}>
                        {formatIDR(itemCalc.subtotalAfterDiscount)}
                      </span>
                      <button
                        type="button"
                        className={styles.removeBtn}
                        onClick={() => removeItem(idx)}
                        aria-label="Remove item"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div>
                      <textarea
                        className={styles.textarea}
                        style={{ height: '50px', padding: '6px 12px' }}
                        placeholder="Additional description / specifications..."
                        value={item.itemDescription}
                        onChange={(e) => updateItem(idx, 'itemDescription', e.target.value)}
                      />
                    </div>
                  </div>
                );
              })}

              <button type="button" className={styles.addItemBtn} onClick={addItem}>
                <Plus size={14} /> Add Line Item
              </button>
            </div>

            {/* Calculations Summary Box */}
            <div className={styles.summaryBox}>
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>Subtotal:</span>
                <span className={styles.summaryValue}>{formatIDR(calcResult.subtotal)}</span>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>Global Discount:</span>
                <div className={styles.summaryGlobalDiscount}>
                  <select
                    className={styles.discountSelect}
                    value={globalDiscountType}
                    onChange={(e) => setGlobalDiscountType(e.target.value as 'PERCENTAGE' | 'FIXED' | 'NONE')}
                  >
                    <option value="NONE">No Discount</option>
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED">Fixed (Rp)</option>
                  </select>
                  {globalDiscountType !== 'NONE' && (
                    <input
                      type="number"
                      className={styles.discountInput}
                      style={{ width: 100 }}
                      placeholder="Value"
                      value={globalDiscountValue}
                      onChange={(e) => setGlobalDiscountValue(e.target.value)}
                    />
                  )}
                </div>
              </div>
              <div className={`${styles.summaryRow} ${styles.grandTotalRow}`}>
                <span className={styles.grandTotalLabel}>Grand Total (Net Amount):</span>
                <span className={styles.grandTotalValue}>{formatIDR(calcResult.grandTotal)}</span>
              </div>
            </div>

            {/* Internal Notes */}
            <div className={styles.field}>
              <label className={styles.label}>Internal Notes</label>
              <textarea
                className={styles.textarea}
                placeholder="Internal notes — not visible to the customer…"
                value={notes}
                maxLength={2000}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            {/* Per-Transaction Terms & Conditions (Keterangan / S&K) */}
            <div className={styles.termsSection}>
              <div className={styles.termsHeaderRow}>
                <div>
                  <label className={styles.label}>Keterangan / S&amp;K (PDF — Transaksi Ini)</label>
                  <p className={styles.termsHint}>
                    Terisi otomatis dari Pengaturan Branding; ubah di sini jika transaksi ini butuh syarat khusus.
                  </p>
                </div>
                <button
                  type="button"
                  className={styles.termsBtnSecondary}
                  onClick={handleUseSettingsDefaultTerms}
                >
                  <RotateCcw size={13} />
                  <span>Gunakan Default Setting</span>
                </button>
              </div>

              <div className={styles.termsList}>
                {termsAndConditions.map((term, idx) => (
                  <div key={idx} className={styles.termsRow}>
                    <span className={styles.termsNum}>{idx + 1}.</span>
                    <input
                      type="text"
                      className={styles.input}
                      value={term}
                      maxLength={500}
                      placeholder={`Poin Keterangan / S&K #${idx + 1}`}
                      onChange={(e) => handleTermChange(idx, e.target.value)}
                    />
                    <button
                      type="button"
                      className={styles.removeBtn}
                      onClick={() => handleRemoveTerm(idx)}
                      disabled={termsAndConditions.length <= 1}
                      aria-label={`Remove term ${idx + 1}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                className={styles.addItemBtn}
                onClick={handleAddTerm}
                disabled={termsAndConditions.length >= 20}
              >
                <Plus size={14} /> Tambah Poin S&amp;K
              </button>
            </div>

            {/* Advanced Settings: Formal Letter Details */}
            <details className={styles.advancedSettings}>
              <summary className={styles.advancedSummary}>Surat Penawaran Details (Opsional)</summary>
              <div className={styles.advancedBody}>
                <div className={styles.field}>
                  <label className={styles.label}>Paragraf Pembuka</label>
                  <textarea
                    className={styles.textarea}
                    style={{ height: '80px' }}
                    value={openingRemarks}
                    onChange={(e) => setOpeningRemarks(e.target.value)}
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Paragraf Penutup</label>
                  <textarea
                    className={styles.textarea}
                    style={{ height: '80px' }}
                    value={closingRemarks}
                    onChange={(e) => setClosingRemarks(e.target.value)}
                  />
                </div>
                <div className={styles.row}>
                  <div className={styles.field}>
                    <label className={styles.label}>Nama Penandatangan</label>
                    <input
                      type="text"
                      className={styles.input}
                      placeholder="Nama/Perusahaan (Kosongkan jika default)"
                      value={signatoryName}
                      onChange={(e) => setSignatoryName(e.target.value)}
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label}>Jabatan Penandatangan</label>
                    <input
                      type="text"
                      className={styles.input}
                      placeholder="Sales Team, Direktur, dll."
                      value={signatoryRole}
                      onChange={(e) => setSignatoryRole(e.target.value)}
                    />
                  </div>
                </div>
                <div className={styles.field} style={{ marginTop: '12px' }}>
                  <label className={styles.label}>Tanda Tangan Kustom (eSign - Gambar)</label>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                    Upload file gambar tanda tangan khusus untuk penawaran ini (menggantikan tanda tangan default).
                  </p>
                  
                  <div className={styles.esignDropzone} onClick={() => {
                    if (!esignPreviewUrl) esignFileInputRef.current?.click();
                  }}>
                    <input
                      type="file"
                      ref={esignFileInputRef}
                      className={styles.fileInput}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 5 * 1024 * 1024) {
                          toast.error('File terlalu besar! Maksimal size adalah 5MB.');
                          return;
                        }
                        setEsignCompressing(true);
                        try {
                          const base64 = await compressImageToWebP(file, 0.8);
                          setEsignBase64(base64);
                          setEsignPreviewUrl(base64);
                          toast.success('Tanda tangan kustom berhasil dimuat!');
                        } catch (err) {
                          console.error(err);
                          toast.error('Gagal memproses tanda tangan.');
                        } finally {
                          setEsignCompressing(false);
                        }
                      }}
                      accept="image/*"
                    />

                    {esignPreviewUrl ? (
                      <div className={styles.esignPreviewWrapper}>
                        <img src={esignPreviewUrl} alt="eSign Preview" className={styles.esignPreview} />
                        <div className={styles.esignPreviewOverlay}>
                          <button
                            type="button"
                            className={styles.esignActionBtn}
                            onClick={(e) => {
                              e.stopPropagation();
                              esignFileInputRef.current?.click();
                            }}
                          >
                            <Upload size={14} />
                            <span>Ganti</span>
                          </button>
                          <button
                            type="button"
                            className={`${styles.esignActionBtn} ${styles.danger}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setEsignBase64('');
                              setEsignUrl('');
                              setEsignPreviewUrl('');
                              if (esignFileInputRef.current) esignFileInputRef.current.value = '';
                              toast.success('Tanda tangan kustom dihapus (kembali ke default).');
                            }}
                          >
                            <Trash2 size={14} />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className={styles.dropzonePlaceholder}>
                        <div className={styles.uploadIconWrap}>
                          <Upload size={20} />
                        </div>
                        <span>Klik untuk unggah tanda tangan kustom</span>
                        <span className={styles.fileHint}>PNG transparan direkomendasikan</span>
                      </div>
                    )}
                  </div>

                  {esignCompressing && (
                    <div className={styles.statusMessage} style={{ marginTop: '8px' }}>
                      <span className={styles.spinner} />
                      <span>Sedang memproses gambar...</span>
                    </div>
                  )}
                </div>
              </div>
            </details>
          </div>

          {/* Footer */}
          <div className={styles.footer}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => navigate(isEdit ? `/internal/${id}` : '/internal')}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={styles.btnPrimary}
              disabled={isLoading}
            >
              {isLoading ? <span className={styles.spinner} /> : null}
              {isLoading ? (isEdit ? 'Updating…' : 'Creating…') : (isEdit ? 'Update Quotation' : 'Create Quotation')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
