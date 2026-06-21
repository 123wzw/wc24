import { Request, Response } from 'express';
import { getGraphData, getSubgraph, getProjectStats, isMockMode } from '../services/neo4j.service.js';
import { filterGraphByActivity, filterGraphByCommits } from '../services/graphbuilder.service.js';
import type { GraphData, ApiResponse } from '../../src/types/index.js';

export async function getGraph(req: Request, res: Response) {
  try {
    const minActivity = parseFloat(req.query.minActivity as string) || 0;
    const minCommits = parseInt(req.query.minCommits as string) || 0;
    
    let graphData = await getGraphData();
    
    if (minActivity > 0) {
      graphData = filterGraphByActivity(graphData, minActivity);
    }
    if (minCommits > 0) {
      graphData = filterGraphByCommits(graphData, minCommits);
    }

    const response: ApiResponse<GraphData> = {
      success: true,
      data: {
        ...graphData,
        metadata: {
          ...graphData.metadata,
          projectName: isMockMode() ? 'Demo Project (Mock Data)' : graphData.metadata.projectName,
        },
      },
      timestamp: new Date().toISOString(),
    };

    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'GRAPH_FETCH_ERROR',
        message: error.message || 'Failed to fetch graph data',
      },
      timestamp: new Date().toISOString(),
    });
  }
}

export async function getSubgraphForDeveloper(req: Request, res: Response) {
  try {
    const { username } = req.params;
    const depth = parseInt(req.query.depth as string) || 2;

    const graphData = await getSubgraph(username, depth);

    if (graphData.nodes.length === 0) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'DEVELOPER_NOT_FOUND',
          message: `Developer "${username}" not found in graph`,
        },
        timestamp: new Date().toISOString(),
      });
    }

    const response: ApiResponse<GraphData> = {
      success: true,
      data: graphData,
      timestamp: new Date().toISOString(),
    };

    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'SUBGRAPH_FETCH_ERROR',
        message: error.message || 'Failed to fetch subgraph data',
      },
      timestamp: new Date().toISOString(),
    });
  }
}

export async function getStats(req: Request, res: Response) {
  try {
    const stats = await getProjectStats();

    const response: ApiResponse<typeof stats> = {
      success: true,
      data: {
        ...stats,
        projectName: isMockMode() ? 'Demo Project (Mock Data)' : stats.projectName,
      },
      timestamp: new Date().toISOString(),
    };

    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'STATS_FETCH_ERROR',
        message: error.message || 'Failed to fetch project stats',
      },
      timestamp: new Date().toISOString(),
    });
  }
}
