import type { Developer, Collaboration, GraphData, SyncStatus } from '../../src/types/index.js';
import { cleanData, buildDevelopers, buildCollaborations } from './dataclean.service.js';
import { fetchAllData, initGitHubClient, type FetchResult } from './github.service.js';
import { saveDevelopers, saveCollaborations, clearAllData } from './neo4j.service.js';
import { getRepoConfig, createSyncStatus, updateSyncStatus } from './config.service.js';

export interface BuildResult {
  success: boolean;
  developers: Developer[];
  collaborations: Collaboration[];
  error?: string;
}

export async function buildGraphFromGitHub(
  onProgress?: (status: SyncStatus) => void
): Promise<BuildResult> {
  const syncStatus = createSyncStatus();
  
  try {
    const config = getRepoConfig();
    if (!config) {
      throw new Error('No repository configuration found');
    }

    updateSyncStatus(syncStatus.id, {
      status: 'RUNNING',
      phase: 'FETCHING_ISSUES',
      message: 'Initializing GitHub client...',
      progress: 5,
    });
    onProgress?.(updateSyncStatus(syncStatus.id, {}));

    initGitHubClient(config.githubToken);

    const progressCallback = (phase: string, fetched: number, total?: number) => {
      const progressMap: Record<string, { start: number; end: number }> = {
        FETCHING_ISSUES: { start: 5, end: 25 },
        FETCHING_PRS: { start: 25, end: 50 },
        FETCHING_COMMITS: { start: 50, end: 70 },
      };
      
      const range = progressMap[phase];
      if (range) {
        const phaseProgress = total ? (fetched / total) * 100 : Math.min(100, fetched / 10);
        const overallProgress = range.start + (phaseProgress / 100) * (range.end - range.start);
        
        const messageMap: Record<string, string> = {
          FETCHING_ISSUES: `Fetching issues: ${fetched}${total ? `/${total}` : ''}`,
          FETCHING_PRS: `Fetching pull requests: ${fetched}${total ? `/${total}` : ''}`,
          FETCHING_COMMITS: `Fetching commits: ${fetched}${total ? `/${total}` : ''}`,
        };

        updateSyncStatus(syncStatus.id, {
          phase: phase as any,
          message: messageMap[phase],
          progress: overallProgress,
          fetchedIssues: phase === 'FETCHING_ISSUES' ? fetched : undefined,
          fetchedPRs: phase === 'FETCHING_PRS' ? fetched : undefined,
          fetchedCommits: phase === 'FETCHING_COMMITS' ? fetched : undefined,
        });
        onProgress?.(updateSyncStatus(syncStatus.id, {}));
      }
    };

    const fetchResult = await fetchAllData(config, progressCallback);

    updateSyncStatus(syncStatus.id, {
      phase: 'PROCESSING',
      message: 'Cleaning and processing data...',
      progress: 75,
    });
    onProgress?.(updateSyncStatus(syncStatus.id, {}));

    const cleanedData = cleanData(fetchResult);
    const developers = buildDevelopers(cleanedData);
    const collaborations = buildCollaborations(cleanedData);

    updateSyncStatus(syncStatus.id, {
      phase: 'SAVING',
      message: 'Saving to Neo4j database...',
      progress: 90,
      processedDevelopers: developers.length,
    });
    onProgress?.(updateSyncStatus(syncStatus.id, {}));

    await saveDevelopers(developers);
    await saveCollaborations(collaborations);

    updateSyncStatus(syncStatus.id, {
      status: 'COMPLETED',
      message: 'Graph build completed successfully',
      progress: 100,
    });
    onProgress?.(updateSyncStatus(syncStatus.id, {}));

    return {
      success: true,
      developers,
      collaborations,
    };
  } catch (error: any) {
    updateSyncStatus(syncStatus.id, {
      status: 'ERROR',
      message: error.message || 'An error occurred',
    });
    onProgress?.(updateSyncStatus(syncStatus.id, {}));

    return {
      success: false,
      developers: [],
      collaborations: [],
      error: error.message,
    };
  }
}

export async function buildGraphFromMockData(): Promise<BuildResult> {
  try {
    const mockFetchResult: FetchResult = await import('../data/mockData.js').then(() => {
      return {
        issues: [],
        pullRequests: [],
        commits: [],
      };
    });

    const cleanedData = cleanData(mockFetchResult);
    const developers = buildDevelopers(cleanedData);
    const collaborations = buildCollaborations(cleanedData);

    await saveDevelopers(developers);
    await saveCollaborations(collaborations);

    return {
      success: true,
      developers,
      collaborations,
    };
  } catch (error: any) {
    return {
      success: false,
      developers: [],
      collaborations: [],
      error: error.message,
    };
  }
}

export function getGraphStats(developers: Developer[], collaborations: Collaboration[]): GraphData['metadata'] {
  return {
    projectName: 'developer-graph',
    lastSyncAt: new Date().toISOString(),
    totalDevelopers: developers.length,
    totalRelations: collaborations.length,
  };
}

export function filterGraphByActivity(
  graphData: GraphData,
  minActivity: number,
  maxActivity: number = 100
): GraphData {
  const filteredNodes = graphData.nodes.filter(
    d => d.activityScore >= minActivity && d.activityScore <= maxActivity
  );
  const activeUsernames = new Set(filteredNodes.map(d => d.username));
  
  const filteredLinks = graphData.links.filter(link => {
    const source = typeof link.source === 'string' ? link.source : link.source.username;
    const target = typeof link.target === 'string' ? link.target : link.target.username;
    return activeUsernames.has(source) && activeUsernames.has(target);
  });

  return {
    ...graphData,
    nodes: filteredNodes,
    links: filteredLinks,
    metadata: {
      ...graphData.metadata,
      totalDevelopers: filteredNodes.length,
      totalRelations: filteredLinks.length,
    },
  };
}

export function filterGraphByCommits(
  graphData: GraphData,
  minCommits: number
): GraphData {
  const filteredNodes = graphData.nodes.filter(d => d.commitCount >= minCommits);
  const activeUsernames = new Set(filteredNodes.map(d => d.username));
  
  const filteredLinks = graphData.links.filter(link => {
    const source = typeof link.source === 'string' ? link.source : link.source.username;
    const target = typeof link.target === 'string' ? link.target : link.target.username;
    return activeUsernames.has(source) && activeUsernames.has(target);
  });

  return {
    ...graphData,
    nodes: filteredNodes,
    links: filteredLinks,
    metadata: {
      ...graphData.metadata,
      totalDevelopers: filteredNodes.length,
      totalRelations: filteredLinks.length,
    },
  };
}

export function filterGraphByDate(
  graphData: GraphData,
  startDate: Date,
  endDate: Date
): GraphData {
  const filteredNodes = graphData.nodes.filter(d => {
    const lastContribution = new Date(d.lastContributionAt);
    return lastContribution >= startDate && lastContribution <= endDate;
  });
  const activeUsernames = new Set(filteredNodes.map(d => d.username));
  
  const filteredLinks = graphData.links.filter(link => {
    const source = typeof link.source === 'string' ? link.source : link.source.username;
    const target = typeof link.target === 'string' ? link.target : link.target.username;
    const lastInteraction = new Date(link.lastInteractionAt);
    return (
      activeUsernames.has(source) && 
      activeUsernames.has(target) &&
      lastInteraction >= startDate &&
      lastInteraction <= endDate
    );
  });

  return {
    ...graphData,
    nodes: filteredNodes,
    links: filteredLinks,
    metadata: {
      ...graphData.metadata,
      totalDevelopers: filteredNodes.length,
      totalRelations: filteredLinks.length,
    },
  };
}

export function getCentralityScores(developers: Developer[], collaborations: Collaboration[]): Map<string, number> {
  const scores = new Map<string, number>();
  const adjacencyMap = new Map<string, Set<string>>();

  for (const dev of developers) {
    adjacencyMap.set(dev.username, new Set());
    scores.set(dev.username, 0);
  }

  for (const collab of collaborations) {
    const source = typeof collab.source === 'string' ? collab.source : collab.source.username;
    const target = typeof collab.target === 'string' ? collab.target : collab.target.username;
    adjacencyMap.get(source)?.add(target);
    adjacencyMap.get(target)?.add(source);
  }

  for (const dev of developers) {
    const connections = adjacencyMap.get(dev.username)?.size || 0;
    const commitScore = Math.log10(dev.commitCount + 1) * 10;
    const activityScore = dev.activityScore * 0.5;
    const connectionScore = connections * 2;
    
    const total = commitScore + activityScore + connectionScore;
    scores.set(dev.username, total);
  }

  return scores;
}
