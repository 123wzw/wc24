export interface Developer {
  id: string;
  username: string;
  name: string;
  avatarUrl: string;
  githubUrl: string;
  commitCount: number;
  prCount: number;
  issueCount: number;
  reviewCount: number;
  activityScore: number;
  codeStyleScore: number;
  friendlinessScore: number;
  aiTags: string[];
  aiSummary: string;
  firstContributionAt: string;
  lastContributionAt: string;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  fx?: number | null;
  fy?: number | null;
}

export interface Collaboration {
  id: string;
  source: string | Developer;
  target: string | Developer;
  type: 'REVIEW' | 'CO_AUTHOR' | 'COMMENT' | 'MERGE';
  weight: number;
  count: number;
  lastInteractionAt: string;
}

export interface GraphData {
  nodes: Developer[];
  links: Collaboration[];
  metadata: {
    projectName: string;
    lastSyncAt: string;
    totalDevelopers: number;
    totalRelations: number;
  };
}

export interface Contribution {
  id: string;
  type: 'COMMIT' | 'PR' | 'ISSUE' | 'REVIEW' | 'COMMENT';
  title: string;
  url: string;
  createdAt: string;
  repository: string;
  additions?: number;
  deletions?: number;
  state?: string;
}

export interface SyncStatus {
  id: string;
  status: 'IDLE' | 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'ERROR';
  progress: number;
  phase: 'FETCHING_ISSUES' | 'FETCHING_PRS' | 'FETCHING_COMMITS' | 'PROCESSING' | 'SAVING';
  message: string;
  fetchedIssues: number;
  fetchedPRs: number;
  fetchedCommits: number;
  processedDevelopers: number;
  createdAt: string;
  updatedAt: string;
}

export interface RepoConfig {
  id: string;
  owner: string;
  repo: string;
  githubToken: string;
  startDate?: string;
  endDate?: string;
  includeBranches: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ProjectStats {
  totalDevelopers: number;
  totalCommits: number;
  totalPRs: number;
  totalIssues: number;
  totalReviews: number;
  totalRelations: number;
  lastSyncAt: string;
  projectName: string;
  goldContributors?: number;
  coldContributors?: number;
}

export interface AIConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  enabled: boolean;
  temperature: number;
  maxTokens: number;
}

export interface AIAnalysisResult {
  username: string;
  codeStyleScore: number;
  friendlinessScore: number;
  aiTags: string[];
  aiSummary: string;
  analyzedAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  timestamp: string;
}

export interface DeveloperDetail extends Developer {
  topCollaborators: Array<{
    username: string;
    name: string;
    avatarUrl: string;
    collaborationCount: number;
    relationshipType: string;
  }>;
  contributions: Contribution[];
  monthlyContributions: Array<{
    month: string;
    commits: number;
    prs: number;
    issues: number;
    reviews: number;
  }>;
  isGoldContributor: boolean;
  isColdContributor: boolean;
}

export interface SearchResult {
  id: string;
  username: string;
  name: string;
  avatarUrl: string;
  activityScore: number;
  commitCount: number;
  codeStyleScore?: number;
  friendlinessScore?: number;
  aiTags?: string[];
}
