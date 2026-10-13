import { create } from 'zustand';
import api from '../services/api';

export interface CompanySettings {
  companyName: string;
  addressLine1: string;
  addressLine2: string;
  contactInfo: string;
  logoUrl: string;
  esignUrl: string;
}

interface SettingsStore {
  settings: CompanySettings | null;
  isLoading: boolean;
  error: string | null;
  fetchSettings: (force?: boolean) => Promise<void>;
  updateSettings: (data: CompanySettings & { logoBase64?: string; esignBase64?: string }) => Promise<void>;
}

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  settings: null,
  isLoading: false,
  error: null,

  fetchSettings: async (force = false) => {
    const { settings, isLoading } = get();
    if (settings && !force) return; // Use cache if already loaded
    if (isLoading) return;

    set({ isLoading: true, error: null });
    try {
      const res = await api.get<CompanySettings>('/settings');
      set({ settings: res.data, isLoading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch settings';
      set({ error: message, isLoading: false });
    }
  },

  updateSettings: async (data) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api.put<{ message: string; settings: CompanySettings }>('/settings', data);
      set({ settings: res.data.settings, isLoading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update settings';
      set({ error: message, isLoading: false });
      throw err;
    }
  },
}));
