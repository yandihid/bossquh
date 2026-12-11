import { useEffect, useState, useRef } from 'react';
import {
  Settings as SettingsIcon,
  Save,
  Upload,
  HelpCircle,
  Building,
  FileText,
  Plus,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useSettingsStore } from '../../store/settingsStore';
import { DEFAULT_TERMS_AND_CONDITIONS } from '../../utils/quotationPagination';
import styles from './Settings.module.css';

// ── WebP Compression Helper ──
const compressImageToWebP = (file: File, quality = 0.8): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        
        // Define canvas sizing (constrain to max 400px to optimize storage)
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
        
        // Draw image onto canvas
        ctx.drawImage(img, 0, 0, width, height);
        
        // Export to base64 WebP URL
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

export default function Settings() {
  const { settings, isLoading, error, fetchSettings, updateSettings } = useSettingsStore();

  // Form Fields
  const [companyName, setCompanyName] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [logoBase64, setLogoBase64] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [compressing, setCompressing] = useState(false);

  // eSign Fields
  const [esignBase64, setEsignBase64] = useState('');
  const [esignPreviewUrl, setEsignPreviewUrl] = useState('');
  const [esignCompressing, setEsignCompressing] = useState(false);

  // Default Terms & Conditions (Keterangan / S&K)
  const [termsAndConditions, setTermsAndConditions] = useState<string[]>([
    ...DEFAULT_TERMS_AND_CONDITIONS,
  ]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const esignFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  // Sync state with store settings
  useEffect(() => {
    if (settings) {
      setCompanyName(settings.companyName || '');
      setAddressLine1(settings.addressLine1 || '');
      setAddressLine2(settings.addressLine2 || '');
      setContactInfo(settings.contactInfo || '');
      setPreviewUrl(settings.logoUrl || '');
      setEsignPreviewUrl(settings.esignUrl || '');
      setTermsAndConditions(
        settings.termsAndConditions && settings.termsAndConditions.length > 0
          ? [...settings.termsAndConditions]
          : [...DEFAULT_TERMS_AND_CONDITIONS]
      );
    }
  }, [settings]);

  // File Upload Handler (Logo)
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (max 5MB raw)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File terlalu besar! Maksimal size adalah 5MB.');
      return;
    }

    setCompressing(true);
    try {
      const compressedBase64 = await compressImageToWebP(file, 0.8);
      setLogoBase64(compressedBase64);
      setPreviewUrl(compressedBase64);
      toast.success('Logo berhasil dikompres ke format WebP!');
    } catch (err) {
      console.error(err);
      toast.error('Gagal memproses gambar logo.');
    } finally {
      setCompressing(false);
    }
  };

  const handleTriggerUpload = () => {
    fileInputRef.current?.click();
  };

  // File Upload Handler (eSign)
  const handleEsignFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error('File terlalu besar! Maksimal size adalah 5MB.');
      return;
    }

    setEsignCompressing(true);
    try {
      const compressedBase64 = await compressImageToWebP(file, 0.8);
      setEsignBase64(compressedBase64);
      setEsignPreviewUrl(compressedBase64);
      toast.success('Tanda tangan berhasil dikompres ke format WebP!');
    } catch (err) {
      console.error(err);
      toast.error('Gagal memproses gambar tanda tangan.');
    } finally {
      setEsignCompressing(false);
    }
  };

  const handleTriggerEsignUpload = () => {
    esignFileInputRef.current?.click();
  };

  const handleTermChange = (index: number, value: string) => {
    setTermsAndConditions((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  };

  const handleAddTerm = () => {
    if (termsAndConditions.length >= 20) {
      toast.error('Maksimal 20 poin Keterangan / S&K.');
      return;
    }
    setTermsAndConditions((prev) => [...prev, '']);
  };

  const handleRemoveTerm = (index: number) => {
    if (termsAndConditions.length <= 1) return;
    setTermsAndConditions((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleResetDefaultTerms = () => {
    setTermsAndConditions([...DEFAULT_TERMS_AND_CONDITIONS]);
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !addressLine1.trim() || !addressLine2.trim() || !contactInfo.trim()) {
      toast.error('Semua data alamat dan nama perusahaan harus diisi!');
      return;
    }

    const cleanedTerms = termsAndConditions.map((t) => t.trim()).filter(Boolean);
    if (cleanedTerms.length === 0) {
      toast.error('Minimal 1 poin Keterangan / S&K harus diisi!');
      return;
    }

    try {
      await updateSettings({
        companyName: companyName.trim(),
        addressLine1: addressLine1.trim(),
        addressLine2: addressLine2.trim(),
        contactInfo: contactInfo.trim(),
        logoUrl: settings?.logoUrl || '', 
        logoBase64,
        esignUrl: settings?.esignUrl || '',
        esignBase64,
        termsAndConditions: cleanedTerms,
      });
      // Clear base64 states once saved
      setLogoBase64('');
      setEsignBase64('');
      toast.success('Pengaturan branding berhasil disimpan!');
    } catch {
      toast.error('Gagal menyimpan pengaturan branding.');
    }
  };

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.iconBox}>
            <SettingsIcon size={22} />
          </div>
          <div>
            <h1 className={styles.title}>Pengaturan Branding</h1>
            <p className={styles.subtitle}>Sesuaikan logo dan alamat kop surat penawaran Anda</p>
          </div>
        </div>
      </div>

      {error && <div className={styles.errorBanner}>{error}</div>}

      <div className={styles.grid}>
        {/* Left Column: Form */}
        <div className={styles.card}>
          <form onSubmit={handleSubmit} noValidate>
            <div className={styles.cardBody}>
              <div className={styles.sectionHeader}>
                <Building size={16} className={styles.sectionIcon} />
                <h3>Informasi Perusahaan & Alamat</h3>
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Nama Perusahaan</label>
                <input
                  type="text"
                  className={styles.input}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. PT Bossquh Solusi Teknologi"
                  required
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Alamat Lengkap (Baris 1)</label>
                <input
                  type="text"
                  className={styles.input}
                  value={addressLine1}
                  onChange={(e) => setAddressLine1(e.target.value)}
                  placeholder="e.g. Sudirman Central Business District (SCBD) Kav. 52-53"
                  required
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Alamat Lengkap (Baris 2)</label>
                <input
                  type="text"
                  className={styles.input}
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                  placeholder="e.g. Jakarta Selatan, DKI Jakarta 12190"
                  required
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Kontak & Informasi Tambahan</label>
                <input
                  type="text"
                  className={styles.input}
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="e.g. info@bossquh.com | +62 (21) 555-0123"
                  required
                />
              </div>

              <div className={styles.termsSection}>
                <div className={styles.sectionHeader}>
                  <FileText size={16} className={styles.sectionIcon} />
                  <h3>Keterangan / S&amp;K Default (PDF)</h3>
                </div>
                <p className={styles.infoText}>
                  Poin berikut otomatis digunakan sebagai default pada setiap penawaran baru dan tetap dapat diubah per transaksi di form Quotation.
                </p>

                <div className={styles.termsListEditor}>
                  {termsAndConditions.map((term, idx) => (
                    <div key={idx} className={styles.termsRow}>
                      <span className={styles.termsIndex}>{idx + 1}.</span>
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
                        className={styles.termsDeleteBtn}
                        onClick={() => handleRemoveTerm(idx)}
                        disabled={termsAndConditions.length <= 1}
                        aria-label={`Hapus poin ${idx + 1}`}
                        title="Hapus poin"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className={styles.termsActionsRow}>
                  <button
                    type="button"
                    className={styles.termsSecondaryBtn}
                    onClick={handleAddTerm}
                    disabled={termsAndConditions.length >= 20}
                  >
                    <Plus size={14} />
                    <span>Tambah Poin</span>
                  </button>
                  <button
                    type="button"
                    className={styles.termsSecondaryBtn}
                    onClick={handleResetDefaultTerms}
                  >
                    <RotateCcw size={14} />
                    <span>Reset Default</span>
                  </button>
                </div>
              </div>
            </div>

            <div className={styles.cardFooter}>
              <button
                type="submit"
                className={styles.saveBtn}
                disabled={isLoading || compressing || esignCompressing}
              >
                <Save size={16} />
                <span>{isLoading ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Logo & eSign Uploads */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Logo Card */}
          <div className={styles.card}>
            <div className={styles.cardBody}>
              <div className={styles.sectionHeader}>
                <Upload size={16} className={styles.sectionIcon} />
                <h3>Logo Perusahaan</h3>
              </div>

              <p className={styles.infoText}>
                Upload logo kustom Anda. Logo ini akan secara otomatis dikonversi ke format <strong>WebP</strong> dan dikompres di browser sebelum disimpan ke Firebase Storage.
              </p>

              {/* Logo Preview Container */}
              <div className={styles.logoDropzone} onClick={handleTriggerUpload}>
                <input
                  type="file"
                  ref={fileInputRef}
                  className={styles.fileInput}
                  onChange={handleFileChange}
                  accept="image/*"
                />

                {previewUrl ? (
                  <div className={styles.logoPreviewWrapper}>
                    <img src={previewUrl} alt="Logo Preview" className={styles.logoPreview} />
                    <div className={styles.previewOverlay}>
                      <Upload size={20} />
                      <span>Ganti Logo</span>
                    </div>
                  </div>
                ) : (
                  <div className={styles.dropzonePlaceholder}>
                    <div className={styles.uploadIconWrap}>
                      <Upload size={24} />
                    </div>
                    <span>Klik untuk unggah logo</span>
                    <span className={styles.fileHint}>PNG, JPG, SVG, WebP up to 5MB</span>
                  </div>
                )}
              </div>

              {compressing && (
                <div className={styles.statusMessage}>
                  <span className={styles.spinner} />
                  <span>Sedang mengompres gambar...</span>
                </div>
              )}

              <div className={styles.helpBlock}>
                <HelpCircle size={14} className={styles.helpIcon} />
                <span>Rekomendasi rasio gambar 3:1 (e.g. 300px x 100px) dengan background transparan.</span>
              </div>
            </div>
          </div>

          {/* eSign Card */}
          <div className={styles.card}>
            <div className={styles.cardBody}>
              <div className={styles.sectionHeader}>
                <Upload size={16} className={styles.sectionIcon} />
                <h3>Tanda Tangan Elektronik (eSign)</h3>
              </div>

              <p className={styles.infoText}>
                Upload scan tanda tangan kustom Anda. Gambar ini akan dikonversi ke format <strong>WebP</strong> dan digunakan sebagai tanda tangan default di setiap penawaran.
              </p>

              {/* eSign Preview Container */}
              <div className={styles.logoDropzone} onClick={handleTriggerEsignUpload}>
                <input
                  type="file"
                  ref={esignFileInputRef}
                  className={styles.fileInput}
                  onChange={handleEsignFileChange}
                  accept="image/*"
                />

                {esignPreviewUrl ? (
                  <div className={styles.logoPreviewWrapper}>
                    <img src={esignPreviewUrl} alt="eSign Preview" className={styles.logoPreview} style={{ maxHeight: '70px', objectFit: 'contain' }} />
                    <div className={styles.previewOverlay}>
                      <Upload size={20} />
                      <span>Ganti Tanda Tangan</span>
                    </div>
                  </div>
                ) : (
                  <div className={styles.dropzonePlaceholder}>
                    <div className={styles.uploadIconWrap}>
                      <Upload size={24} />
                    </div>
                    <span>Klik untuk unggah tanda tangan</span>
                    <span className={styles.fileHint}>PNG, JPG, WebP up to 5MB</span>
                  </div>
                )}
              </div>

              {esignCompressing && (
                <div className={styles.statusMessage}>
                  <span className={styles.spinner} />
                  <span>Sedang mengompres gambar...</span>
                </div>
              )}

              <div className={styles.helpBlock}>
                <HelpCircle size={14} className={styles.helpIcon} />
                <span>Gunakan tanda tangan dengan latar belakang transparan (format PNG/WebP) agar terlihat rapi.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
