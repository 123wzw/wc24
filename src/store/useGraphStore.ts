import { create } from 'zustand';
import type { Developer, GraphData, ProjectStats, Collaboration } from '../types/index.js';
import api from '../services/api.js';

interface GraphStore {
  graphData: GraphData | null;
  stats: ProjectStats | null;
  topDevelopers: Developer[];
  selectedDeveloper: Developer | null;
  isLoading: boolean;
  error: string | null;
  searchQuery: string;
  filters: {
    minActivity: number;
    minCommits: number;
  };
  isSearchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  setSearchQuery: (query: string) => void;
  setFilters: (filters: Partial<GraphStore['filters']>) => void;
  setSelectedDeveloper: (dev: Developer | null) => void;
  fetchStats: () => Promise<void>;
  fetchGraph: () => Promise<void>;
  fetchTopDevelopers: () => Promise<void>;
  clearSelectedDeveloper: () => void;
}

export const useGraphStore = create<GraphStore>((set, get) => ({
  graphData: null,
  stats: null,
  topDevelopers: [],
  selectedDeveloper: null,
  isLoading: false,
  error: null,
  searchQuery: '',
  filters: {
    minActivity: 0,
    minCommits: 0,
  },
  isSearchOpen: false,

  setSearchOpen: (open) => set({ isSearchOpen: open }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setFilters: (newFilters) => 
    set((state) => ({ filters: { ...state.filters, ...newFilters } })),
  setSelectedDeveloper: (dev) => set({ selectedDeveloper: dev }),
  clearSelectedDeveloper: () => set({ selectedDeveloper: null }),

  fetchStats: async () => {
    try {
      set({ isLoading: true, error: null });
      const stats = await api.getStats();
      set({ stats, isLoading: false });
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  fetchGraph: async () => {
    try {
      set({ isLoading: true, error: null });
      const { filters } = get();
      const graphData = await api.getGraph(filters.minActivity, filters.minCommits);
      set({ graphData, isLoading: false });
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  fetchTopDevelopers: async () => {
    try {
      set({ isLoading: true, error: null });
      const developers = await api.getTopDevelopers(10);
      set({ topDevelopers: developers, isLoading: false });
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },
}));

export default useGraphStore;
