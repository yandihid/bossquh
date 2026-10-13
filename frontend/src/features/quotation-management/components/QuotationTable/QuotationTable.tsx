// =============================================================================
// QuotationTable.tsx — Feature-scoped table wrapping AdvancedDataTable<Quotation>
// =============================================================================
import { useState, useCallback } from 'react';
import { useNavigate }           from 'react-router-dom';
import { Eye, Link2 }            from 'lucide-react';
import { AdvancedDataTable, type Column } from '../../../../components/AdvancedDataTable/AdvancedDataTable';
import { StatusPill }            from '../../../../components/StatusPill/StatusPill';
import { GenerateLinkModal }     from '../../../../components/GenerateLinkModal/GenerateLinkModal';
import { formatIDR, formatDate } from '../../../../utils/formatters';
import type { Quotation }        from '../../../../types/quotation';
import styles from './QuotationTable.module.css';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------
interface QuotationTableProps {
  data:       Quotation[];
  isLoading?: boolean;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function QuotationTable({ data, isLoading = false }: QuotationTableProps) {
  const navigate                                  = useNavigate();
  const [linkModal, setLinkModal]                 = useState<string | null>(null); // quotationId

  const handleRowClick  = useCallback((row: Quotation) => {
    navigate(`/internal/${row.docId}`);
  }, [navigate]);

  const openLinkModal   = useCallback((e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setLinkModal(id);
  }, []);

  const closeLinkModal  = useCallback(() => setLinkModal(null), []);

  // -------------------------------------------------------------------------
  // Column definitions
  // -------------------------------------------------------------------------
  const columns: Column<Quotation>[] = [
    {
      id:       'no',
      header:   'No. Penawaran',
      accessor: (row) => row.quotationNumber || '',
      cell:     (row) => (
        <span className={styles.rowNo}>{row.quotationNumber || `Q-${row.docId.slice(-8).toUpperCase()}`}</span>
      ),
      sortable: true,
      width:    '125px',
    },
    {
      id:       'customer',
      header:   'Customer',
      accessor: (row) => row._denormalized.customerName,
      cell:     (row) => (
        <div className={styles.customerCell}>
          <span className={styles.customerName}>{row._denormalized.customerName}</span>
          <span className={styles.customerEmail}>{row._denormalized.contactEmail}</span>
        </div>
      ),
    },
    {
      id:       'company',
      header:   'Perusahaan',
      accessor: (row) => row._denormalized.company,
      cell:     (row) => (
        <span className={styles.company}>{row._denormalized.company || '—'}</span>
      ),
    },
    {
      id:       'amount',
      header:   'Jumlah (IDR)',
      accessor: (row) => row.amount,
      cell:     (row) => (
        <span className={styles.amount}>{formatIDR(row.amount)}</span>
      ),
    },
    {
      id:       'status',
      header:   'Status',
      accessor: (row) => row.status,
      cell:     (row) => <StatusPill status={row.status} />,
    },
    {
      id:       'validUntil',
      header:   'Berlaku s/d',
      accessor: (row) => row.validUntil,
      cell:     (row) => (
        <span className={styles.date}>{formatDate(row.validUntil)}</span>
      ),
    },
    {
      id:       'actions',
      header:   'Aksi',
      accessor: (row) => row.docId,
      sortable: false,
      width:    '96px',
      cell:     (row) => (
        <div className={styles.actions}>
          <button
            className={styles.actionBtn}
            onClick={(e) => { e.stopPropagation(); navigate(`/internal/${row.docId}`); }}
            aria-label={`Lihat detail penawaran ${row.docId}`}
            title="Lihat detail"
          >
            <Eye size={15} />
          </button>
          <button
            className={styles.actionBtn}
            onClick={(e) => openLinkModal(e, row.docId)}
            aria-label={`Generate link untuk penawaran ${row.docId}`}
            title="Generate link"
          >
            <Link2 size={15} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      <AdvancedDataTable<Quotation>
        columns={columns}
        data={data}
        isLoading={isLoading}
        onRowClick={handleRowClick}
        pageSize={20}
        searchPlaceholder="Cari customer, perusahaan, atau jumlah…"
        emptyTitle="Belum ada penawaran"
        emptySubtitle="Buat penawaran pertama Anda dengan klik tombol 'Buat Penawaran'."
      />

      {linkModal && (
        <GenerateLinkModal
          quotationId={linkModal}
          onClose={closeLinkModal}
        />
      )}
    </>
  );
}
