import type { Developer, Collaboration } from '../types/index.js';

export function getActivityColor(activityScore: number): string {
  if (activityScore >= 80) return '#ef4444';
  if (activityScore >= 60) return '#f97316';
  if (activityScore >= 40) return '#eab308';
  if (activityScore >= 20) return '#22c55e';
  return '#06b6d4';
}

export function getActivityGradient(activityScore: number): string {
  const colors = [
    { score: 0, start: '#0891b2', end: '#06b6d4' },
    { score: 20, start: '#16a34a', end: '#22c55e' },
    { score: 40, start: '#ca8a04', end: '#eab308' },
    { score: 60, start: '#ea580c', end: '#f97316' },
    { score: 80, start: '#dc2626', end: '#ef4444' },
  ];

  const range = colors.find((c, i) => 
    activityScore >= c.score && (i === colors.length - 1 || activityScore < colors[i + 1].score)
  ) || colors[0];

  return `url(#gradient-${range.score})`;
}

export function getNodeSize(commitCount: number, minSize = 8, maxSize = 40): number {
  const minCommits = 1;
  const maxCommits = 500;
  const logMin = Math.log(minCommits);
  const logMax = Math.log(maxCommits);
  const logCount = Math.log(Math.max(minCommits, Math.min(maxCommits, commitCount)));
  
  const normalized = (logCount - logMin) / (logMax - logMin);
  return minSize + normalized * (maxSize - minSize);
}

export function getRelationshipColor(type: Collaboration['type']): string {
  const colors = {
    REVIEW: '#8b5cf6',
    CO_AUTHOR: '#06b6d4',
    COMMENT: '#22c55e',
    MERGE: '#f97316',
  };
  return colors[type] || '#6b7280';
}

export function getRelationshipLabel(type: Collaboration['type']): string {
  const labels = {
    REVIEW: 'Code Review',
    CO_AUTHOR: 'Co-author',
    COMMENT: 'Discussion',
    MERGE: 'Merge',
  };
  return labels[type] || 'Collaboration';
}

export function getContributionTypeColor(type: string): string {
  const colors: Record<string, string> = {
    COMMIT: '#22c55e',
    PR: '#3b82f6',
    ISSUE: '#f97316',
    REVIEW: '#8b5cf6',
    COMMENT: '#06b6d4',
  };
  return colors[type] || '#6b7280';
}

export function getContributionTypeIcon(type: string): string {
  const icons: Record<string, string> = {
    COMMIT: 'commit',
    PR: 'git-pull-request',
    ISSUE: 'issue-opened',
    REVIEW: 'eye',
    COMMENT: 'comment',
  };
  return icons[type] || 'circle';
}

export function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatNumber(num: number): string {
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + 'k';
  }
  return num.toString();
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

  const maxConnections = Math.max(...Array.from(adjacencyMap.values()).map(s => s.size), 1);
  const maxCommits = Math.max(...developers.map(d => d.commitCount), 1);

  for (const dev of developers) {
    const connections = adjacencyMap.get(dev.username)?.size || 0;
    const normalizedConnections = connections / maxConnections;
    const normalizedCommits = dev.commitCount / maxCommits;
    const normalizedActivity = dev.activityScore / 100;
    
    const total = normalizedCommits * 0.4 + normalizedActivity * 0.3 + normalizedConnections * 0.3;
    scores.set(dev.username, total);
  }

  return scores;
}
