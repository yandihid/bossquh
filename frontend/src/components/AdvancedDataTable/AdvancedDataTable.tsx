// =============================================================================
// AdvancedDataTable<T> — Generic sortable/filterable/paginated table
// Dark-themed with CSS Modules, no Tailwind, no hardcoded colors
// =============================================================================
import { useState, useMemo, useCallback } from 'react';
import { Search, ChevronUp, ChevronDown, ChevronsUpDown, Inbox } from 'lucide-react';
import styles from './AdvancedDataTable.module.css';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export interface Column<T> {
  id:        string;
  header:    string;
  accessor:  keyof T | ((row: T) => unknown);
  cell?:     (row: T) => React.ReactNode;
  sortable?: boolean;
  width?:    string;
}

interface AdvancedDataTableProps<T extends object> {
  columns:      Column<T>[];
  data:         T[];
  isLoading?:   boolean;
  onRowClick?:  (row: T) => void;
  pageSize?:    number;
  searchPlaceholder?: string;
  emptyTitle?:  string;
  emptySubtitle?: string;
}

type SortDir = 'asc' | 'desc' | null;

const PAGE_SIZE_DEFAULT = 20;
const SKELETON_ROWS     = 5;

// ---------------------------------------------------------------------------
// Helper: resolve cell value for sorting/searching
// ---------------------------------------------------------------------------
function resolveValue<T>(row: T, accessor: Column<T>['accessor']): unknown {
  if (typeof accessor === 'function') return accessor(row);
  return row[accessor as keyof T];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function AdvancedDataTable<T extends object>({
  columns,
  data,
  isLoading       = false,
  onRowClick,
  pageSize        = PAGE_SIZE_DEFAULT,
  searchPlaceholder = 'Search…',
  emptyTitle      = 'No results found',
  emptySubtitle   = 'Try adjusting your search or filters.',
}: AdvancedDataTableProps<T>) {
  const [search,    setSearch]    = useState('');
  const [sortCol,   setSortCol]   = useState<string | null>(null);
  const [sortDir,   setSortDir]   = useState<SortDir>(null);
  const [page,      setPage]      = useState(1);

  // -------------------------------------------------------------------------
  // Derived: filtered + sorted + paginated rows
  // -------------------------------------------------------------------------
  const filtered = useMemo(() => {
    if (!search.trim()) return data;
    const q = search.toLowerCase();
    return data.filter((row) =>
      columns.some((col) => {
        const val = resolveValue(row, col.accessor);
        return String(val ?? '').toLowerCase().includes(q);
      }),
    );
  }, [data, search, columns]);

  const sorted = useMemo(() => {
    if (!sortCol || !sortDir) return filtered;
    const col = columns.find((c) => c.id === sortCol);
    if (!col) return filtered;
    return [...filtered].sort((a, b) => {
      const av = resolveValue(a, col.accessor);
      const bv = resolveValue(b, col.accessor);
      const aStr = String(av ?? '').toLowerCase();
      const bStr = String(bv ?? '').toLowerCase();
      const cmp  = aStr < bStr ? -1 : aStr > bStr ? 1 : 0;
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [filtered, sortCol, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage   = Math.min(page, totalPages);
  const paginated  = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  // -------------------------------------------------------------------------
  // Handlers
  // -------------------------------------------------------------------------
  const handleSort = useCallback((colId: string) => {
    setSortCol((prev) => {
      if (prev !== colId) { setSortDir('asc'); return colId; }
      setSortDir((d) => (d === 'asc' ? 'desc' : d === 'desc' ? null : 'asc'));
      return colId;
    });
    setPage(1);
  }, []);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1);
  };

  // -------------------------------------------------------------------------
  // Pagination helpers
  // -------------------------------------------------------------------------
  const pageNumbers = useMemo(() => {
    const nums: (number | '…')[] = [];
    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || Math.abs(i - safePage) <= 1) {
        nums.push(i);
      } else if (nums[nums.length - 1] !== '…') {
        nums.push('…');
      }
    }
    return nums;
  }, [totalPages, safePage]);

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------
  return (
    <div className={styles.wrapper}>
      {/* Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <span className={styles.searchIcon}><Search size={15} /></span>
          <input
            type="text"
            className={styles.searchInput}
            placeholder={searchPlaceholder}
            value={search}
            onChange={handleSearch}
          />
        </div>
        {!isLoading && (
          <span className={styles.rowCount}>
            {filtered.length} result{filtered.length !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {/* Table */}
      <div className={styles.tableContainer}>
        <table className={styles.table}>
          <thead className={styles.thead}>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.id}
                  className={`${styles.th} ${col.sortable !== false ? styles.sortable : ''}`}
                  style={col.width ? { width: col.width } : undefined}
                  onClick={() => col.sortable !== false && handleSort(col.id)}
                >
                  <div className={styles.thInner}>
                    {col.header}
                    {col.sortable !== false && (
                      <span className={`${styles.sortIcon} ${sortCol === col.id ? styles.active : ''}`}>
                        {sortCol === col.id && sortDir === 'asc'  && <ChevronUp size={13} />}
                        {sortCol === col.id && sortDir === 'desc' && <ChevronDown size={13} />}
                        {(sortCol !== col.id || sortDir === null)  && <ChevronsUpDown size={13} />}
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          <tbody className={styles.tbody}>
            {/* Loading skeleton */}
            {isLoading && Array.from({ length: SKELETON_ROWS }).map((_, ri) => (
              <tr key={`skel-${ri}`} className={styles.skeletonRow}>
                {columns.map((col) => (
                  <td key={col.id}>
                    <div
                      className={styles.skeletonCell}
                      style={{ width: `${50 + Math.random() * 40}%` }}
                    />
                  </td>
                ))}
              </tr>
            ))}

            {/* Data rows */}
            {!isLoading && paginated.map((row, ri) => (
              <tr
                key={ri}
                className={onRowClick ? styles.clickable : ''}
                onClick={() => onRowClick?.(row)}
              >
                {columns.map((col) => (
                  <td key={col.id} className={styles.td}>
                    {col.cell
                      ? col.cell(row)
                      : String(resolveValue(row, col.accessor) ?? '—')}
                  </td>
                ))}
              </tr>
            ))}

            {/* Empty state */}
            {!isLoading && paginated.length === 0 && (
              <tr>
                <td colSpan={columns.length}>
                  <div className={styles.empty}>
                    <Inbox size={40} className={styles.emptyIcon} />
                    <p className={styles.emptyTitle}>{emptyTitle}</p>
                    <p className={styles.emptySubtitle}>{emptySubtitle}</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {!isLoading && totalPages > 1 && (
        <div className={styles.pagination}>
          <span className={styles.pageInfo}>
            Page {safePage} of {totalPages}
          </span>
          <div className={styles.pageControls}>
            <button
              className={styles.pageBtn}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage === 1}
              aria-label="Previous page"
            >
              ‹
            </button>
            {pageNumbers.map((p, idx) =>
              p === '…' ? (
                <span key={`ellipsis-${idx}`} style={{ color: 'var(--text-muted)', padding: '0 4px' }}>…</span>
              ) : (
                <button
                  key={p}
                  className={`${styles.pageBtn} ${safePage === p ? styles.active : ''}`}
                  onClick={() => setPage(p as number)}
                >
                  {p}
                </button>
              ),
            )}
            <button
              className={styles.pageBtn}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage === totalPages}
              aria-label="Next page"
            >
              ›
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
