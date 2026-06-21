import neo4j, { Driver, Session, Record } from 'neo4j-driver';
import config from '../config/index.js';
import type { Developer, Collaboration, Contribution, GraphData, ProjectStats, DeveloperDetail } from '../../src/types/index.js';
import { mockDevelopers, mockCollaborations, mockContributions } from '../data/mockData.js';

let driver: Driver | null = null;
let useMockMode = false;

export async function initNeo4j(): Promise<void> {
  try {
    driver = neo4j.driver(
      config.neo4j.uri,
      neo4j.auth.basic(config.neo4j.user, config.neo4j.password),
      {
        maxConnectionLifetime: 3 * 60 * 60 * 1000,
        maxConnectionPoolSize: 50,
      }
    );
    await driver.verifyConnectivity();
    console.log('Neo4j connected successfully');
    await createConstraintsAndIndexes();
    useMockMode = false;
  } catch (error) {
    console.warn('Neo4j connection failed, falling back to mock mode:', error);
    useMockMode = true;
  }
}

export async function closeNeo4j(): Promise<void> {
  if (driver) {
    await driver.close();
    driver = null;
  }
}

async function createConstraintsAndIndexes(): Promise<void> {
  if (!driver) return;
  const session = driver.session();
  try {
    const queries = [
      'CREATE CONSTRAINT developer_id_unique IF NOT EXISTS FOR (d:Developer) REQUIRE d.id IS UNIQUE',
      'CREATE CONSTRAINT developer_username_unique IF NOT EXISTS FOR (d:Developer) REQUIRE d.username IS UNIQUE',
      'CREATE INDEX developer_activity IF NOT EXISTS FOR (d:Developer) ON (d.activityScore)',
      'CREATE INDEX developer_commits IF NOT EXISTS FOR (d:Developer) ON (d.commitCount)',
      'CREATE INDEX developer_username_lower IF NOT EXISTS FOR (d:Developer) ON (toLower(d.username))',
      'CREATE INDEX collaboration_type IF NOT EXISTS FOR ()-[r:COLLABORATED]-() ON (r.type)',
    ];
    for (const query of queries) {
      await session.run(query);
    }
  } finally {
    await session.close();
  }
}

const BATCH_SIZE = 500;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

async function runWithRetry<T>(fn: () => Promise<T>, operation: string): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      console.warn(`Neo4j operation "${operation}" failed (attempt ${attempt + 1}/${MAX_RETRIES}):`, error);
      if (attempt < MAX_RETRIES - 1) {
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS * Math.pow(2, attempt)));
      }
    }
  }
  throw lastError;
}

function chunkArray<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

function getSession(): Session | null {
  return driver?.session() || null;
}

function mapToDeveloper(record: Record): Developer {
  const d = record.get('d');
  return {
    id: d.id,
    username: d.username,
    name: d.name || d.username,
    avatarUrl: d.avatarUrl,
    githubUrl: d.githubUrl,
    commitCount: d.commitCount?.toNumber?.() || d.commitCount || 0,
    prCount: d.prCount?.toNumber?.() || d.prCount || 0,
    issueCount: d.issueCount?.toNumber?.() || d.issueCount || 0,
    reviewCount: d.reviewCount?.toNumber?.() || d.reviewCount || 0,
    activityScore: d.activityScore || 0,
    codeStyleScore: d.codeStyleScore ?? 50,
    friendlinessScore: d.friendlinessScore ?? 50,
    aiTags: d.aiTags ?? [],
    aiSummary: d.aiSummary ?? '',
    firstContributionAt: d.firstContributionAt,
    lastContributionAt: d.lastContributionAt,
  };
}

function mapToCollaboration(record: Record): Collaboration {
  const r = record.get('r');
  const source = record.get('source');
  const target = record.get('target');
  return {
    id: r.id || `${source.username}-${target.username}-${r.type}`,
    source: source.username,
    target: target.username,
    type: r.type,
    weight: r.weight?.toNumber?.() || r.weight || 1,
    count: r.count?.toNumber?.() || r.count || 1,
    lastInteractionAt: r.lastInteractionAt,
  };
}

export async function saveDevelopers(developers: Developer[]): Promise<void> {
  if (useMockMode || !driver) return;

  const batches = chunkArray(developers, BATCH_SIZE);
  for (let batchIdx = 0; batchIdx < batches.length; batchIdx++) {
    const batch = batches[batchIdx];
    await runWithRetry(async () => {
      const session = driver!.session();
      try {
        const tx = session.beginTransaction();
        try {
          await tx.run(
            `UNWIND $batch AS dev
             MERGE (d:Developer {id: dev.id})
             SET d.username = dev.username,
                 d.name = dev.name,
                 d.avatarUrl = dev.avatarUrl,
                 d.githubUrl = dev.githubUrl,
                 d.commitCount = dev.commitCount,
                 d.prCount = dev.prCount,
                 d.issueCount = dev.issueCount,
                 d.reviewCount = dev.reviewCount,
                 d.activityScore = dev.activityScore,
                 d.codeStyleScore = dev.codeStyleScore,
                 d.friendlinessScore = dev.friendlinessScore,
                 d.aiTags = dev.aiTags,
                 d.aiSummary = dev.aiSummary,
                 d.firstContributionAt = dev.firstContributionAt,
                 d.lastContributionAt = dev.lastContributionAt,
                 d.updatedAt = datetime()`,
            { batch }
          );
          await tx.commit();
        } catch (error) {
          await tx.rollback();
          throw error;
        }
      } finally {
        await session.close();
      }
    }, `saveDevelopers batch ${batchIdx + 1}/${batches.length}`);
    
    if (batchIdx < batches.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
}

export async function saveCollaborations(collaborations: Collaboration[]): Promise<void> {
  if (useMockMode || !driver) return;

  const prepared = collaborations.map(collab => ({
    source: typeof collab.source === 'string' ? collab.source : collab.source.username,
    target: typeof collab.target === 'string' ? collab.target : collab.target.username,
    type: collab.type,
    weight: collab.weight,
    count: collab.count,
    lastInteractionAt: collab.lastInteractionAt,
  }));

  const batches = chunkArray(prepared, BATCH_SIZE);
  for (let batchIdx = 0; batchIdx < batches.length; batchIdx++) {
    const batch = batches[batchIdx];
    await runWithRetry(async () => {
      const session = driver!.session();
      try {
        const tx = session.beginTransaction();
        try {
          await tx.run(
            `UNWIND $batch AS collab
             MATCH (a:Developer {username: collab.source})
             MATCH (b:Developer {username: collab.target})
             MERGE (a)-[r:COLLABORATED {type: collab.type}]->(b)
             SET r.weight = collab.weight,
                 r.count = collab.count,
                 r.lastInteractionAt = collab.lastInteractionAt,
                 r.updatedAt = datetime()`,
            { batch }
          );
          await tx.commit();
        } catch (error) {
          await tx.rollback();
          throw error;
        }
      } finally {
        await session.close();
      }
    }, `saveCollaborations batch ${batchIdx + 1}/${batches.length}`);

    if (batchIdx < batches.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
}

export async function getGraphData(): Promise<GraphData> {
  if (useMockMode) {
    return {
      nodes: mockDevelopers,
      links: mockCollaborations,
      metadata: {
        projectName: 'mock-project/react',
        lastSyncAt: new Date().toISOString(),
        totalDevelopers: mockDevelopers.length,
        totalRelations: mockCollaborations.length,
      },
    };
  }

  const session = getSession();
  if (!session) {
    return { nodes: [], links: [], metadata: { projectName: '', lastSyncAt: '', totalDevelopers: 0, totalRelations: 0 } };
  }

  try {
    const nodeResult = await session.run('MATCH (d:Developer) RETURN d');
    const linkResult = await session.run(
      'MATCH (a:Developer)-[r:COLLABORATED]->(b:Developer) RETURN a as source, b as target, r'
    );

    const nodes = nodeResult.records.map(mapToDeveloper);
    const links = linkResult.records.map(mapToCollaboration);

    return {
      nodes,
      links,
      metadata: {
        projectName: 'developer-graph',
        lastSyncAt: new Date().toISOString(),
        totalDevelopers: nodes.length,
        totalRelations: links.length,
      },
    };
  } finally {
    await session.close();
  }
}

export async function getSubgraph(username: string, depth = 2): Promise<GraphData> {
  if (useMockMode) {
    const related = new Set<string>();
    related.add(username);
    
    for (let i = 0; i < depth; i++) {
      const current = new Set(related);
      for (const collab of mockCollaborations) {
        const source = typeof collab.source === 'string' ? collab.source : collab.source.username;
        const target = typeof collab.target === 'string' ? collab.target : collab.target.username;
        if (current.has(source)) related.add(target);
        if (current.has(target)) related.add(source);
      }
    }

    const nodes = mockDevelopers.filter(d => related.has(d.username));
    const links = mockCollaborations.filter(c => {
      const source = typeof c.source === 'string' ? c.source : c.source.username;
      const target = typeof c.target === 'string' ? c.target : c.target.username;
      return related.has(source) && related.has(target);
    });

    return {
      nodes,
      links,
      metadata: {
        projectName: `subgraph-${username}`,
        lastSyncAt: new Date().toISOString(),
        totalDevelopers: nodes.length,
        totalRelations: links.length,
      },
    };
  }

  const session = getSession();
  if (!session) {
    return { nodes: [], links: [], metadata: { projectName: '', lastSyncAt: '', totalDevelopers: 0, totalRelations: 0 } };
  }

  try {
    const result = await session.run(
      `MATCH path = (center:Developer {username: $username})-[r:COLLABORATED*..${depth}]->(d:Developer)
       WITH DISTINCT nodes(path) AS nodes, relationships(path) AS rels
       UNWIND nodes AS n
       WITH DISTINCT n
       MATCH (a)-[r2:COLLABORATED]->(b)
       WHERE a.username IN COLLECT(DISTINCT n.username) 
         AND b.username IN COLLECT(DISTINCT n.username)
       RETURN DISTINCT a, b, r2`,
      { username }
    );

    const nodesMap = new Map<string, Developer>();
    const links: Collaboration[] = [];

    for (const record of result.records) {
      const a = mapToDeveloper({ get: () => record.get('a') } as any);
      const b = mapToDeveloper({ get: () => record.get('b') } as any);
      const collab = mapToCollaboration(record);
      
      nodesMap.set(a.username, a);
      nodesMap.set(b.username, b);
      links.push(collab);
    }

    return {
      nodes: Array.from(nodesMap.values()),
      links,
      metadata: {
        projectName: `subgraph-${username}`,
        lastSyncAt: new Date().toISOString(),
        totalDevelopers: nodesMap.size,
        totalRelations: links.length,
      },
    };
  } finally {
    await session.close();
  }
}

export async function getDeveloperDetail(username: string): Promise<DeveloperDetail | null> {
  const lowerUsername = username.toLowerCase();
  if (useMockMode) {
    const dev = mockDevelopers.find(d => d.username.toLowerCase() === lowerUsername);
    if (!dev) return null;

    const collaborators: any[] = [];
    for (const collab of mockCollaborations) {
      const source = typeof collab.source === 'string' ? collab.source : collab.source.username;
      const target = typeof collab.target === 'string' ? collab.target : collab.target.username;
      const sourceLower = source.toLowerCase();
      const targetLower = target.toLowerCase();
      
      if (sourceLower === lowerUsername) {
        const targetDev = mockDevelopers.find(d => d.username.toLowerCase() === targetLower);
        if (targetDev) {
          collaborators.push({
            username: targetDev.username,
            name: targetDev.name,
            avatarUrl: targetDev.avatarUrl,
            collaborationCount: collab.count,
            relationshipType: collab.type,
          });
        }
      }
      if (targetLower === lowerUsername) {
        const sourceDev = mockDevelopers.find(d => d.username.toLowerCase() === sourceLower);
        if (sourceDev) {
          collaborators.push({
            username: sourceDev.username,
            name: sourceDev.name,
            avatarUrl: sourceDev.avatarUrl,
            collaborationCount: collab.count,
            relationshipType: collab.type,
          });
        }
      }
    }

    const contributions = mockContributions.filter(c => c.repository.includes(username) || Math.random() > 0.7);
    const monthlyMap = new Map<string, any>();
    
    for (let i = 11; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      monthlyMap.set(key, {
        month: key,
        commits: Math.floor(Math.random() * 50),
        prs: Math.floor(Math.random() * 20),
        issues: Math.floor(Math.random() * 15),
        reviews: Math.floor(Math.random() * 25),
      });
    }

    const isGoldContributor = dev.codeStyleScore >= 80 && dev.friendlinessScore >= 75;
    const isColdContributor = dev.friendlinessScore < 30;

    return {
      ...dev,
      isGoldContributor,
      isColdContributor,
      topCollaborators: collaborators.sort((a, b) => b.collaborationCount - a.collaborationCount).slice(0, 10),
      contributions: contributions.slice(0, 50),
      monthlyContributions: Array.from(monthlyMap.values()),
    };
  }

  const session = getSession();
  if (!session) return null;

  try {
    const result = await session.run(
      `MATCH (d:Developer)
       WHERE toLower(d.username) = toLower($username)
       OPTIONAL MATCH (d)-[r:COLLABORATED]-(c:Developer)
       RETURN d, COLLECT(DISTINCT {c: c, r: r}) as collaborators`,
      { username }
    );

    if (result.records.length === 0) return null;

    const dev = mapToDeveloper(result.records[0]);
    const collaboratorsData = result.records[0].get('collaborators') || [];
    
    const topCollaborators = collaboratorsData
      .map((item: any) => ({
        username: item.c.username,
        name: item.c.name || item.c.username,
        avatarUrl: item.c.avatarUrl,
        collaborationCount: item.r.count?.toNumber?.() || item.r.count || 1,
        relationshipType: item.r.type,
      }))
      .sort((a: any, b: any) => b.collaborationCount - a.collaborationCount)
      .slice(0, 10);

    const contributions: Contribution[] = [];
    const monthlyContributions: any[] = [];
    const isGoldContributor = dev.codeStyleScore >= 80 && dev.friendlinessScore >= 75;
    const isColdContributor = dev.friendlinessScore < 30;

    return {
      ...dev,
      isGoldContributor,
      isColdContributor,
      topCollaborators,
      contributions,
      monthlyContributions,
    };
  } finally {
    await session.close();
  }
}

export async function getDeveloperHistory(username: string, limit = 100): Promise<Contribution[]> {
  if (useMockMode) {
    return mockContributions
      .filter(() => Math.random() > 0.5)
      .slice(0, limit)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  return mockContributions.slice(0, limit);
}

export async function getTopDevelopers(limit = 10): Promise<Developer[]> {
  if (useMockMode) {
    return [...mockDevelopers]
      .sort((a, b) => b.commitCount - a.commitCount)
      .slice(0, limit);
  }

  const session = getSession();
  if (!session) return [];

  try {
    const result = await session.run(
      'MATCH (d:Developer) RETURN d ORDER BY d.commitCount DESC LIMIT $limit',
      { limit }
    );
    return result.records.map(mapToDeveloper);
  } finally {
    await session.close();
  }
}

export async function searchDevelopers(query: string, limit = 20): Promise<Developer[]> {
  if (useMockMode) {
    const q = query.toLowerCase();
    return mockDevelopers
      .filter(d => 
        d.username.toLowerCase().includes(q) || 
        (d.name && d.name.toLowerCase().includes(q))
      )
      .slice(0, limit);
  }

  const session = getSession();
  if (!session) return [];

  try {
    const result = await session.run(
      `MATCH (d:Developer)
       WHERE toLower(d.username) CONTAINS toLower($query)
          OR toLower(COALESCE(d.name, '')) CONTAINS toLower($query)
       RETURN d
       ORDER BY d.activityScore DESC
       LIMIT $limit`,
      { query, limit }
    );
    return result.records.map(mapToDeveloper);
  } finally {
    await session.close();
  }
}

export async function getProjectStats(): Promise<ProjectStats> {
  if (useMockMode) {
    return {
      totalDevelopers: mockDevelopers.length,
      totalCommits: mockDevelopers.reduce((sum, d) => sum + d.commitCount, 0),
      totalPRs: mockDevelopers.reduce((sum, d) => sum + d.prCount, 0),
      totalIssues: mockDevelopers.reduce((sum, d) => sum + d.issueCount, 0),
      totalReviews: mockDevelopers.reduce((sum, d) => sum + d.reviewCount, 0),
      totalRelations: mockCollaborations.length,
      lastSyncAt: new Date().toISOString(),
      projectName: 'mock-project/react',
      goldContributors: mockDevelopers.filter(d => d.codeStyleScore >= 80 && d.friendlinessScore >= 75).length,
      coldContributors: mockDevelopers.filter(d => d.friendlinessScore < 30).length,
    };
  }

  const session = getSession();
  if (!session) {
    return {
      totalDevelopers: 0, totalCommits: 0, totalPRs: 0,
      totalIssues: 0, totalReviews: 0, totalRelations: 0,
      lastSyncAt: '', projectName: '',
      goldContributors: 0, coldContributors: 0,
    };
  }

  try {
    const result = await session.run(`
      MATCH (d:Developer)
      OPTIONAL MATCH ()-[r:COLLABORATED]->()
      RETURN
        COUNT(DISTINCT d) as devCount,
        SUM(d.commitCount) as commits,
        SUM(d.prCount) as prs,
        SUM(d.issueCount) as issues,
        SUM(d.reviewCount) as reviews,
        COUNT(DISTINCT r) as relations,
        COUNT(DISTINCT CASE WHEN d.codeStyleScore >= 80 AND d.friendlinessScore >= 75 THEN d END) as goldCount,
        COUNT(DISTINCT CASE WHEN d.friendlinessScore < 30 THEN d END) as coldCount
    `);

    const record = result.records[0];
    return {
      totalDevelopers: record.get('devCount')?.toNumber?.() || 0,
      totalCommits: record.get('commits')?.toNumber?.() || 0,
      totalPRs: record.get('prs')?.toNumber?.() || 0,
      totalIssues: record.get('issues')?.toNumber?.() || 0,
      totalReviews: record.get('reviews')?.toNumber?.() || 0,
      totalRelations: record.get('relations')?.toNumber?.() || 0,
      lastSyncAt: new Date().toISOString(),
      projectName: 'developer-graph',
      goldContributors: record.get('goldCount')?.toNumber?.() || 0,
      coldContributors: record.get('coldCount')?.toNumber?.() || 0,
    };
  } finally {
    await session.close();
  }
}

export async function clearAllData(): Promise<void> {
  if (useMockMode || !driver) return;
  const session = getSession();
  if (!session) return;

  try {
    await session.run('MATCH (n) DETACH DELETE n');
  } finally {
    await session.close();
  }
}

export function isMockMode(): boolean {
  return useMockMode;
}
