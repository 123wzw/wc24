import { Octokit } from '@octokit/rest';
import { graphql } from '@octokit/graphql';
import type { RepoConfig } from '../../src/types/index.js';
import { mockDevelopers, mockCollaborations, mockContributions } from '../data/mockData.js';

export interface GitHubIssue {
  id: string;
  number: number;
  title: string;
  state: string;
  createdAt: string;
  closedAt: string | null;
  author: {
    login: string;
    name?: string;
    avatarUrl: string;
  } | null;
  comments: Array<{
    author: { login: string; avatarUrl: string } | null;
    createdAt: string;
  }>;
}

export interface GitHubPR {
  id: string;
  number: number;
  title: string;
  state: string;
  additions: number;
  deletions: number;
  createdAt: string;
  mergedAt: string | null;
  author: {
    login: string;
    name?: string;
    avatarUrl: string;
  } | null;
  mergedBy: {
    login: string;
    name?: string;
    avatarUrl: string;
  } | null;
  reviews: Array<{
    id: string;
    author: { login: string; avatarUrl: string } | null;
    state: string;
    submittedAt: string;
  }>;
  commits: Array<{
    oid: string;
    message: string;
    additions: number;
    deletions: number;
    committedDate: string;
    author: { name: string; email: string; user?: { login: string; avatarUrl: string } } | null;
  }>;
}

export interface GitHubCommit {
  oid: string;
  message: string;
  additions: number;
  deletions: number;
  committedDate: string;
  author: {
    name: string;
    email: string;
    user?: {
      login: string;
      avatarUrl: string;
      name?: string;
    };
  } | null;
}

export interface FetchResult {
  issues: GitHubIssue[];
  pullRequests: GitHubPR[];
  commits: GitHubCommit[];
}

let octokit: Octokit | null = null;
let graphqlClient: typeof graphql | null = null;

export function initGitHubClient(token: string): void {
  if (!token) {
    console.warn('No GitHub token provided, using mock mode');
    return;
  }

  try {
    octokit = new Octokit({
      auth: token,
      userAgent: 'GitHub-Developer-Graph-Analyzer/1.0',
    });

    graphqlClient = graphql.defaults({
      headers: {
        authorization: `token ${token}`,
      },
    });

    console.log('GitHub client initialized');
  } catch (error) {
    console.error('Failed to initialize GitHub client:', error);
  }
}

export async function fetchAllData(
  config: RepoConfig,
  onProgress?: (phase: string, fetched: number, total?: number) => void
): Promise<FetchResult> {
  if (!octokit || !graphqlClient || !config.githubToken) {
    console.log('Using mock data for GitHub fetch');
    return getMockFetchResult();
  }

  const issues = await fetchIssues(config, onProgress);
  const pullRequests = await fetchPullRequests(config, onProgress);
  const commits = await fetchCommits(config, onProgress);

  return { issues, pullRequests, commits };
}

async function fetchIssues(
  config: RepoConfig,
  onProgress?: (phase: string, fetched: number, total?: number) => void
): Promise<GitHubIssue[]> {
  const issues: GitHubIssue[] = [];
  let cursor: string | null = null;
  let hasNextPage = true;
  const perPage = 100;

  while (hasNextPage) {
    try {
      const query = `
        query($owner: String!, $repo: String!, $perPage: Int!, $cursor: String) {
          repository(owner: $owner, name: $repo) {
            issues(first: $perPage, after: $cursor, orderBy: {field: CREATED_AT, direction: DESC}) {
              totalCount
              pageInfo { endCursor hasNextPage }
              nodes {
                id number title state createdAt closedAt
                author { login name avatarUrl }
                comments(first: 30) {
                  nodes {
                    author { login avatarUrl }
                    createdAt
                  }
                }
              }
            }
          }
        }
      `;

      const result: any = await graphqlClient!(query, {
        owner: config.owner,
        repo: config.repo,
        perPage,
        cursor,
      });

      const issueData = result.repository.issues;
      issues.push(...issueData.nodes);
      cursor = issueData.pageInfo.endCursor;
      hasNextPage = issueData.pageInfo.hasNextPage;

      onProgress?.('FETCHING_ISSUES', issues.length, issueData.totalCount);
      
      if (config.endDate && issues.length > 0) {
        const lastIssue = issues[issues.length - 1];
        if (new Date(lastIssue.createdAt) < new Date(config.endDate)) {
          break;
        }
      }
    } catch (error) {
      console.error('Error fetching issues:', error);
      break;
    }
  }

  return issues;
}

async function fetchPullRequests(
  config: RepoConfig,
  onProgress?: (phase: string, fetched: number, total?: number) => void
): Promise<GitHubPR[]> {
  const prs: GitHubPR[] = [];
  let cursor: string | null = null;
  let hasNextPage = true;
  const perPage = 50;

  while (hasNextPage) {
    try {
      const query = `
        query($owner: String!, $repo: String!, $perPage: Int!, $cursor: String) {
          repository(owner: $owner, name: $repo) {
            pullRequests(first: $perPage, after: $cursor, orderBy: {field: CREATED_AT, direction: DESC}) {
              totalCount
              pageInfo { endCursor hasNextPage }
              nodes {
                id number title state additions deletions createdAt mergedAt
                author { login name avatarUrl }
                mergedBy { login name avatarUrl }
                reviews(first: 20) {
                  nodes {
                    id
                    author { login avatarUrl }
                    state
                    submittedAt
                  }
                }
                commits(first: 20) {
                  nodes {
                    oid: id
                    message: messageHeadline
                    additions
                    deletions
                    committedDate: committedDate
                    author {
                      name
                      email
                      user { login avatarUrl name }
                    }
                  }
                }
              }
            }
          }
        }
      `;

      const result: any = await graphqlClient!(query, {
        owner: config.owner,
        repo: config.repo,
        perPage,
        cursor,
      });

      const prData = result.repository.pullRequests;
      prs.push(...prData.nodes);
      cursor = prData.pageInfo.endCursor;
      hasNextPage = prData.pageInfo.hasNextPage;

      onProgress?.('FETCHING_PRS', prs.length, prData.totalCount);
      
      if (config.endDate && prs.length > 0) {
        const lastPR = prs[prs.length - 1];
        if (new Date(lastPR.createdAt) < new Date(config.endDate)) {
          break;
        }
      }
    } catch (error) {
      console.error('Error fetching PRs:', error);
      break;
    }
  }

  return prs;
}

async function fetchCommits(
  config: RepoConfig,
  onProgress?: (phase: string, fetched: number, total?: number) => void
): Promise<GitHubCommit[]> {
  const commits: GitHubCommit[] = [];
  const branch = config.includeBranches[0] || 'main';
  
  try {
    const result = await octokit!.repos.listCommits({
      owner: config.owner,
      repo: config.repo,
      sha: branch,
      per_page: 100,
      until: config.endDate,
      since: config.startDate,
    });

    for (const commit of result.data) {
      commits.push({
        oid: commit.sha,
        message: commit.commit.message,
        additions: (commit.stats?.additions) || 0,
        deletions: (commit.stats?.deletions) || 0,
        committedDate: commit.commit.committer?.date || new Date().toISOString(),
        author: commit.author ? {
          name: commit.commit.author?.name || '',
          email: commit.commit.author?.email || '',
          user: {
            login: commit.author.login,
            avatarUrl: commit.author.avatar_url,
            name: commit.author.name || undefined,
          },
        } : null,
      });

      onProgress?.('FETCHING_COMMITS', commits.length, result.data.length);
    }
  } catch (error) {
    console.error('Error fetching commits:', error);
  }

  return commits;
}

function getMockFetchResult(): FetchResult {
  const issues: GitHubIssue[] = [];
  const prs: GitHubPR[] = [];
  const commits: GitHubCommit[] = [];

  for (let i = 0; i < 50; i++) {
    const dev = mockDevelopers[Math.floor(Math.random() * mockDevelopers.length)];
    const date = new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000);
    
    issues.push({
      id: `issue-${i}`,
      number: 1000 + i,
      title: mockContributions.find(c => c.type === 'ISSUE')?.title || 'Issue',
      state: Math.random() > 0.3 ? 'closed' : 'open',
      createdAt: date.toISOString(),
      closedAt: Math.random() > 0.3 ? new Date(date.getTime() + Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString() : null,
      author: {
        login: dev.username,
        name: dev.name,
        avatarUrl: dev.avatarUrl,
      },
      comments: [],
    });
  }

  for (let i = 0; i < 80; i++) {
    const authorDev = mockDevelopers[Math.floor(Math.random() * mockDevelopers.length)];
    const reviewerDev = mockDevelopers[Math.floor(Math.random() * mockDevelopers.length)];
    const date = new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000);
    
    prs.push({
      id: `pr-${i}`,
      number: 500 + i,
      title: mockContributions.find(c => c.type === 'PR')?.title || 'Pull Request',
      state: Math.random() > 0.2 ? 'merged' : 'open',
      additions: Math.floor(Math.random() * 500),
      deletions: Math.floor(Math.random() * 200),
      createdAt: date.toISOString(),
      mergedAt: Math.random() > 0.2 ? new Date(date.getTime() + Math.random() * 3 * 24 * 60 * 60 * 1000).toISOString() : null,
      author: {
        login: authorDev.username,
        name: authorDev.name,
        avatarUrl: authorDev.avatarUrl,
      },
      mergedBy: Math.random() > 0.2 ? {
        login: reviewerDev.username,
        name: reviewerDev.name,
        avatarUrl: reviewerDev.avatarUrl,
      } : null,
      reviews: [
        {
          id: `review-${i}`,
          author: {
            login: reviewerDev.username,
            avatarUrl: reviewerDev.avatarUrl,
          },
          state: 'APPROVED',
          submittedAt: new Date(date.getTime() + Math.random() * 2 * 24 * 60 * 60 * 1000).toISOString(),
        },
      ],
      commits: [],
    });
  }

  for (let i = 0; i < 200; i++) {
    const dev = mockDevelopers[Math.floor(Math.random() * mockDevelopers.length)];
    const date = new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000);
    
    commits.push({
      oid: `commit-${i}-${Math.random().toString(36).substr(2, 7)}`,
      message: mockContributions.find(c => c.type === 'COMMIT')?.title || 'Commit',
      additions: Math.floor(Math.random() * 100),
      deletions: Math.floor(Math.random() * 50),
      committedDate: date.toISOString(),
      author: {
        name: dev.name,
        email: `${dev.username}@example.com`,
        user: {
          login: dev.username,
          avatarUrl: dev.avatarUrl,
          name: dev.name,
        },
      },
    });
  }

  return { issues, pullRequests: prs, commits };
}

export function hasGitHubToken(config: RepoConfig): boolean {
  return !!config.githubToken;
}
