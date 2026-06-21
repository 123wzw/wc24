import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  GitCommit,
  GitPullRequest,
  MessageSquare,
  Activity,
  Calendar,
  ExternalLink,
  Users,
  TrendingUp,
  Star,
  Clock,
  Github,
  Sparkles,
  Award,
  Snowflake,
  BrainCircuit,
  Tag as TagIcon
} from 'lucide-react';
import api from '../services/api.js';
import { getActivityColor } from '../utils/graphColors.js';
import type { DeveloperDetail, Contribution } from '../types/index.js';

const Developer: React.FC = () => {
  const { username } = useParams<{ username: string }>();
  const navigate = useNavigate();
  const [developer, setDeveloper] = useState<DeveloperDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'contributions' | 'collaborators'>('overview');

  useEffect(() => {
    if (!username) return;
    
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const data = await api.getDeveloperDetail(username);
        setDeveloper(data);
      } catch (error) {
        console.error('Failed to fetch developer:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [username]);

  const getTypeIcon = (type: string) => {
    const icons = {
      COMMIT: <GitCommit size={14} className="text-cyber-green" />,
      PR: <GitPullRequest size={14} className="text-cyber-purple" />,
      ISSUE: <MessageSquare size={14} className="text-cyber-yellow" />,
      REVIEW: <Activity size={14} className="text-cyber-pink" />,
      COMMENT: <MessageSquare size={14} className="text-cyber-blue" />,
    };
    return icons[type as keyof typeof icons] || <GitCommit size={14} />;
  };

  const getTypeLabel = (type: string) => {
    const labels = {
      COMMIT: '代码提交',
      PR: 'Pull Request',
      ISSUE: 'Issue',
      REVIEW: '代码评审',
      COMMENT: '评论',
    };
    return labels[type as keyof typeof labels] || type;
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-cyber-blue border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-400">正在加载开发者信息...</p>
        </div>
      </div>
    );
  }

  if (!developer) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center">
          <Users size={64} className="mx-auto mb-4 opacity-30 text-gray-500" />
          <p className="text-gray-400 mb-4">未找到开发者 @{username}</p>
          <button onClick={() => navigate('/')} className="btn-primary">
            返回首页
          </button>
        </div>
      </div>
    );
  }

  const statCards = [
    { icon: GitCommit, label: '代码提交', value: developer.commitCount, color: 'text-cyber-green', bgColor: 'bg-cyber-green/20' },
    { icon: GitPullRequest, label: 'Pull Request', value: developer.prCount, color: 'text-cyber-purple', bgColor: 'bg-cyber-purple/20' },
    { icon: MessageSquare, label: 'Issue', value: developer.issueCount, color: 'text-cyber-yellow', bgColor: 'bg-cyber-yellow/20' },
    { icon: Activity, label: '代码评审', value: developer.reviewCount, color: 'text-cyber-pink', bgColor: 'bg-cyber-pink/20' },
  ];

  const maxMonthlyValue = Math.max(
    ...developer.monthlyContributions.flatMap(m => [m.commits, m.prs, m.issues, m.reviews]),
    1
  );

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-gray-400 hover:text-cyber-blue transition-colors"
      >
        <ArrowLeft size={18} />
        返回
      </button>

      <div className="glass-panel p-8">
        <div className="flex flex-col md:flex-row gap-6 items-start">
          <div className="relative">
            <img
              src={developer.avatarUrl}
              alt={developer.username}
              className={`w-28 h-28 rounded-full border-4 ${developer.isGoldContributor ? 'animate-pulse-slow' : ''}`}
              style={{
                borderColor: developer.isGoldContributor ? '#FACC15' : developer.isColdContributor ? '#64748B' : getActivityColor(developer.activityScore),
                boxShadow: developer.isGoldContributor
                  ? '0 0 24px rgba(250, 204, 21, 0.35), inset 0 0 12px rgba(250, 204, 21, 0.1)'
                  : developer.isColdContributor
                  ? '0 0 18px rgba(100, 116, 139, 0.25)'
                  : 'none',
              }}
            />
            <div
              className={`absolute -bottom-2 -right-2 px-3 py-1 rounded-full text-xs font-bold text-white`}
              style={{
                backgroundColor: developer.isGoldContributor ? '#CA8A04' : developer.isColdContributor ? '#475569' : getActivityColor(developer.activityScore),
              }}
            >
              {developer.isGoldContributor ? '🏆 金牌' : developer.isColdContributor ? '❄️ 冷漠' : `${developer.activityScore} 活跃`}
            </div>
            {developer.isGoldContributor && (
              <div className="absolute -top-2 -left-2 text-2xl" title="金牌贡献者 - 代码风格≥80且友好度≥75">
                🏆
              </div>
            )}
            {developer.isColdContributor && (
              <div className="absolute -top-2 -left-2 text-2xl" title="冷漠贡献者 - 友好度<30">
                ❄️
              </div>
            )}
          </div>

          <div className="flex-1">
            <div className="flex items-start justify-between flex-wrap gap-4">
              <div>
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-3xl font-bold text-white">{developer.name}</h1>
                  <div className="flex gap-1.5 flex-wrap">
                    {developer.aiTags?.slice(0, 3).map((tag, i) => (
                      <span
                        key={i}
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          tag.includes('🏆') ? 'bg-yellow-900/40 text-yellow-200 border border-yellow-700/40' :
                          tag.includes('❄️') ? 'bg-slate-700/60 text-slate-200 border border-slate-600/50' :
                          'bg-cyber-panel text-cyber-blue border border-cyber-border'
                        }`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <p className="text-xl text-gray-400 mt-1">@{developer.username}</p>
              </div>
              <div className="flex items-center gap-3">
                <a
                  href={developer.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary flex items-center gap-2"
                >
                  <Github size={16} />
                  GitHub 主页
                  <ExternalLink size={12} />
                </a>
                <Link to={`/graph?focus=${developer.username}`} className="btn-primary flex items-center gap-2">
                  <Activity size={16} />
                  查看关系网络
                </Link>
              </div>
            </div>

            <div className="flex items-center gap-6 mt-4 text-sm text-gray-400">
              <span className="flex items-center gap-1.5">
                <Calendar size={14} />
                首次贡献: {formatDate(developer.firstContributionAt)}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock size={14} />
                最近活跃: {formatDate(developer.lastContributionAt)}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8">
          {statCards.map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="p-4 rounded-xl bg-cyber-darker/50 border border-cyber-border"
            >
              <div className={`w-10 h-10 rounded-lg ${stat.bgColor} flex items-center justify-center mb-3`}>
                <stat.icon className={stat.color} size={20} />
              </div>
              <p className="text-2xl font-bold text-white">{stat.value}</p>
              <p className="text-sm text-gray-400 mt-1">{stat.label}</p>
            </motion.div>
          ))}
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-6"
      >
        <h3 className="text-lg font-semibold mb-5 flex items-center gap-2">
          <BrainCircuit className="text-purple-400" size={20} />
          AI 开发者画像分析
          <span className="text-xs font-normal text-gray-500 ml-2">
            基于提交信息、代码内容和 Issue 评论分析
          </span>
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 flex items-center justify-center">
            <div className="relative flex flex-col items-center gap-4">
              <div className="relative w-48 h-48">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 200 200">
                  <circle cx="100" cy="100" r="80" stroke="#1e293b" strokeWidth="14" fill="none" />
                  <circle
                    cx="100" cy="100" r="80"
                    stroke="url(#codeStyleGradient)"
                    strokeWidth="14"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={`${(developer.codeStyleScore / 100) * 502.65} 502.65`}
                    style={{ transition: 'stroke-dasharray 1.5s ease-out' }}
                  />
                  <circle cx="100" cy="100" r="60" stroke="#1e293b" strokeWidth="14" fill="none" />
                  <circle
                    cx="100" cy="100" r="60"
                    stroke="url(#friendGradient)"
                    strokeWidth="14"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={`${(developer.friendlinessScore / 100) * 376.99} 376.99`}
                    style={{ transition: 'stroke-dasharray 1.5s ease-out' }}
                  />
                  <defs>
                    <linearGradient id="codeStyleGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#f59e0b" />
                      <stop offset="100%" stopColor="#facc15" />
                    </linearGradient>
                    <linearGradient id="friendGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#10b981" />
                      <stop offset="100%" stopColor="#34d399" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <div className="text-[10px] text-gray-500 mb-1">AI 综合</div>
                  <div className="text-3xl font-bold text-white">
                    {Math.round((developer.codeStyleScore + developer.friendlinessScore) / 2)}
                  </div>
                  <div className="text-[10px] text-gray-500">/ 100</div>
                </div>
              </div>
              <div className="flex w-full gap-3 text-xs">
                <div className="flex-1 text-center">
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <div className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-amber-500 to-yellow-400"></div>
                    <span className="text-gray-400">代码风格</span>
                  </div>
                  <div className="font-mono text-xl font-bold text-amber-300">{developer.codeStyleScore}</div>
                </div>
                <div className="flex-1 text-center">
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <div className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400"></div>
                    <span className="text-gray-400">友好度</span>
                  </div>
                  <div className="font-mono text-xl font-bold text-emerald-300">{developer.friendlinessScore}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-1 space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-gray-400 flex items-center gap-1.5">
                  <Sparkles size={13} className="text-amber-400" /> 代码风格评分
                </span>
                <span className="font-mono font-bold text-amber-300">{developer.codeStyleScore} / 100</span>
              </div>
              <div className="h-3 bg-cyber-darker rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${developer.codeStyleScore}%`,
                    background: 'linear-gradient(90deg,#f59e0b,#facc15)',
                    boxShadow: '0 0 8px rgba(250, 204, 21, 0.4)',
                    transition: 'width 1s ease-out',
                  }}
                />
              </div>
              <p className="text-xs text-gray-500 mt-1.5">
                {developer.codeStyleScore >= 85 ? '代码质量极高，规范严谨，注释完整' :
                 developer.codeStyleScore >= 70 ? '代码风格良好，遵循最佳实践' :
                 developer.codeStyleScore >= 50 ? '代码基本规范，有改进空间' :
                 '建议加强代码规范和提交信息质量'}
              </p>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-gray-400 flex items-center gap-1.5">
                  <Users size={13} className="text-emerald-400" /> 友好度评分
                </span>
                <span className="font-mono font-bold text-emerald-300">{developer.friendlinessScore} / 100</span>
              </div>
              <div className="h-3 bg-cyber-darker rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${developer.friendlinessScore}%`,
                    background: 'linear-gradient(90deg,#10b981,#34d399)',
                    boxShadow: '0 0 8px rgba(52, 211, 153, 0.4)',
                    transition: 'width 1s ease-out',
                  }}
                />
              </div>
              <p className="text-xs text-gray-500 mt-1.5">
                {developer.friendlinessScore >= 80 ? '社区热心成员，积极帮助他人' :
                 developer.friendlinessScore >= 60 ? '友好协作，适度参与讨论' :
                 developer.friendlinessScore >= 40 ? '偏重代码贡献，互动适中' :
                 '极少参与讨论，建议增加交流'}
              </p>
            </div>
            {developer.isGoldContributor && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-4 rounded-xl bg-gradient-to-r from-yellow-900/30 via-amber-900/20 to-yellow-900/30 border border-yellow-700/40"
              >
                <div className="flex items-center gap-2 mb-2">
                  <Award className="text-yellow-300" size={18} />
                  <span className="text-sm font-bold text-yellow-200">🏆 金牌贡献者认证</span>
                </div>
                <p className="text-xs text-yellow-100/80">
                  代码风格 {developer.codeStyleScore}分 · 友好度 {developer.friendlinessScore}分，
                  综合评分位居项目前 {Math.max(5, Math.round(100 - (developer.codeStyleScore + developer.friendlinessScore) / 2 + 20))}%，
                  是项目的核心力量！
                </p>
              </motion.div>
            )}
            {developer.isColdContributor && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-4 rounded-xl bg-gradient-to-r from-slate-800/60 via-slate-700/40 to-slate-800/60 border border-slate-600/50"
              >
                <div className="flex items-center gap-2 mb-2">
                  <Snowflake className="text-slate-300" size={18} />
                  <span className="text-sm font-bold text-slate-200">❄️ 被识别为冷漠贡献者</span>
                </div>
                <p className="text-xs text-slate-300/80">
                  友好度评分仅 {developer.friendlinessScore}分，参与社区讨论较少。
                  建议在 Issue 中多回复、在 PR Review 中多鼓励，共建温暖社区 ❤️
                </p>
              </motion.div>
            )}
          </div>

          <div className="lg:col-span-1 space-y-4">
            {developer.aiTags?.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 mb-3 text-sm text-gray-400">
                  <TagIcon size={13} />
                  AI 特征标签
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {developer.aiTags.map((tag, i) => (
                    <span
                      key={i}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-transform hover:scale-105 ${
                        tag.includes('🏆')
                          ? 'bg-yellow-900/40 text-yellow-200 border border-yellow-700/40'
                          : tag.includes('❄️')
                          ? 'bg-slate-700/60 text-slate-200 border border-slate-600/50'
                          : developer.codeStyleScore >= developer.friendlinessScore
                          ? 'bg-amber-950/40 text-amber-200 border border-amber-800/30'
                          : 'bg-emerald-950/40 text-emerald-200 border border-emerald-800/30'
                      }`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {developer.aiSummary && (
              <div>
                <div className="flex items-center gap-1.5 mb-3 text-sm text-gray-400">
                  <BrainCircuit size={13} />
                  AI 综合评语
                </div>
                <div className="p-4 rounded-xl bg-gradient-to-br from-purple-900/20 via-cyber-panel to-blue-900/20 border border-purple-800/30 text-sm text-gray-200 leading-relaxed">
                  <span className="text-purple-300 font-semibold mr-1.5">💡</span>
                  {developer.aiSummary}
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.div>

      <div className="flex gap-2 border-b border-cyber-border">
        {[
          { id: 'overview', label: '概览', icon: TrendingUp },
          { id: 'contributions', label: '贡献历史', icon: GitCommit },
          { id: 'collaborators', label: '协作网络', icon: Users },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`flex items-center gap-2 px-6 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${
              activeTab === tab.id
                ? 'text-cyber-blue border-cyber-blue'
                : 'text-gray-400 border-transparent hover:text-gray-200'
            }`}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-1 lg:grid-cols-2 gap-6"
        >
          <div className="glass-panel p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <TrendingUp className="text-cyber-blue" size={20} />
              月度贡献趋势
            </h3>
            <div className="h-64 flex items-end justify-between gap-1">
              {developer.monthlyContributions.map((month, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-2">
                  <div className="w-full flex flex-col gap-0.5 h-48 justify-end">
                    <div
                      className="w-full bg-cyber-pink/60 rounded-t transition-all duration-300"
                      style={{ height: `${(month.reviews / maxMonthlyValue) * 100}%` }}
                      title={`评审: ${month.reviews}`}
                    />
                    <div
                      className="w-full bg-cyber-yellow/60 transition-all duration-300"
                      style={{ height: `${(month.issues / maxMonthlyValue) * 100}%` }}
                      title={`Issue: ${month.issues}`}
                    />
                    <div
                      className="w-full bg-cyber-purple/60 transition-all duration-300"
                      style={{ height: `${(month.prs / maxMonthlyValue) * 100}%` }}
                      title={`PR: ${month.prs}`}
                    />
                    <div
                      className="w-full bg-cyber-green/60 rounded-b transition-all duration-300"
                      style={{ height: `${(month.commits / maxMonthlyValue) * 100}%` }}
                      title={`提交: ${month.commits}`}
                    />
                  </div>
                  <span className="text-xs text-gray-500 rotate-45 origin-left whitespace-nowrap">
                    {month.month}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-center gap-6 mt-8 text-xs">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 bg-cyber-green/60 rounded" />
                代码提交
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 bg-cyber-purple/60 rounded" />
                Pull Request
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 bg-cyber-yellow/60 rounded" />
                Issue
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 bg-cyber-pink/60 rounded" />
                代码评审
              </span>
            </div>
          </div>

          <div className="glass-panel p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Star className="text-cyber-yellow" size={20} />
              活跃度分析
            </h3>
            <div className="space-y-6">
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-gray-400">综合活跃度评分</span>
                  <span className="font-bold" style={{ color: getActivityColor(developer.activityScore) }}>
                    {developer.activityScore} / 100
                  </span>
                </div>
                <div className="h-4 bg-cyber-darker rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-1000"
                    style={{
                      width: `${developer.activityScore}%`,
                      background: `linear-gradient(90deg, ${getActivityColor(20)}, ${getActivityColor(90)})`,
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-cyber-darker/50">
                  <p className="text-xs text-gray-400 mb-1">代码贡献占比</p>
                  <p className="text-xl font-bold text-cyber-green">
                    {developer.commitCount > 0 ? Math.round((developer.commitCount / (developer.commitCount + developer.prCount + developer.issueCount + developer.reviewCount)) * 100) : 0}%
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-cyber-darker/50">
                  <p className="text-xs text-gray-400 mb-1">评审贡献占比</p>
                  <p className="text-xl font-bold text-cyber-pink">
                    {developer.reviewCount > 0 ? Math.round((developer.reviewCount / (developer.commitCount + developer.prCount + developer.issueCount + developer.reviewCount)) * 100) : 0}%
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-r from-cyber-blue/10 to-cyber-purple/10 border border-cyber-blue/30">
                <p className="text-sm text-gray-300">
                  <span className="text-cyber-blue font-semibold">@{developer.username}</span> 
                  {' '}是项目的
                  <span className="text-cyber-yellow font-semibold">
                    {developer.activityScore >= 80 ? '核心贡献者' : developer.activityScore >= 50 ? '活跃贡献者' : '普通贡献者'}
                  </span>
                  ，共参与了 
                  <span className="text-cyber-green font-semibold">
                    {developer.commitCount + developer.prCount + developer.issueCount + developer.reviewCount}
                  </span> 
                  次项目活动。
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === 'contributions' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel p-6"
        >
          <h3 className="text-lg font-semibold mb-6 flex items-center gap-2">
            <GitCommit className="text-cyber-green" size={20} />
            贡献历史记录
            <span className="text-sm font-normal text-gray-400 ml-2">
              (共 {developer.contributions.length} 条记录)
            </span>
          </h3>
          <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2">
            {developer.contributions.map((contribution: Contribution, index: number) => (
              <motion.div
                key={contribution.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.02 }}
                className="p-4 rounded-xl bg-cyber-darker/50 border border-cyber-border hover:border-cyber-blue/30 transition-colors group"
              >
                <div className="flex items-start gap-4">
                  <div className="p-2 rounded-lg bg-cyber-panel border border-cyber-border">
                    {getTypeIcon(contribution.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs px-2 py-0.5 rounded-full bg-cyber-blue/10 text-cyber-blue border border-cyber-blue/30">
                            {getTypeLabel(contribution.type)}
                          </span>
                          {contribution.state && (
                            <span className={`text-xs px-2 py-0.5 rounded-full ${
                              contribution.state === 'open' ? 'bg-cyber-green/10 text-cyber-green' : 'bg-cyber-purple/10 text-cyber-purple'
                            }`}>
                              {contribution.state === 'open' ? '进行中' : '已完成'}
                            </span>
                          )}
                        </div>
                        <p className="font-medium text-white group-hover:text-cyber-blue transition-colors line-clamp-1">
                          {contribution.title}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          {contribution.repository}
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xs text-gray-400">{formatDate(contribution.createdAt)}</p>
                        {contribution.additions !== undefined && (
                          <div className="flex items-center gap-2 mt-1 text-xs">
                            <span className="text-cyber-green">+{contribution.additions}</span>
                            <span className="text-cyber-red">-{contribution.deletions}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <a
                    href={contribution.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg text-gray-500 hover:text-cyber-blue hover:bg-cyber-blue/10 transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <ExternalLink size={14} />
                  </a>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {activeTab === 'collaborators' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel p-6"
        >
          <h3 className="text-lg font-semibold mb-6 flex items-center gap-2">
            <Users className="text-cyber-purple" size={20} />
            主要协作伙伴
            <span className="text-sm font-normal text-gray-400 ml-2">
              (基于共同参与的 Issue、PR 和代码评审)
            </span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {developer.topCollaborators.map((collab, index) => (
              <motion.div
                key={collab.username}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.05 }}
              >
                <Link
                  to={`/developer/${collab.username}`}
                  className="block p-4 rounded-xl bg-cyber-darker/50 border border-cyber-border hover:border-cyber-blue/30 transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={collab.avatarUrl}
                      alt={collab.username}
                      className="w-12 h-12 rounded-full border-2 border-cyber-purple/50"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-white truncate group-hover:text-cyber-blue transition-colors">
                        {collab.name}
                      </p>
                      <p className="text-sm text-gray-500 truncate">@{collab.username}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-cyber-border">
                    <span className="text-xs text-gray-400">
                      <span className="text-cyber-blue font-medium">{collab.collaborationCount}</span> 次协作
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-cyber-purple/10 text-cyber-purple">
                      {collab.relationshipType}
                    </span>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default Developer;
