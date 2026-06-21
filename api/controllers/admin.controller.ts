import { Request, Response } from 'express';
import { saveRepoConfig, getRepoConfig, getLatestSyncStatus } from '../services/config.service.js';
import { buildGraphFromGitHub } from '../services/graphbuilder.service.js';
import { clearAllData, isMockMode, saveDevelopers, getGraphData } from '../services/neo4j.service.js';
import {
  getAIConfig,
  setAIConfig,
  analyzeAllDevelopers,
  applyAIAnalysisToDevelopers,
} from '../services/ai.service.js';
import type { ApiResponse, SyncStatus, RepoConfig, AIConfig } from '../../src/types/index.js';

let currentSyncTask: { status: SyncStatus; cancelRequested: boolean } | null = null;

export async function getConfig(req: Request, res: Response) {
  try {
    const config = getRepoConfig();
    if (!config) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'CONFIG_NOT_FOUND',
          message: 'No repository configuration found',
        },
        timestamp: new Date().toISOString(),
      });
    }

    const sanitizedConfig: Omit<RepoConfig, 'githubToken'> & { hasToken: boolean } = {
      id: config.id,
      owner: config.owner,
      repo: config.repo,
      hasToken: !!config.githubToken,
      startDate: config.startDate,
      endDate: config.endDate,
      includeBranches: config.includeBranches,
      createdAt: config.createdAt,
      updatedAt: config.updatedAt,
    };

    const response: ApiResponse<typeof sanitizedConfig> = {
      success: true,
      data: sanitizedConfig,
      timestamp: new Date().toISOString(),
    };

    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'CONFIG_FETCH_ERROR',
        message: error.message || 'Failed to fetch configuration',
      },
      timestamp: new Date().toISOString(),
    });
  }
}

export async function updateConfig(req: Request, res: Response) {
  try {
    const { owner, repo, githubToken, startDate, endDate, includeBranches } = req.body;

    if (!owner || !repo) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Owner and repo are required',
        },
        timestamp: new Date().toISOString(),
      });
    }

    const config = saveRepoConfig({
      owner: owner.trim(),
      repo: repo.trim(),
      githubToken: githubToken || '',
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      includeBranches: includeBranches || ['main'],
    });

    const sanitizedConfig: Omit<RepoConfig, 'githubToken'> & { hasToken: boolean } = {
      id: config.id,
      owner: config.owner,
      repo: config.repo,
      hasToken: !!config.githubToken,
      startDate: config.startDate,
      endDate: config.endDate,
      includeBranches: config.includeBranches,
      createdAt: config.createdAt,
      updatedAt: config.updatedAt,
    };

    const response: ApiResponse<typeof sanitizedConfig> = {
      success: true,
      data: sanitizedConfig,
      timestamp: new Date().toISOString(),
    };

    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'CONFIG_SAVE_ERROR',
        message: error.message || 'Failed to save configuration',
      },
      timestamp: new Date().toISOString(),
    });
  }
}

export async function startSync(req: Request, res: Response) {
  try {
    if (currentSyncTask?.status.status === 'RUNNING') {
      return res.status(409).json({
        success: false,
        error: {
          code: 'SYNC_IN_PROGRESS',
          message: 'A sync task is already in progress',
        },
        timestamp: new Date().toISOString(),
      });
    }

    const config = getRepoConfig();
    if (!config) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'NO_CONFIG',
          message: 'Please configure the repository first',
        },
        timestamp: new Date().toISOString(),
      });
    }

    res.json({
      success: true,
      data: {
        message: isMockMode() ? 'Sync started (using mock data)' : 'Sync started',
        syncId: currentSyncTask?.status.id,
      },
      timestamp: new Date().toISOString(),
    });

    const progressCallback = (status: SyncStatus) => {
      if (currentSyncTask) {
        currentSyncTask.status = status;
      }
    };

    currentSyncTask = {
      status: getLatestSyncStatus() || {
        id: 'sync-pending',
        status: 'IDLE',
        progress: 0,
        phase: 'FETCHING_ISSUES',
        message: 'Starting...',
        fetchedIssues: 0,
        fetchedPRs: 0,
        fetchedCommits: 0,
        processedDevelopers: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      cancelRequested: false,
    };

    await buildGraphFromGitHub(progressCallback);
  } catch (error: any) {
    console.error('Sync error:', error);
  }
}

export async function getSyncStatus(req: Request, res: Response) {
  try {
    const latestStatus = currentSyncTask?.status || getLatestSyncStatus();
    
    const response: ApiResponse<{ status: SyncStatus | null; isMockMode: boolean }> = {
      success: true,
      data: {
        status: latestStatus,
        isMockMode: isMockMode(),
      },
      timestamp: new Date().toISOString(),
    };

    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'SYNC_STATUS_ERROR',
        message: error.message || 'Failed to get sync status',
      },
      timestamp: new Date().toISOString(),
    });
  }
}

export async function cancelSync(req: Request, res: Response) {
  try {
    if (currentSyncTask) {
      currentSyncTask.cancelRequested = true;
    }

    const response: ApiResponse<{ message: string }> = {
      success: true,
      data: {
        message: 'Sync cancellation requested',
      },
      timestamp: new Date().toISOString(),
    };

    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'SYNC_CANCEL_ERROR',
        message: error.message || 'Failed to cancel sync',
      },
      timestamp: new Date().toISOString(),
    });
  }
}

export async function clearData(req: Request, res: Response) {
  try {
    await clearAllData();

    const response: ApiResponse<{ message: string }> = {
      success: true,
      data: {
        message: 'All graph data cleared',
      },
      timestamp: new Date().toISOString(),
    };

    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'CLEAR_ERROR',
        message: error.message || 'Failed to clear data',
      },
      timestamp: new Date().toISOString(),
    });
  }
}

export async function getAICtrl(req: Request, res: Response) {
  try {
    const config = getAIConfig();
    const sanitized: AIConfig = {
      ...config,
      apiKey: config.apiKey ? (config.apiKey.slice(0, 6) + '••••••••') : '',
    };
    const response: ApiResponse<AIConfig> = {
      success: true,
      data: sanitized,
      timestamp: new Date().toISOString(),
    };
    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: 'AI_CONFIG_ERROR', message: error.message || 'Failed to fetch AI config' },
      timestamp: new Date().toISOString(),
    });
  }
}

export async function updateAICtrl(req: Request, res: Response) {
  try {
    const current = getAIConfig();
    const updated = setAIConfig({
      ...current,
      ...req.body,
    });
    const sanitized: AIConfig = {
      ...updated,
      apiKey: updated.apiKey ? (updated.apiKey.slice(0, 6) + '••••••••') : '',
    };
    const response: ApiResponse<AIConfig> = {
      success: true,
      data: sanitized,
      timestamp: new Date().toISOString(),
    };
    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: 'AI_CONFIG_SAVE_ERROR', message: error.message || 'Failed to save AI config' },
      timestamp: new Date().toISOString(),
    });
  }
}

export async function runAIAnalysisCtrl(req: Request, res: Response) {
  try {
    if (isMockMode()) {
      return res.json({
        success: true,
        data: { message: 'Mock mode uses deterministic rule engine automatically', analyzedCount: 0 },
        timestamp: new Date().toISOString(),
      });
    }

    const graph = await getGraphData();
    const devs = graph.nodes;

    const results = await analyzeAllDevelopers(devs, () => {});
    const updatedDevs = applyAIAnalysisToDevelopers(devs, results);
    await saveDevelopers(updatedDevs);

    const response: ApiResponse<{ message: string; analyzedCount: number }> = {
      success: true,
      data: {
        message: `Successfully analyzed ${updatedDevs.length} developers`,
        analyzedCount: updatedDevs.length,
      },
      timestamp: new Date().toISOString(),
    };
    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: { code: 'AI_ANALYSIS_ERROR', message: error.message || 'AI analysis failed' },
      timestamp: new Date().toISOString(),
    });
  }
}
