import { useEffect, useState } from 'react';
import { useUserStore } from '../../store/userStore';
import { AdvancedDataTable, type Column } from '../../components/AdvancedDataTable/AdvancedDataTable';
import { Plus, Edit2, X, Users, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import type { User } from '../../types/quotation';
import styles from './MasterData.module.css';

export default function UserList() {
  const { user: currentUser } = useAuth();
  const { users, isLoading, error, fetchUsers, createUser, updateUser, deleteUser } = useUserStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  // Form states
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<'ADMIN' | 'STAFF'>('STAFF');
  const [isActive, setIsActive] = useState(true);
  const [password, setPassword] = useState('');

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const openAddModal = () => {
    setEditingUser(null);
    setEmail('');
    setDisplayName('');
    setRole('STAFF');
    setIsActive(true);
    setPassword('');
    setIsModalOpen(true);
  };

  const openEditModal = (user: User) => {
    setEditingUser(user);
    setEmail(user.email);
    setDisplayName(user.displayName);
    setRole(user.role);
    setIsActive(user.isActive);
    setPassword('');
    setIsModalOpen(true);
  };

  const validatePasswordComplexity = (pwd: string): string | null => {
    if (pwd.length < 6) return 'Password minimal 6 karakter!';
    if (!/[A-Z]/.test(pwd)) return 'Password harus mengandung setidaknya satu huruf besar!';
    if (!/[a-z]/.test(pwd)) return 'Password harus mengandung setidaknya satu huruf kecil!';
    if (!/[0-9]/.test(pwd)) return 'Password harus mengandung setidaknya satu angka!';
    if (!/[^A-Za-z0-9]/.test(pwd)) return 'Password harus mengandung setidaknya satu karakter khusus/simbol!';
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !displayName.trim()) {
      toast.error('Email and Display Name are required!');
      return;
    }

    if (!editingUser) {
      const pwdErr = validatePasswordComplexity(password);
      if (pwdErr) {
        toast.error(pwdErr);
        return;
      }
    } else if (password.trim()) {
      const pwdErr = validatePasswordComplexity(password);
      if (pwdErr) {
        toast.error(pwdErr);
        return;
      }
    }

    try {
      if (editingUser) {
        await updateUser(editingUser.uid, {
          email,
          displayName,
          role,
          isActive,
          ...(password.trim() ? { password } : {}),
        });
        toast.success('User updated successfully!');
      } else {
        await createUser({
          email,
          displayName,
          role,
          isActive,
          password,
        });
        toast.success('User created successfully!');
      }
      setIsModalOpen(false);
    } catch (err: unknown) {
      const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to save user. Please try again.';
      toast.error(errorMsg);
    }
  };

  const columns: Column<User>[] = [
    {
      id: 'displayName',
      header: 'Name',
      accessor: 'displayName',
      sortable: true,
    },
    {
      id: 'email',
      header: 'Email',
      accessor: 'email',
      sortable: true,
    },
    {
      id: 'role',
      header: 'Role',
      accessor: 'role',
      sortable: true,
      cell: (r) => (
        <span className={r.role === 'ADMIN' ? styles.badgeAdmin : styles.badgeStaff}>
          {r.role}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      accessor: (r) => (r.isActive ? 'Active' : 'Inactive'),
      sortable: true,
      cell: (r) => (
        <span className={r.isActive ? styles.badgeActive : styles.badgeInactive}>
          {r.isActive ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      accessor: 'uid',
      sortable: false,
      cell: (row) => {
        const isSelf = currentUser?.uid === row.uid;
        return (
          <div className={styles.actionGroup}>
            <button
              className={styles.editBtn}
              onClick={(e) => {
                e.stopPropagation();
                openEditModal(row);
              }}
              aria-label="Edit user"
            >
              <Edit2 size={14} />
              <span>Edit</span>
            </button>
            <button
              className={styles.deleteBtn}
              disabled={isSelf}
              title={isSelf ? 'Tidak dapat menghapus akun sendiri' : 'Hapus user'}
              style={isSelf ? { opacity: 0.4, cursor: 'not-allowed' } : undefined}
              onClick={async (e) => {
                e.stopPropagation();
                if (isSelf) {
                  toast.error('Dilarang menghapus akun sendiri.');
                  return;
                }
                if (window.confirm(`Apakah Anda yakin ingin menghapus user ${row.displayName}?`)) {
                  try {
                    await deleteUser(row.uid);
                    toast.success('User berhasil dihapus!');
                  } catch (err: unknown) {
                    const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Gagal menghapus user.';
                    toast.error(errorMsg);
                  }
                }
              }}
              aria-label="Delete user"
            >
              <Trash2 size={14} />
              <span>Hapus</span>
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.iconBox}>
            <Users size={22} />
          </div>
          <div>
            <h1 className={styles.title}>Data User</h1>
            <p className={styles.subtitle}>Manage CRM internal operators and staff permissions</p>
          </div>
        </div>
        <button className={styles.addBtn} onClick={openAddModal}>
          <Plus size={16} />
          <span>Tambah User</span>
        </button>
      </div>

      {error && <div className={styles.errorBanner}>{error}</div>}

      <div className={styles.card}>
        <AdvancedDataTable<User>
          columns={columns}
          data={users}
          isLoading={isLoading}
          searchPlaceholder="Cari user, email, atau role..."
          emptyTitle="Belum ada user"
          emptySubtitle="Tambahkan user internal baru untuk mengelola aplikasi."
        />
      </div>

      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h3>{editingUser ? 'Edit User' : 'Tambah User Baru'}</h3>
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
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Jane Smith"
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Email *</label>
                  <input
                    type="email"
                    className={styles.input}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. jane@company.com"
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>{editingUser ? 'Password Baru (Opsional)' : 'Password *'}</label>
                  <input
                    type="password"
                    className={styles.input}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={editingUser ? 'Kosongkan jika tidak diubah' : 'Minimal 6 karakter kompleks'}
                    required={!editingUser}
                  />
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    Minimal 6 karakter, wajib huruf besar, huruf kecil, angka, dan karakter khusus.
                  </span>
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Role *</label>
                  <select
                    className={styles.select}
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'ADMIN' | 'STAFF')}
                  >
                    <option value="STAFF">STAFF</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </div>
                <div className={styles.checkboxField}>
                  <input
                    type="checkbox"
                    id="isActive"
                    className={styles.checkbox}
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                  />
                  <label htmlFor="isActive" className={styles.checkboxLabel}>User Aktif</label>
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
