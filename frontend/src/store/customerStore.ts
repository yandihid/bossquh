import { create } from 'zustand';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../services/firebase';
import api from '../services/api';
import type { Customer } from '../types/quotation';

const TTL_MS = 3_600_000; // 1 hour
const CUSTOMERS_COL = 'customers';

export interface CustomerStore {
  customers: Customer[];
  lastFetchedAt: number | null;
  isLoading: boolean;
  error: string | null;

  fetchCustomers: () => Promise<void>;
  createCustomer: (data: Omit<Customer, 'docId' | 'createdAt'>) => Promise<void>;
  updateCustomer: (id: string, data: Partial<Omit<Customer, 'docId' | 'createdAt'>>) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  invalidateCache: () => void;
}

export const useCustomerStore = create<CustomerStore>((set, get) => ({
  customers: [],
  lastFetchedAt: null,
  isLoading: false,
  error: null,

  fetchCustomers: async () => {
    const { lastFetchedAt, isLoading } = get();
    const shouldRefetch = !lastFetchedAt || (Date.now() - lastFetchedAt) > TTL_MS;

    if (!shouldRefetch || isLoading) return;

    set({ isLoading: true, error: null });
    try {
      const q = query(collection(db, CUSTOMERS_COL), orderBy('name', 'asc'));
      const snap = await getDocs(q);
      const customers = snap.docs.map((d) => ({
        ...d.data(),
        docId: d.id,
      })) as Customer[];

      set({
        customers,
        lastFetchedAt: Date.now(),
        isLoading: false,
        error: null,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch customers';
      set({ isLoading: false, error: message });
    }
  },

  createCustomer: async (data) => {
    set({ isLoading: true, error: null });
    try {
      await api.post('/customers', data);
      get().invalidateCache();
      await get().fetchCustomers();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create customer';
      set({ isLoading: false, error: message });
      throw err;
    }
  },

  updateCustomer: async (id, data) => {
    set({ isLoading: true, error: null });
    try {
      await api.put(`/customers/${id}`, data);
      get().invalidateCache();
      await get().fetchCustomers();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update customer';
      set({ isLoading: false, error: message });
      throw err;
    }
  },

  deleteCustomer: async (id) => {
    set({ isLoading: true, error: null });
    try {
      await api.delete(`/customers/${id}`);
      get().invalidateCache();
      await get().fetchCustomers();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete customer';
      set({ isLoading: false, error: message });
      throw err;
    }
  },

  invalidateCache: () => {
    set({ lastFetchedAt: null });
  },
}));

