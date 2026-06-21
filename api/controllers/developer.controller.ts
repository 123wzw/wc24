import { Request, Response } from 'express';
import { 
  getDeveloperDetail, 
  getDeveloperHistory, 
  getTopDevelopers,
  searchDevelopers,
} from '../services/neo4j.service.js';
import type { ApiResponse, DeveloperDetail, Contribution, SearchResult, Developer } from '../../src/types/index.js';

export async function getDeveloper(req: Request, res: Response) {
  try {
    const { username } = req.params;
    const developer = await getDeveloperDetail(username);

    if (!developer) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'DEVELOPER_NOT_FOUND',
          message: `Developer "${username}" not found`,
        },
        timestamp: new Date().toISOString(),
      });
    }

    const response: ApiResponse<DeveloperDetail> = {
      success: true,
      data: developer,
      timestamp: new Date().toISOString(),
    };

    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'DEVELOPER_FETCH_ERROR',
        message: error.message || 'Failed to fetch developer details',
      },
      timestamp: new Date().toISOString(),
    });
  }
}

export async function getDeveloperContributions(req: Request, res: Response) {
  try {
    const { username } = req.params;
    const limit = parseInt(req.query.limit as string) || 100;
    const offset = parseInt(req.query.offset as string) || 0;

    const contributions = await getDeveloperHistory(username, limit);
    const paginated = contributions.slice(offset, offset + limit);

    const response: ApiResponse<{ contributions: Contribution[]; total: number }> = {
      success: true,
      data: {
        contributions: paginated,
        total: contributions.length,
      },
      timestamp: new Date().toISOString(),
    };

    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'CONTRIBUTIONS_FETCH_ERROR',
        message: error.message || 'Failed to fetch developer contributions',
      },
      timestamp: new Date().toISOString(),
    });
  }
}

export async function getTopDevs(req: Request, res: Response) {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const developers = await getTopDevelopers(limit);

    const response: ApiResponse<Developer[]> = {
      success: true,
      data: developers,
      timestamp: new Date().toISOString(),
    };

    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'TOP_DEVELOPERS_FETCH_ERROR',
        message: error.message || 'Failed to fetch top developers',
      },
      timestamp: new Date().toISOString(),
    });
  }
}

export async function searchDevs(req: Request, res: Response) {
  try {
    const q = req.query.q as string;
    const limit = parseInt(req.query.limit as string) || 20;

    if (!q || q.trim().length === 0) {
      return res.json({
        success: true,
        data: [],
        timestamp: new Date().toISOString(),
      });
    }

    const developers = await searchDevelopers(q.trim(), limit);
    const results: SearchResult[] = developers.map(d => ({
      id: d.id,
      username: d.username,
      name: d.name,
      avatarUrl: d.avatarUrl,
      activityScore: d.activityScore,
      commitCount: d.commitCount,
      codeStyleScore: d.codeStyleScore,
      friendlinessScore: d.friendlinessScore,
      aiTags: d.aiTags,
    }));

    const response: ApiResponse<SearchResult[]> = {
      success: true,
      data: results,
      timestamp: new Date().toISOString(),
    };

    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'SEARCH_ERROR',
        message: error.message || 'Failed to search developers',
      },
      timestamp: new Date().toISOString(),
    });
  }
}

export async function listDevelopers(req: Request, res: Response) {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const perPage = parseInt(req.query.perPage as string) || 20;
    const sortBy = (req.query.sortBy as string) || 'commitCount';
    const sortDir = (req.query.sortDir as string) || 'desc';

    const allDevs = await getTopDevelopers(1000);
    const sorted = [...allDevs].sort((a, b) => {
      const aVal = a[sortBy as keyof typeof a] as number;
      const bVal = b[sortBy as keyof typeof b] as number;
      return sortDir === 'desc' ? bVal - aVal : aVal - bVal;
    });

    const total = sorted.length;
    const paginated = sorted.slice((page - 1) * perPage, page * perPage);

    const response: ApiResponse<{ developers: Developer[]; total: number; page: number; perPage: number }> = {
      success: true,
      data: {
        developers: paginated,
        total,
        page,
        perPage,
      },
      timestamp: new Date().toISOString(),
    };

    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'DEVELOPERS_LIST_ERROR',
        message: error.message || 'Failed to list developers',
      },
      timestamp: new Date().toISOString(),
    });
  }
}
