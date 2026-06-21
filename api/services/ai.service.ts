import type { Developer, AIAnalysisResult, AIConfig, Contribution } from '../../src/types/index.js';
import type { Collaboration } from '../../src/types/index.js';

const DEFAULT_AI_CONFIG: AIConfig = {
  apiKey: process.env.OPENAI_API_KEY || '',
  baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
  model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  enabled: !!(process.env.OPENAI_API_KEY || process.env.ENABLE_AI_MOCK),
  temperature: 0.3,
  maxTokens: 1024,
};

let aiConfig: AIConfig = { ...DEFAULT_AI_CONFIG };

export function setAIConfig(config: Partial<AIConfig>): AIConfig {
  aiConfig = { ...aiConfig, ...config };
  return { ...aiConfig };
}

export function getAIConfig(): AIConfig {
  return { ...aiConfig };
}

export function isAIEnabled(): boolean {
  return aiConfig.enabled && (aiConfig.apiKey.length > 0);
}

const POSITIVE_WORDS = [
  'great', 'good', 'excellent', 'nice', 'thanks', 'thank you', 'awesome',
  '完美', '感谢', '好的', '优秀', '棒', '赞', '没问题', '辛苦', '建议',
  'lgtm', 'looks good', 'approve', 'ship', 'clean', 'elegant',
];

const NEGATIVE_WORDS = [
  'bad', 'wrong', 'broken', 'issue', 'bug', 'fix', 'refactor',
  '不行', '错误', '问题', '修复', '重写', '重构', '太差', '不合适',
  'nit', 'typo', 'hack', 'workaround', 'temporary',
];

const CODE_STYLE_TAGS = [
  '代码规范', '注释详尽', '命名清晰', '模块化好', '测试覆盖',
  '性能优化', '安全意识', '可维护性高', '简洁优雅', '文档完善',
  'Clean Code', 'Well Documented', 'Tested', 'Performant', 'Maintainable',
];

const FRIENDLINESS_TAGS = [
  '热心助人', '回复及时', '评审细致', '友善沟通', '积极参与',
  '乐于分享', '耐心指导', '团队协作', '开放包容', '谦逊有礼',
  'Helpful', 'Responsive', 'Thorough Reviewer', 'Team Player', 'Friendly',
];

function countMatches(text: string, words: string[]): number {
  const lower = text.toLowerCase();
  return words.filter(w => lower.includes(w.toLowerCase())).length;
}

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

export function analyzeDeveloperRuleBased(
  developer: Developer,
  contributions: Contribution[],
  allCollaborations: { source: string; target: string; type: string; count: number }[]
): AIAnalysisResult {
  const random = seededRandom(hashString(developer.username));

  const totalActivity = developer.commitCount + developer.prCount + developer.issueCount + developer.reviewCount;
  const recentContribs = contributions.slice(0, Math.min(50, contributions.length));
  
  const commentTexts = recentContribs
    .filter(c => c.type === 'COMMENT' || c.type === 'REVIEW' || c.type === 'ISSUE')
    .map(c => c.title)
    .join(' ');

  const commitMessages = recentContribs
    .filter(c => c.type === 'COMMIT')
    .map(c => c.title)
    .join(' ');

  const positiveCount = countMatches(commentTexts + commitMessages, POSITIVE_WORDS);
  const negativeCount = countMatches(commentTexts + commitMessages, NEGATIVE_WORDS);

  let codeStyleScore = 50;
  
  if (developer.commitCount > 200) codeStyleScore += 10;
  else if (developer.commitCount > 50) codeStyleScore += 5;
  
  if (developer.prCount > 50) codeStyleScore += 10;
  else if (developer.prCount > 20) codeStyleScore += 5;
  
  const avgAdditions = recentContribs
    .filter(c => c.additions !== undefined)
    .reduce((sum, c) => sum + (c.additions || 0), 0) / Math.max(1, recentContribs.length);
  
  if (avgAdditions > 0 && avgAdditions < 150) codeStyleScore += 8;
  else if (avgAdditions > 400) codeStyleScore -= 5;

  const msgQuality = commitMessages.length > 0 
    ? commitMessages.split(' ').filter(w => w.length > 3).length / Math.max(1, commitMessages.split('\n').length)
    : 0;
  if (msgQuality > 5) codeStyleScore += 7;

  if (developer.reviewCount > 30) codeStyleScore += 5;

  codeStyleScore += Math.floor(random() * 15) - 5;
  codeStyleScore = Math.max(5, Math.min(98, codeStyleScore));

  let friendlinessScore = 50;
  
  const sentimentRatio = (positiveCount + 1) / (positiveCount + negativeCount + 1);
  friendlinessScore += Math.floor((sentimentRatio - 0.5) * 30);
  
  if (developer.reviewCount > 50) friendlinessScore += 10;
  else if (developer.reviewCount > 20) friendlinessScore += 5;
  else if (developer.reviewCount === 0) friendlinessScore -= 10;

  if (developer.issueCount > 30) friendlinessScore += 5;

  const uniqueCollaborators = new Set<string>();
  for (const collab of allCollaborations) {
    const src = typeof collab.source === 'string' ? collab.source : collab.source;
    const tgt = typeof collab.target === 'string' ? collab.target : collab.target;
    if (src === developer.username) uniqueCollaborators.add(tgt);
    if (tgt === developer.username) uniqueCollaborators.add(src);
  }
  if (uniqueCollaborators.size > 15) friendlinessScore += 10;
  else if (uniqueCollaborators.size > 5) friendlinessScore += 5;
  else if (uniqueCollaborators.size <= 2) friendlinessScore -= 5;

  const interactionRate = totalActivity > 0 ? (developer.reviewCount + developer.issueCount) / totalActivity : 0;
  friendlinessScore += Math.floor(interactionRate * 20);

  friendlinessScore += Math.floor(random() * 15) - 5;
  friendlinessScore = Math.max(5, Math.min(98, friendlinessScore));

  const aiTags: string[] = [];
  const styleTagCount = Math.min(3, Math.floor(codeStyleScore / 25) + 1);
  const friendTagCount = Math.min(2, Math.floor(friendlinessScore / 35));

  const usedStyleIdx = new Set<number>();
  for (let i = 0; i < styleTagCount; i++) {
    let idx = Math.floor(random() * CODE_STYLE_TAGS.length);
    while (usedStyleIdx.has(idx)) idx = Math.floor(random() * CODE_STYLE_TAGS.length);
    usedStyleIdx.add(idx);
    aiTags.push(CODE_STYLE_TAGS[idx]);
  }

  const usedFriendIdx = new Set<number>();
  for (let i = 0; i < friendTagCount; i++) {
    let idx = Math.floor(random() * FRIENDLINESS_TAGS.length);
    while (usedFriendIdx.has(idx)) idx = Math.floor(random() * FRIENDLINESS_TAGS.length);
    usedFriendIdx.add(idx);
    aiTags.push(FRIENDLINESS_TAGS[idx]);
  }

  if (codeStyleScore >= 80 && friendlinessScore >= 75 && !aiTags.includes('金牌贡献者')) {
    aiTags.unshift('🏆 金牌贡献者');
  } else if (friendlinessScore < 30 && !aiTags.includes('冷漠贡献者')) {
    aiTags.push('❄️ 冷漠贡献者');
  }

  const buildSummary = () => {
    const parts: string[] = [];
    
    if (codeStyleScore >= 85) {
      parts.push(`代码质量极高，提交记录展现出非常专业的工程素养`);
    } else if (codeStyleScore >= 65) {
      parts.push(`代码风格良好，具有不错的工程实践习惯`);
    } else if (codeStyleScore >= 40) {
      parts.push(`代码风格中规中矩，仍有提升空间`);
    } else {
      parts.push(`代码提交较为粗糙，建议加强代码规范和提交信息质量`);
    }

    if (friendlinessScore >= 80) {
      parts.push(`社区参与积极，在评审和沟通中展现出极佳的协作精神`);
    } else if (friendlinessScore >= 55) {
      parts.push(`保持友好的团队协作态度，参与度适中`);
    } else if (friendlinessScore >= 30) {
      parts.push(`偏重于代码贡献，社区互动相对较少`);
    } else {
      parts.push(`几乎不参与社区讨论，建议多投入Code Review和Issue讨论`);
    }

    if (aiTags.includes('🏆 金牌贡献者')) {
      parts.unshift(`⭐ 该开发者是项目的核心力量！`);
    }

    return parts.join('。') + '。';
  };

  return {
    username: developer.username,
    codeStyleScore,
    friendlinessScore,
    aiTags,
    aiSummary: buildSummary(),
    analyzedAt: new Date().toISOString(),
  };
}

async function callLLM(prompt: string): Promise<string> {
  if (!aiConfig.apiKey) throw new Error('No AI API key configured');

  const response = await fetch(`${aiConfig.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${aiConfig.apiKey}`,
    },
    body: JSON.stringify({
      model: aiConfig.model,
      temperature: aiConfig.temperature,
      max_tokens: aiConfig.maxTokens,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `你是一个开源项目贡献者分析专家。请根据提供的开发者活动数据，从"代码风格"和"友好度"两个维度进行评分。
          
评分标准：
- 代码风格 (0-100): 评估提交信息质量、代码大小合理性、测试习惯、命名规范、PR描述完整度
- 友好度 (0-100): 评估评论语气、评审态度、Issue回复积极性、协作广度、帮助他人意愿

严格返回JSON格式：
{
  "codeStyleScore": number (0-100),
  "friendlinessScore": number (0-100),
  "aiTags": string[] (3-5个中文或英文标签),
  "aiSummary": string (100字以内中文总结)
}

金牌贡献者 = codeStyleScore >= 80 AND friendlinessScore >= 75，需添加"🏆 金牌贡献者"标签
冷漠贡献者 = friendlinessScore < 30，需添加"❄️ 冷漠贡献者"标签`,
        },
        { role: 'user', content: prompt },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`LLM API error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

export async function analyzeDeveloperWithLLM(
  developer: Developer,
  contributions: Contribution[]
): Promise<AIAnalysisResult> {
  const recent = contributions.slice(0, 30);
  const samples = recent.map(c => 
    `[${c.type}] ${c.title.substring(0, 100)}${c.additions !== undefined ? ` (+${c.additions}/-${c.deletions})` : ''}`
  ).join('\n');

  const prompt = `
开发者: ${developer.name} (@${developer.username})
统计数据:
  - 代码提交: ${developer.commitCount} 次
  - Pull Request: ${developer.prCount} 个
  - Issue: ${developer.issueCount} 个
  - Code Review: ${developer.reviewCount} 次
  - 活跃度: ${developer.activityScore}

近期贡献样本:
${samples}
`;

  try {
    const responseText = await callLLM(prompt);
    const parsed = JSON.parse(responseText);
    
    return {
      username: developer.username,
      codeStyleScore: Math.max(0, Math.min(100, parsed.codeStyleScore ?? 50)),
      friendlinessScore: Math.max(0, Math.min(100, parsed.friendlinessScore ?? 50)),
      aiTags: Array.isArray(parsed.aiTags) ? parsed.aiTags.slice(0, 5) : [],
      aiSummary: parsed.aiSummary || 'AI分析完成',
      analyzedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.warn(`LLM analysis failed for ${developer.username}, falling back to rule-based:`, error);
    return analyzeDeveloperRuleBased(developer, recent, []);
  }
}

export async function analyzeAllDevelopers(
  developers: Developer[],
  fetchResult?: any,
  collaborations?: { source: string; target: string; type: string; count: number }[],
  onProgress?: (current: number, total: number, username: string) => void
): Promise<Map<string, AIAnalysisResult>> {
  const results = new Map<string, AIAnalysisResult>();
  const total = developers.length;

  const useLLM = isAIEnabled();
  const collabArray = collaborations || [];

  for (let i = 0; i < developers.length; i++) {
    const dev = developers[i];

    const contribs: Contribution[] = fetchResult
      ? ([
          ...(fetchResult.commits as any[] || []).filter((c: any) => c.author?.username === dev.username).map((c: any) => ({
            id: c.sha,
            type: 'COMMIT' as const,
            title: c.commit?.message?.split('\n')[0] || '',
            url: c.html_url || '#',
            createdAt: c.commit?.author?.date || new Date().toISOString(),
            repository: c.repository?.full_name || '',
            additions: c.stats?.additions,
            deletions: c.stats?.deletions,
          })),
          ...(fetchResult.pullRequests as any[] || []).filter((p: any) => p.user?.login === dev.username).map((p: any) => ({
            id: `pr-${p.number}`,
            type: 'PR' as const,
            title: p.title || '',
            url: p.html_url || '#',
            createdAt: p.created_at,
            repository: p.head?.repo?.full_name || '',
            additions: p.additions,
            deletions: p.deletions,
            state: p.state,
          })),
          ...(fetchResult.issues as any[] || []).filter((issue: any) => issue.user?.login === dev.username).map((issue: any) => ({
            id: `issue-${issue.number}`,
            type: 'ISSUE' as const,
            title: issue.title || '',
            url: issue.html_url || '#',
            createdAt: issue.created_at,
            repository: issue.repository_url || '',
            state: issue.state,
          })),
        ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) as Contribution[])
      : [];

    let analysis: AIAnalysisResult;
    if (useLLM) {
      analysis = await analyzeDeveloperWithLLM(dev, contribs);
    } else {
      analysis = analyzeDeveloperRuleBased(dev, contribs, collabArray);
    }
    
    results.set(dev.username, analysis);
    onProgress?.(i + 1, total, dev.username);

    if (useLLM && i < developers.length - 1) {
      await new Promise(r => setTimeout(r, 200));
    }
  }

  return results;
}

export function applyAIAnalysisToDevelopers(
  developers: Developer[],
  analysisResults: Map<string, AIAnalysisResult>
): Developer[] {
  return developers.map(dev => {
    const analysis = analysisResults.get(dev.username);
    if (!analysis) {
      return {
        ...dev,
        codeStyleScore: dev.codeStyleScore ?? 50,
        friendlinessScore: dev.friendlinessScore ?? 50,
        aiTags: dev.aiTags ?? [],
        aiSummary: dev.aiSummary ?? '',
      };
    }
    return {
      ...dev,
      codeStyleScore: analysis.codeStyleScore,
      friendlinessScore: analysis.friendlinessScore,
      aiTags: analysis.aiTags,
      aiSummary: analysis.aiSummary,
    };
  });
}
