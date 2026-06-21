import type { Developer, Collaboration, Contribution } from '../../src/types/index.js';

const developerNames = [
  { username: 'alicechen', name: 'Alice Chen', commits: 342, prs: 156, issues: 89, reviews: 234 },
  { username: 'bobjohnson', name: 'Bob Johnson', commits: 287, prs: 98, issues: 67, reviews: 189 },
  { username: 'carolwang', name: 'Carol Wang', commits: 256, prs: 134, issues: 78, reviews: 167 },
  { username: 'davidli', name: 'David Li', commits: 198, prs: 87, issues: 56, reviews: 145 },
  { username: 'evazhang', name: 'Eva Zhang', commits: 178, prs: 76, issues: 45, reviews: 123 },
  { username: 'franklin', name: 'Frank Lin', commits: 165, prs: 68, issues: 38, reviews: 98 },
  { username: 'gracehuang', name: 'Grace Huang', commits: 145, prs: 56, issues: 34, reviews: 87 },
  { username: 'henrywu', name: 'Henry Wu', commits: 132, prs: 48, issues: 29, reviews: 76 },
  { username: 'ivorychen', name: 'Ivory Chen', commits: 118, prs: 43, issues: 25, reviews: 65 },
  { username: 'jackson', name: 'Jackson Liu', commits: 105, prs: 38, issues: 22, reviews: 56 },
  { username: 'katezhou', name: 'Kate Zhou', commits: 92, prs: 34, issues: 19, reviews: 48 },
  { username: 'leozhang', name: 'Leo Zhang', commits: 78, prs: 28, issues: 16, reviews: 42 },
  { username: 'marylee', name: 'Mary Lee', commits: 65, prs: 23, issues: 14, reviews: 35 },
  { username: 'nathanwang', name: 'Nathan Wang', commits: 54, prs: 19, issues: 12, reviews: 28 },
  { username: 'oliviaxu', name: 'Olivia Xu', commits: 43, prs: 15, issues: 9, reviews: 22 },
  { username: 'peterchen', name: 'Peter Chen', commits: 34, prs: 12, issues: 7, reviews: 18 },
  { username: 'queenielin', name: 'Queenie Lin', commits: 28, prs: 9, issues: 5, reviews: 14 },
  { username: 'ryanliu', name: 'Ryan Liu', commits: 21, prs: 7, issues: 4, reviews: 11 },
  { username: 'sophiewang', name: 'Sophie Wang', commits: 15, prs: 5, issues: 3, reviews: 8 },
  { username: 'tomhuang', name: 'Tom Huang', commits: 8, prs: 3, issues: 2, reviews: 5 },
];

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function generateActivityScore(dev: typeof developerNames[0], index: number): number {
  const base = 100 - (index * 4.5);
  const variance = (Math.random() - 0.5) * 10;
  return Math.max(0, Math.min(100, base + variance));
}

const STYLE_TAGS = ['代码规范', '注释详尽', '命名清晰', '模块化好', '测试覆盖', '性能优化', 'Clean Code', 'Well Documented', 'Tested', 'Maintainable'];
const FRIEND_TAGS = ['热心助人', '回复及时', '评审细致', '友善沟通', '积极参与', '乐于分享', 'Helpful', 'Responsive', 'Team Player'];
const QUALITY_LABELS = ['代码质量极高，工程素养专业', '代码风格良好，工程实践规范', '代码风格中规中矩，仍有提升空间', '代码提交粗糙，需加强规范'];
const FRIEND_LABELS = ['社区参与积极，协作精神极佳', '保持友好协作态度，参与度适中', '偏重代码贡献，互动相对较少', '极少参与讨论，建议多交流'];

function generateAIScores(dev: typeof developerNames[0], index: number): {
  codeStyleScore: number;
  friendlinessScore: number;
  aiTags: string[];
  aiSummary: string;
} {
  const random = seededRandom(hashString(dev.username));
  const rankBase = 90 - index * 3.5;
  
  let codeStyleScore = Math.max(15, Math.min(98, rankBase + (random() - 0.5) * 20));
  let friendlinessScore = Math.max(10, Math.min(97, 85 - index * 3.2 + (random() - 0.5) * 25));

  if (index < 3) {
    codeStyleScore = Math.max(82, codeStyleScore);
    friendlinessScore = Math.max(78, friendlinessScore);
  }

  const aiTags: string[] = [];
  const styleTagCount = Math.min(3, Math.floor(codeStyleScore / 25) + 1);
  const friendTagCount = Math.min(2, Math.floor(friendlinessScore / 35));

  const usedStyle = new Set<number>();
  for (let i = 0; i < styleTagCount; i++) {
    let idx = Math.floor(random() * STYLE_TAGS.length);
    while (usedStyle.has(idx)) idx = Math.floor(random() * STYLE_TAGS.length);
    usedStyle.add(idx);
    aiTags.push(STYLE_TAGS[idx]);
  }
  const usedFriend = new Set<number>();
  for (let i = 0; i < friendTagCount; i++) {
    let idx = Math.floor(random() * FRIEND_TAGS.length);
    while (usedFriend.has(idx)) idx = Math.floor(random() * FRIEND_TAGS.length);
    usedFriend.add(idx);
    aiTags.push(FRIEND_TAGS[idx]);
  }

  if (codeStyleScore >= 80 && friendlinessScore >= 75) {
    aiTags.unshift('🏆 金牌贡献者');
  } else if (friendlinessScore < 28) {
    aiTags.push('❄️ 冷漠贡献者');
  }

  const qualityIdx = Math.min(3, Math.floor((100 - codeStyleScore) / 22));
  const friendIdx = Math.min(3, Math.floor((100 - friendlinessScore) / 22));
  const aiSummary = `${aiTags.includes('🏆 金牌贡献者') ? '⭐ 该开发者是项目核心力量！' : ''}${QUALITY_LABELS[qualityIdx]}，${FRIEND_LABELS[friendIdx]}。`;

  return {
    codeStyleScore: Math.round(codeStyleScore),
    friendlinessScore: Math.round(friendlinessScore),
    aiTags,
    aiSummary,
  };
}

export const mockDevelopers: Developer[] = developerNames.map((dev, index) => {
  const now = new Date();
  const firstContribution = new Date(now.getTime() - (365 + Math.random() * 540) * 24 * 60 * 60 * 1000);
  const lastContribution = new Date(now.getTime() - Math.random() * 30 * 24 * 60 * 60 * 1000);
  const aiScores = generateAIScores(dev, index);

  return {
    id: `dev-${dev.username}`,
    username: dev.username,
    name: dev.name,
    avatarUrl: `https://api.dicebear.com/7.x/avatars/svg?seed=${dev.username}`,
    githubUrl: `https://github.com/${dev.username}`,
    commitCount: dev.commits,
    prCount: dev.prs,
    issueCount: dev.issues,
    reviewCount: dev.reviews,
    activityScore: generateActivityScore(dev, index),
    ...aiScores,
    firstContributionAt: firstContribution.toISOString(),
    lastContributionAt: lastContribution.toISOString(),
  };
});

const relationshipTypes: Array<'REVIEW' | 'CO_AUTHOR' | 'COMMENT' | 'MERGE'> = ['REVIEW', 'CO_AUTHOR', 'COMMENT', 'MERGE'];

export const mockCollaborations: Collaboration[] = (() => {
  const collaborations: Collaboration[] = [];
  const usedPairs = new Set<string>();

  for (let i = 0; i < mockDevelopers.length; i++) {
    const source = mockDevelopers[i];
    const numRelations = Math.min(3 + Math.floor(Math.random() * 6), mockDevelopers.length - 1);
    
    for (let j = 0; j < numRelations; j++) {
      let targetIndex;
      do {
        targetIndex = Math.floor(Math.random() * mockDevelopers.length);
      } while (targetIndex === i);
      
      const target = mockDevelopers[targetIndex];
      const pairKey = `${source.username}-${target.username}`;
      const reverseKey = `${target.username}-${source.username}`;
      
      if (usedPairs.has(pairKey) || usedPairs.has(reverseKey)) continue;
      usedPairs.add(pairKey);

      const type = relationshipTypes[Math.floor(Math.random() * relationshipTypes.length)];
      const count = Math.floor(Math.random() * 50) + 1;
      const weight = Math.min(10, Math.ceil(count / 5));
      const lastDate = new Date(Date.now() - Math.random() * 180 * 24 * 60 * 60 * 1000);

      collaborations.push({
        id: `collab-${source.username}-${target.username}-${type}`,
        source: source.username,
        target: target.username,
        type,
        weight,
        count,
        lastInteractionAt: lastDate.toISOString(),
      });
    }
  }

  return collaborations;
})();

const contributionTitles = {
  COMMIT: [
    'Fix bug in authentication module',
    'Add feature for user profile',
    'Refactor database queries',
    'Update dependencies to latest version',
    'Improve performance of list rendering',
    'Add unit tests for core functions',
    'Fix memory leak in event handler',
    'Implement dark mode support',
    'Optimize image loading',
    'Add internationalization support',
  ],
  PR: [
    'feat: add new dashboard component',
    'fix: resolve null pointer exception',
    'docs: update API documentation',
    'refactor: simplify state management',
    'perf: optimize bundle size',
    'chore: update CI/CD pipeline',
  ],
  ISSUE: [
    'Bug report: login page crashes on mobile',
    'Feature request: export data to CSV',
    'Performance issue: slow loading on large datasets',
    'UI glitch: button misaligned in Safari',
    'Documentation: missing API endpoint description',
  ],
  REVIEW: [
    'Code review: approve with suggestions',
    'Code review: request changes',
    'Code review: approve',
    'Code review: comment on error handling',
  ],
  COMMENT: [
    'Great work! I think we should also consider edge cases',
    'This approach looks good to me',
    'Have we tested this with large datasets?',
    '+1, this is the right direction',
  ],
};

export const mockContributions: Contribution[] = (() => {
  const contributions: Contribution[] = [];
  const types: Array<'COMMIT' | 'PR' | 'ISSUE' | 'REVIEW' | 'COMMENT'> = ['COMMIT', 'PR', 'ISSUE', 'REVIEW', 'COMMENT'];

  for (let i = 0; i < 200; i++) {
    const type = types[Math.floor(Math.random() * types.length)];
    const titles = contributionTitles[type];
    const title = titles[Math.floor(Math.random() * titles.length)];
    const date = new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000);

    contributions.push({
      id: `contrib-${i}`,
      type,
      title,
      url: `https://github.com/mock-project/react/${type === 'COMMIT' ? 'commit' : 'issues'}/${Math.random().toString(36).substr(2, 7)}`,
      createdAt: date.toISOString(),
      repository: 'mock-project/react',
      additions: type === 'COMMIT' ? Math.floor(Math.random() * 500) : undefined,
      deletions: type === 'COMMIT' ? Math.floor(Math.random() * 200) : undefined,
      state: type === 'PR' || type === 'ISSUE' ? (Math.random() > 0.3 ? 'closed' : 'open') : undefined,
    });
  }

  return contributions.sort((a, b) => 
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
})();
