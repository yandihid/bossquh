import { create } from 'zustand';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../services/firebase';
import api from '../services/api';
import type { User } from '../types/quotation';

const TTL_MS = 3_600_000; // 1 hour
const USERS_COL = 'users';

export interface CreateUserInput {
  uid?: string;
  email: string;
  displayName: string;
  role: 'ADMIN' | 'STAFF';
  isActive: boolean;
  password?: string;
}

export interface UserStore {
  users: User[];
  lastFetchedAt: number | null;
  isLoading: boolean;
  error: string | null;

  fetchUsers: () => Promise<void>;
  createUser: (data: CreateUserInput) => Promise<void>;
  updateUser: (uid: string, data: Partial<CreateUserInput>) => Promise<void>;
  deleteUser: (uid: string) => Promise<void>;
  invalidateCache: () => void;
}

export const useUserStore = create<UserStore>((set, get) => ({
  users: [],
  lastFetchedAt: null,
  isLoading: false,
  error: null,

  fetchUsers: async () => {
    const { lastFetchedAt, isLoading } = get();
    const shouldRefetch = !lastFetchedAt || (Date.now() - lastFetchedAt) > TTL_MS;

    if (!shouldRefetch || isLoading) return;

    set({ isLoading: true, error: null });
    try {
      const q = query(collection(db, USERS_COL), orderBy('displayName', 'asc'));
      const snap = await getDocs(q);
      const users = snap.docs.map((d) => ({
        ...d.data(),
        uid: d.id,
      })) as User[];

      set({
        users,
        lastFetchedAt: Date.now(),
        isLoading: false,
        error: null,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch users';
      set({ isLoading: false, error: message });
    }
  },

  createUser: async (data) => {
    set({ isLoading: true, error: null });
    try {
      await api.post('/users', data);
      get().invalidateCache();
      await get().fetchUsers();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create user';
      set({ isLoading: false, error: message });
      throw err;
    }
  },

  updateUser: async (uid, data) => {
    set({ isLoading: true, error: null });
    try {
      await api.put(`/users/${uid}`, data);
      get().invalidateCache();
      await get().fetchUsers();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update user';
      set({ isLoading: false, error: message });
      throw err;
    }
  },

  deleteUser: async (uid) => {
    set({ isLoading: true, error: null });
    try {
      await api.delete(`/users/${uid}`);
      get().invalidateCache();
      await get().fetchUsers();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete user';
      set({ isLoading: false, error: message });
      throw err;
    }
  },

  invalidateCache: () => {
    set({ lastFetchedAt: null });
  },
}));
