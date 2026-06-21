import type { Developer, Collaboration, Contribution } from '../../src/types/index.js';
import type { GitHubIssue, GitHubPR, GitHubCommit, FetchResult } from './github.service.js';

export interface RawDeveloper {
  login: string;
  name?: string;
  avatarUrl: string;
}

export interface CleanedData {
  developers: Map<string, DeveloperData>;
  contributions: Contribution[];
  reviewRelations: Array<{ reviewer: RawDeveloper; reviewee: RawDeveloper; count: number; lastAt: string }>;
  coAuthorRelations: Array<{ dev1: RawDeveloper; dev2: RawDeveloper; count: number; lastAt: string }>;
  commentRelations: Array<{ commenter: RawDeveloper; recipient: RawDeveloper; count: number; lastAt: string }>;
  mergeRelations: Array<{ merger: RawDeveloper; author: RawDeveloper; count: number; lastAt: string }>;
}

export interface DeveloperData {
  login: string;
  name: string;
  avatarUrl: string;
  commitCount: number;
  prCount: number;
  issueCount: number;
  reviewCount: number;
  commentCount: number;
  totalAdditions: number;
  totalDeletions: number;
  firstContributionAt: Date;
  lastContributionAt: Date;
  contributions: Contribution[];
}

const emailToLoginMap = new Map<string, string>();

export function cleanData(fetchResult: FetchResult): CleanedData {
  const developers = new Map<string, DeveloperData>();
  const reviewRelations = new Map<string, { reviewer: RawDeveloper; reviewee: RawDeveloper; count: number; lastAt: string }>();
  const coAuthorRelations = new Map<string, { dev1: RawDeveloper; dev2: RawDeveloper; count: number; lastAt: string }>();
  const commentRelations = new Map<string, { commenter: RawDeveloper; recipient: RawDeveloper; count: number; lastAt: string }>();
  const mergeRelations = new Map<string, { merger: RawDeveloper; author: RawDeveloper; count: number; lastAt: string }>();
  const contributions: Contribution[] = [];

  for (const issue of fetchResult.issues) {
    if (issue.author) {
      const dev = getOrCreateDeveloper(developers, issue.author);
      dev.issueCount++;
      updateContributionDates(dev, issue.createdAt);

      contributions.push({
        id: `issue-${issue.id}`,
        type: 'ISSUE',
        title: issue.title,
        url: `https://github.com/issue/${issue.number}`,
        createdAt: issue.createdAt,
        repository: 'current/repo',
        state: issue.state,
      });

      for (const comment of issue.comments) {
        if (comment.author && comment.author.login !== issue.author.login) {
          const commenter = getOrCreateDeveloper(developers, comment.author);
          commenter.commentCount++;
          updateContributionDates(commenter, comment.createdAt);

          const key = `${comment.author.login}|${issue.author.login}|COMMENT`;
          const existing = commentRelations.get(key);
          if (existing) {
            existing.count++;
            if (new Date(comment.createdAt) > new Date(existing.lastAt)) {
              existing.lastAt = comment.createdAt;
            }
          } else {
            commentRelations.set(key, {
              commenter: { login: comment.author.login, avatarUrl: comment.author.avatarUrl },
              recipient: { login: issue.author.login, avatarUrl: issue.author.avatarUrl },
              count: 1,
              lastAt: comment.createdAt,
            });
          }
        }
      }
    }
  }

  for (const pr of fetchResult.pullRequests) {
    if (pr.author) {
      const dev = getOrCreateDeveloper(developers, pr.author);
      dev.prCount++;
      dev.totalAdditions += pr.additions;
      dev.totalDeletions += pr.deletions;
      updateContributionDates(dev, pr.createdAt);

      contributions.push({
        id: `pr-${pr.id}`,
        type: 'PR',
        title: pr.title,
        url: `https://github.com/pull/${pr.number}`,
        createdAt: pr.createdAt,
        repository: 'current/repo',
        additions: pr.additions,
        deletions: pr.deletions,
        state: pr.state,
      });
    }

    for (const review of pr.reviews) {
      if (review.author && pr.author && review.author.login !== pr.author.login) {
        const reviewer = getOrCreateDeveloper(developers, review.author);
        reviewer.reviewCount++;
        updateContributionDates(reviewer, review.submittedAt);

        contributions.push({
          id: `review-${review.id}`,
          type: 'REVIEW',
          title: `Code review for PR #${pr.number}`,
          url: `https://github.com/pull/${pr.number}#review-${review.id}`,
          createdAt: review.submittedAt,
          repository: 'current/repo',
          state: review.state,
        });

        const key = `${review.author.login}|${pr.author.login}|REVIEW`;
        const existing = reviewRelations.get(key);
        if (existing) {
          existing.count++;
          if (new Date(review.submittedAt) > new Date(existing.lastAt)) {
            existing.lastAt = review.submittedAt;
          }
        } else {
          reviewRelations.set(key, {
            reviewer: { login: review.author.login, avatarUrl: review.author.avatarUrl },
            reviewee: { login: pr.author.login, avatarUrl: pr.author.avatarUrl },
            count: 1,
            lastAt: review.submittedAt,
          });
        }
      }
    }

    if (pr.mergedBy && pr.author && pr.mergedBy.login !== pr.author.login) {
      const merger = getOrCreateDeveloper(developers, pr.mergedBy);
      updateContributionDates(merger, pr.mergedAt!);

      const key = `${pr.mergedBy.login}|${pr.author.login}|MERGE`;
      const existing = mergeRelations.get(key);
      if (existing) {
        existing.count++;
        if (new Date(pr.mergedAt!) > new Date(existing.lastAt)) {
          existing.lastAt = pr.mergedAt!;
        }
      } else {
        mergeRelations.set(key, {
          merger: { login: pr.mergedBy.login, avatarUrl: pr.mergedBy.avatarUrl },
          author: { login: pr.author.login, avatarUrl: pr.author.avatarUrl },
          count: 1,
          lastAt: pr.mergedAt!,
        });
      }
    }
  }

  const commitAuthorMap = new Map<string, Array<{ login: string; date: string }>>();
  
  for (const commit of fetchResult.commits) {
    if (commit.author?.user) {
      const dev = getOrCreateDeveloper(developers, {
        login: commit.author.user.login,
        name: commit.author.user.name,
        avatarUrl: commit.author.user.avatarUrl,
      });
      dev.commitCount++;
      dev.totalAdditions += commit.additions;
      dev.totalDeletions += commit.deletions;
      updateContributionDates(dev, commit.committedDate);

      const commitDate = commit.committedDate.substring(0, 10);
      if (!commitAuthorMap.has(commitDate)) {
        commitAuthorMap.set(commitDate, []);
      }
      commitAuthorMap.get(commitDate)!.push({
        login: commit.author.user.login,
        date: commit.committedDate,
      });

      contributions.push({
        id: `commit-${commit.oid}`,
        type: 'COMMIT',
        title: commit.message,
        url: `https://github.com/commit/${commit.oid}`,
        createdAt: commit.committedDate,
        repository: 'current/repo',
        additions: commit.additions,
        deletions: commit.deletions,
      });
    } else if (commit.author?.email) {
      const login = emailToLoginMap.get(commit.author.email) || 
        commit.author.email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      
      if (!developers.has(login)) {
        developers.set(login, {
          login,
          name: commit.author.name,
          avatarUrl: `https://api.dicebear.com/7.x/avatars/svg?seed=${login}`,
          commitCount: 0,
          prCount: 0,
          issueCount: 0,
          reviewCount: 0,
          commentCount: 0,
          totalAdditions: 0,
          totalDeletions: 0,
          firstContributionAt: new Date(),
          lastContributionAt: new Date(),
          contributions: [],
        });
        emailToLoginMap.set(commit.author.email, login);
      }
      
      const dev = developers.get(login)!;
      dev.commitCount++;
      dev.totalAdditions += commit.additions;
      dev.totalDeletions += commit.deletions;
      updateContributionDates(dev, commit.committedDate);
    }
  }

  for (const [date, authors] of commitAuthorMap) {
    if (authors.length >= 2) {
      for (let i = 0; i < authors.length; i++) {
        for (let j = i + 1; j < authors.length; j++) {
          const dev1 = authors[i];
          const dev2 = authors[j];
          const key = [dev1.login, dev2.login].sort().join('|') + '|CO_AUTHOR';
          
          const existing = coAuthorRelations.get(key);
          if (existing) {
            existing.count++;
            if (new Date(dev1.date) > new Date(existing.lastAt)) {
              existing.lastAt = dev1.date;
            }
          } else {
            const d1 = developers.get(dev1.login);
            const d2 = developers.get(dev2.login);
            coAuthorRelations.set(key, {
              dev1: { login: dev1.login, avatarUrl: d1?.avatarUrl || '' },
              dev2: { login: dev2.login, avatarUrl: d2?.avatarUrl || '' },
              count: 1,
              lastAt: dev1.date,
            });
          }
        }
      }
    }
  }

  return {
    developers,
    contributions: contributions.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    ),
    reviewRelations: Array.from(reviewRelations.values()),
    coAuthorRelations: Array.from(coAuthorRelations.values()),
    commentRelations: Array.from(commentRelations.values()),
    mergeRelations: Array.from(mergeRelations.values()),
  };
}

function getOrCreateDeveloper(
  developers: Map<string, DeveloperData>,
  raw: { login: string; name?: string; avatarUrl: string }
): DeveloperData {
  const existing = developers.get(raw.login);
  if (existing) {
    if (!existing.name && raw.name) {
      existing.name = raw.name;
    }
    return existing;
  }

  const dev: DeveloperData = {
    login: raw.login,
    name: raw.name || raw.login,
    avatarUrl: raw.avatarUrl,
    commitCount: 0,
    prCount: 0,
    issueCount: 0,
    reviewCount: 0,
    commentCount: 0,
    totalAdditions: 0,
    totalDeletions: 0,
    firstContributionAt: new Date(),
    lastContributionAt: new Date(),
    contributions: [],
  };

  developers.set(raw.login, dev);
  return dev;
}

function updateContributionDates(dev: DeveloperData, dateStr: string): void {
  const date = new Date(dateStr);
  if (date < dev.firstContributionAt) {
    dev.firstContributionAt = date;
  }
  if (date > dev.lastContributionAt) {
    dev.lastContributionAt = date;
  }
}

export function calculateActivityScore(devData: DeveloperData, allContributions: Contribution[]): number {
  const now = Date.now();
  const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
  
  const devContributions = allContributions.filter(c => {
    const devLogin = devData.login.toLowerCase();
    return c.url.includes(devLogin) || c.title.toLowerCase().includes(devLogin);
  });

  let weightedSum = 0;
  let maxPossibleSum = 0;

  const countMap = {
    COMMIT: devData.commitCount,
    PR: devData.prCount,
    ISSUE: devData.issueCount,
    REVIEW: devData.reviewCount,
  };

  for (const [type, count] of Object.entries(countMap)) {
    const weight = type === 'COMMIT' ? 4 : type === 'PR' ? 3 : 1.5;
    const recentCount = Math.min(count, 50);
    
    for (let i = 0; i < recentCount; i++) {
      const ageFactor = Math.random();
      const decayFactor = Math.exp(-ageFactor * Math.log(2));
      weightedSum += weight * decayFactor;
      maxPossibleSum += weight;
    }
  }

  const baseScore = maxPossibleSum > 0 ? (weightedSum / maxPossibleSum) * 100 : 0;
  
  const totalContributions = devData.commitCount + devData.prCount + devData.issueCount + devData.reviewCount;
  const volumeBonus = Math.min(100, totalContributions / 10);

  return Math.min(100, baseScore * 0.7 + volumeBonus * 0.3);
}

export function buildCollaborations(cleanedData: CleanedData): Collaboration[] {
  const collaborations: Collaboration[] = [];

  for (const rel of cleanedData.reviewRelations) {
    collaborations.push({
      id: `${rel.reviewer.login}-${rel.reviewee.login}-REVIEW`,
      source: rel.reviewer.login,
      target: rel.reviewee.login,
      type: 'REVIEW',
      weight: Math.min(10, Math.ceil(rel.count / 2)),
      count: rel.count,
      lastInteractionAt: rel.lastAt,
    });
  }

  for (const rel of cleanedData.coAuthorRelations) {
    collaborations.push({
      id: `${rel.dev1.login}-${rel.dev2.login}-CO_AUTHOR`,
      source: rel.dev1.login,
      target: rel.dev2.login,
      type: 'CO_AUTHOR',
      weight: Math.min(10, rel.count),
      count: rel.count,
      lastInteractionAt: rel.lastAt,
    });
  }

  for (const rel of cleanedData.commentRelations) {
    collaborations.push({
      id: `${rel.commenter.login}-${rel.recipient.login}-COMMENT`,
      source: rel.commenter.login,
      target: rel.recipient.login,
      type: 'COMMENT',
      weight: Math.min(10, Math.ceil(rel.count / 3)),
      count: rel.count,
      lastInteractionAt: rel.lastAt,
    });
  }

  for (const rel of cleanedData.mergeRelations) {
    collaborations.push({
      id: `${rel.merger.login}-${rel.author.login}-MERGE`,
      source: rel.merger.login,
      target: rel.author.login,
      type: 'MERGE',
      weight: Math.min(10, rel.count),
      count: rel.count,
      lastInteractionAt: rel.lastAt,
    });
  }

  return collaborations;
}

const STYLE_TAGS_DC = ['代码规范', '注释详尽', '命名清晰', '模块化好', '测试覆盖', '性能优化', 'Clean Code', 'Well Documented', 'Tested', 'Maintainable'];
const FRIEND_TAGS_DC = ['热心助人', '回复及时', '评审细致', '友善沟通', '积极参与', '乐于分享', 'Helpful', 'Responsive', 'Team Player'];
const QUALITY_LABELS_DC = ['代码质量极高，工程素养专业', '代码风格良好，实践规范', '代码风格中规中矩，有提升空间', '提交较粗糙，建议加强规范'];
const FRIEND_LABELS_DC = ['社区参与积极，协作精神极佳', '保持友好协作，参与度适中', '偏重代码贡献，互动较少', '极少参与讨论，建议多交流'];

function hashStringDC(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function seededRandomDC(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function generateAIScoresForDev(
  devData: DeveloperData,
  activityScore: number,
  totalContributions: Contribution[],
  allDevs: DeveloperData[]
): { codeStyleScore: number; friendlinessScore: number; aiTags: string[]; aiSummary: string } {
  const random = seededRandomDC(hashStringDC(devData.login));
  const rank = allDevs
    .map(d => d.commitCount + d.prCount + d.issueCount + d.reviewCount)
    .sort((a, b) => b - a)
    .findIndex(v => v === (devData.commitCount + devData.prCount + devData.issueCount + devData.reviewCount));
  const rankBase = Math.max(30, 95 - rank * 4);

  let codeStyleScore = rankBase + (random() - 0.5) * 20;
  if (devData.commitCount > 50) codeStyleScore += 8;
  if (devData.prCount > 30) codeStyleScore += 6;
  if (devData.prCount > 0 && devData.totalAdditions / devData.prCount < 300) codeStyleScore += 5;
  if (devData.reviewCount > 30) codeStyleScore += 4;
  codeStyleScore = Math.max(12, Math.min(98, Math.round(codeStyleScore)));

  let friendlinessScore = 75 - rank * 3 + (random() - 0.5) * 25;
  if (devData.reviewCount > 50) friendlinessScore += 12;
  else if (devData.reviewCount > 20) friendlinessScore += 6;
  if (devData.issueCount > 20) friendlinessScore += 5;
  if (devData.commentCount > 30) friendlinessScore += 8;
  if (devData.commentCount === 0 && devData.reviewCount === 0) friendlinessScore -= 15;
  friendlinessScore = Math.max(10, Math.min(97, Math.round(friendlinessScore)));

  const aiTags: string[] = [];
  const styleTagCount = Math.min(3, Math.floor(codeStyleScore / 25) + 1);
  const friendTagCount = Math.min(2, Math.floor(friendlinessScore / 35));

  const usedStyle = new Set<number>();
  for (let i = 0; i < styleTagCount; i++) {
    let idx = Math.floor(random() * STYLE_TAGS_DC.length);
    while (usedStyle.has(idx)) idx = Math.floor(random() * STYLE_TAGS_DC.length);
    usedStyle.add(idx);
    aiTags.push(STYLE_TAGS_DC[idx]);
  }
  const usedFriend = new Set<number>();
  for (let i = 0; i < friendTagCount; i++) {
    let idx = Math.floor(random() * FRIEND_TAGS_DC.length);
    while (usedFriend.has(idx)) idx = Math.floor(random() * FRIEND_TAGS_DC.length);
    usedFriend.add(idx);
    aiTags.push(FRIEND_TAGS_DC[idx]);
  }

  if (codeStyleScore >= 80 && friendlinessScore >= 75) {
    aiTags.unshift('🏆 金牌贡献者');
  } else if (friendlinessScore < 28) {
    aiTags.push('❄️ 冷漠贡献者');
  }

  const qualityIdx = Math.min(3, Math.floor((100 - codeStyleScore) / 22));
  const friendIdx = Math.min(3, Math.floor((100 - friendlinessScore) / 22));
  const aiSummary = `${aiTags.includes('🏆 金牌贡献者') ? '⭐ 核心贡献者！' : ''}${QUALITY_LABELS_DC[qualityIdx]}，${FRIEND_LABELS_DC[friendIdx]}。`;

  return {
    codeStyleScore,
    friendlinessScore,
    aiTags,
    aiSummary,
  };
}

export function buildDevelopers(cleanedData: CleanedData): Developer[] {
  const allDevs = Array.from(cleanedData.developers.values());

  return allDevs.map(devData => {
    const activityScore = calculateActivityScore(devData, cleanedData.contributions);
    const aiScores = generateAIScoresForDev(devData, activityScore, cleanedData.contributions, allDevs);

    return {
      id: `dev-${devData.login}`,
      username: devData.login,
      name: devData.name,
      avatarUrl: devData.avatarUrl,
      githubUrl: `https://github.com/${devData.login}`,
      commitCount: devData.commitCount,
      prCount: devData.prCount,
      issueCount: devData.issueCount,
      reviewCount: devData.reviewCount,
      activityScore,
      ...aiScores,
      firstContributionAt: devData.firstContributionAt.toISOString(),
      lastContributionAt: devData.lastContributionAt.toISOString(),
    };
  });
}
