import { create } from 'zustand';
import type { AppSettings, AIProvider } from '../../shared/types';

interface SettingsState {
  settings: AppSettings | null;
  isLoading: boolean;

  loadSettings: () => Promise<void>;
  updateSettings: (data: Partial<AppSettings>) => void;
  addProvider: (provider: AIProvider) => void;
  updateProvider: (id: string, data: Partial<AIProvider>) => void;
  removeProvider: (id: string) => void;
  setActiveProvider: (id: string) => void;
}

function syncToBackend(settings: AppSettings) {
  window.electronAPI.setSettings(settings).catch((e) => {
    console.error('Failed to save settings:', e);
  });
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: null,
  isLoading: false,

  loadSettings: async () => {
    set({ isLoading: true });
    try {
      const settings = await window.electronAPI.getSettings();
      set({ settings, isLoading: false });
    } catch (e) {
      console.error('Failed to load settings:', e);
      set({ isLoading: false });
    }
  },

  updateSettings: (data) => {
    const { settings } = get();
    if (!settings) return;
    const merged = { ...settings, ...data };
    set({ settings: merged });
    syncToBackend(merged);
  },

  addProvider: (provider) => {
    const { settings } = get();
    if (!settings) return;
    const merged = { ...settings, providers: [...settings.providers, provider] };
    set({ settings: merged });
    syncToBackend(merged);
  },

  updateProvider: (id, data) => {
    const { settings } = get();
    if (!settings) return;
    const providers = settings.providers.map((p) =>
      p.id === id ? { ...p, ...data } : p
    );
    const merged = { ...settings, providers };
    set({ settings: merged });
    syncToBackend(merged);
  },

  removeProvider: (id) => {
    const { settings } = get();
    if (!settings) return;
    if (settings.providers.length <= 1) return;
    const providers = settings.providers.filter((p) => p.id !== id);
    const activeProviderId =
      settings.activeProviderId === id ? providers[0]?.id || 'default' : settings.activeProviderId;
    const merged = { ...settings, providers, activeProviderId };
    set({ settings: merged });
    syncToBackend(merged);
  },

  setActiveProvider: (id) => {
    const { settings } = get();
    if (!settings) return;
    const merged = { ...settings, activeProviderId: id };
    set({ settings: merged });
    syncToBackend(merged);
  },
}));
