import { useEffect, useState } from 'react';
import { useCustomerStore } from '../../store/customerStore';
import { AdvancedDataTable, type Column } from '../../components/AdvancedDataTable/AdvancedDataTable';
import { Plus, Edit2, X, Building2, Trash2 } from 'lucide-react';
import { useQuotationStore } from '../../store/quotationStore';
import toast from 'react-hot-toast';
import type { Customer } from '../../types/quotation';
import styles from './MasterData.module.css';

export default function CustomerList() {
  const { customers, isLoading, error, fetchCustomers, createCustomer, updateCustomer, deleteCustomer } = useCustomerStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [showEmailOnPdf, setShowEmailOnPdf] = useState(true);
  const [showPhoneOnPdf, setShowPhoneOnPdf] = useState(true);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const openAddModal = () => {
    setEditingCustomer(null);
    setName('');
    setContactEmail('');
    setCompany('');
    setPhone('');
    setAddress('');
    setShowEmailOnPdf(true);
    setShowPhoneOnPdf(true);
    setIsModalOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    setEditingCustomer(customer);
    setName(customer.name);
    setContactEmail(customer.contactEmail);
    setCompany(customer.company);
    setPhone(customer.phone || '');
    setAddress(customer.address || '');
    setShowEmailOnPdf(customer.showEmailOnPdf !== false);
    setShowPhoneOnPdf(customer.showPhoneOnPdf !== false);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contactEmail.trim() || !company.trim()) {
      toast.error('Name, Email, and Company are required!');
      return;
    }

    try {
      if (editingCustomer) {
        await updateCustomer(editingCustomer.docId, {
          name,
          contactEmail,
          company,
          phone: phone.trim() || undefined,
          address: address.trim() || undefined,
          showEmailOnPdf,
          showPhoneOnPdf,
        });
        useQuotationStore.getState().invalidateCache();
        toast.success('Customer updated successfully!');
      } else {
        await createCustomer({
          name,
          contactEmail,
          company,
          phone: phone.trim() || undefined,
          address: address.trim() || undefined,
          showEmailOnPdf,
          showPhoneOnPdf,
        });
        useQuotationStore.getState().invalidateCache();
        toast.success('Customer created successfully!');
      }
      setIsModalOpen(false);
    } catch {
      toast.error('Failed to save customer. Please try again.');
    }
  };

  const columns: Column<Customer>[] = [
    {
      id: 'name',
      header: 'Name',
      accessor: 'name',
      sortable: true,
    },
    {
      id: 'company',
      header: 'Company',
      accessor: 'company',
      sortable: true,
    },
    {
      id: 'email',
      header: 'Email',
      accessor: 'contactEmail',
      sortable: true,
    },
    {
      id: 'phone',
      header: 'Phone',
      accessor: (r) => r.phone || '—',
    },
    {
      id: 'actions',
      header: 'Actions',
      accessor: 'docId',
      sortable: false,
      cell: (row) => (
        <div className={styles.actionGroup}>
          <button
            className={styles.editBtn}
            onClick={(e) => {
              e.stopPropagation();
              openEditModal(row);
            }}
            aria-label="Edit customer"
          >
            <Edit2 size={14} />
            <span>Edit</span>
          </button>
          <button
            className={styles.deleteBtn}
            onClick={async (e) => {
              e.stopPropagation();
              if (window.confirm(`Apakah Anda yakin ingin menghapus customer ${row.name}?`)) {
                try {
                  await deleteCustomer(row.docId);
                  toast.success('Customer berhasil dihapus!');
                } catch (err: unknown) {
                  const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Gagal menghapus customer.';
                  toast.error(errorMsg);
                }
              }
            }}
            aria-label="Delete customer"
          >
            <Trash2 size={14} />
            <span>Hapus</span>
          </button>
        </div>
      ),
    },

  ];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.iconBox}>
            <Building2 size={22} />
          </div>
          <div>
            <h1 className={styles.title}>Data Customer</h1>
            <p className={styles.subtitle}>Manage customer reference profiles for quotations</p>
          </div>
        </div>
        <button className={styles.addBtn} onClick={openAddModal}>
          <Plus size={16} />
          <span>Tambah Customer</span>
        </button>
      </div>

      {error && <div className={styles.errorBanner}>{error}</div>}

      <div className={styles.card}>
        <AdvancedDataTable<Customer>
          columns={columns}
          data={customers}
          isLoading={isLoading}
          searchPlaceholder="Cari customer, perusahaan, atau email..."
          emptyTitle="Belum ada customer"
          emptySubtitle="Tambahkan customer baru untuk memulai membuat penawaran."
        />
      </div>

      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h3>{editingCustomer ? 'Edit Customer' : 'Tambah Customer Baru'}</h3>
              <button className={styles.closeBtn} onClick={() => setIsModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit} noValidate>
              <div className={styles.modalBody}>
                <div className={styles.field}>
                  <label className={styles.label}>Nama Lengkap *</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. John Doe"
                    required
                  />
                </div>
                <div className={styles.field}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label className={styles.label}>Email Kontak *</label>
                    <div className={styles.checkboxField} style={{ margin: 0, gap: '6px' }}>
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        style={{ width: '14px', height: '14px' }}
                        checked={showEmailOnPdf}
                        onChange={(e) => setShowEmailOnPdf(e.target.checked)}
                        id="showEmailOnPdf"
                      />
                      <label htmlFor="showEmailOnPdf" className={styles.checkboxLabel} style={{ fontSize: '10px', textTransform: 'uppercase', color: 'var(--text-secondary)', fontWeight: 600 }}>Tampilkan di PDF</label>
                    </div>
                  </div>
                  <input
                    type="email"
                    className={styles.input}
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="e.g. john@doe.com"
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Nama Perusahaan *</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="e.g. PT Acme Indonesia"
                    required
                  />
                </div>
                <div className={styles.field}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label className={styles.label}>Nomor Telepon</label>
                    <div className={styles.checkboxField} style={{ margin: 0, gap: '6px' }}>
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        style={{ width: '14px', height: '14px' }}
                        checked={showPhoneOnPdf}
                        onChange={(e) => setShowPhoneOnPdf(e.target.checked)}
                        id="showPhoneOnPdf"
                      />
                      <label htmlFor="showPhoneOnPdf" className={styles.checkboxLabel} style={{ fontSize: '10px', textTransform: 'uppercase', color: 'var(--text-secondary)', fontWeight: 600 }}>Tampilkan di PDF</label>
                    </div>
                  </div>
                  <input
                    type="text"
                    className={styles.input}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 081234567890"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Alamat Perusahaan</label>
                  <textarea
                    className={styles.textarea}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. Jl. Sudirman No. 12, Jakarta"
                  />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnSecondary} onClick={() => setIsModalOpen(false)}>
                  Batal
                </button>
                <button type="submit" className={styles.btnPrimary}>
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
