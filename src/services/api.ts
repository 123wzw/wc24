import type {
  Developer,
  DeveloperDetail,
  GraphData,
  ProjectStats,
  SearchResult,
  Contribution,
  SyncStatus,
  ApiResponse,
  AIConfig
} from '../types/index.js';

const API_BASE = '/api';

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
    },
    ...options,
  });

  const data: ApiResponse<T> = await response.json();
  
  if (!data.success) {
    throw new Error(data.error?.message || 'Request failed');
  }
  
  return data.data as T;
}

export const api = {
  getStats: (): Promise<ProjectStats> => 
    request<ProjectStats>('/graph/stats'),

  getGraph: (minActivity?: number, minCommits?: number): Promise<GraphData> => {
    const params = new URLSearchParams();
    if (minActivity) params.append('minActivity', minActivity.toString());
    if (minCommits) params.append('minCommits', minCommits.toString());
    const query = params.toString() ? `?${params.toString()}` : '';
    return request<GraphData>(`/graph${query}`);
  },

  getSubgraph: (username: string, depth = 2): Promise<GraphData> =>
    request<GraphData>(`/graph/subgraph/${username}?depth=${depth}`),

  getTopDevelopers: (limit = 10): Promise<Developer[]> =>
    request<Developer[]>(`/developers/top?limit=${limit}`),

  searchDevelopers: (query: string, limit = 20): Promise<SearchResult[]> =>
    request<SearchResult[]>(`/developers/search?q=${encodeURIComponent(query)}&limit=${limit}`),

  getDeveloperDetail: (username: string): Promise<DeveloperDetail> =>
    request<DeveloperDetail>(`/developers/${username}`),

  getDeveloperContributions: (username: string, limit = 100, offset = 0): Promise<{ contributions: Contribution[]; total: number }> =>
    request<{ contributions: Contribution[]; total: number }>(
      `/developers/${username}/history?limit=${limit}&offset=${offset}`
    ),

  listDevelopers: (page = 1, perPage = 20, sortBy = 'commitCount', sortDir = 'desc'): Promise<{ developers: Developer[]; total: number; page: number; perPage: number }> =>
    request<{ developers: Developer[]; total: number; page: number; perPage: number }>(
      `/developers?page=${page}&perPage=${perPage}&sortBy=${sortBy}&sortDir=${sortDir}`
    ),

  getRepoConfig: (): Promise<any> =>
    request<any>('/admin/repo/config'),

  updateRepoConfig: (config: any): Promise<any> =>
    request<any>('/admin/repo/config', {
      method: 'POST',
      body: JSON.stringify(config),
    }),

  startSync: (): Promise<{ message: string; syncId: string }> =>
    request<{ message: string; syncId: string }>('/admin/sync/start', {
      method: 'POST',
    }),

  getSyncStatus: (): Promise<{ status: SyncStatus | null; isMockMode: boolean }> =>
    request<{ status: SyncStatus | null; isMockMode: boolean }>('/admin/sync/status'),

  cancelSync: (): Promise<{ message: string }> =>
    request<{ message: string }>('/admin/sync/cancel', {
      method: 'POST',
    }),

  clearData: (): Promise<{ message: string }> =>
    request<{ message: string }>('/admin/data/clear', {
      method: 'DELETE',
    }),

  getAIConfig: (): Promise<AIConfig> =>
    request<AIConfig>('/admin/ai/config'),

  updateAIConfig: (config: Partial<AIConfig>): Promise<AIConfig> =>
    request<AIConfig>('/admin/ai/config', {
      method: 'POST',
      body: JSON.stringify(config),
    }),

  runAIAnalysis: (): Promise<{ message: string; analyzedCount: number }> =>
    request<{ message: string; analyzedCount: number }>('/admin/ai/analyze', {
      method: 'POST',
    }),
};

export default api;
