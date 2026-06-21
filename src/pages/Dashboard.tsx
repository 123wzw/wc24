import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  GitCommit,
  GitPullRequest,
  MessageSquare,
  Users,
  Network,
  TrendingUp,
  Activity,
  ArrowUpRight,
  Clock,
  Star,
  Award,
  Snowflake,
  Sparkles
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useGraphStore } from '../store/useGraphStore.js';
import { getActivityColor } from '../utils/graphColors.js';
import type { Developer } from '../types/index.js';

const Dashboard: React.FC = () => {
  const { stats, topDevelopers, isLoading, fetchStats, fetchTopDevelopers } = useGraphStore();

  useEffect(() => {
    fetchStats();
    fetchTopDevelopers();
  }, [fetchStats, fetchTopDevelopers]);

  const statCards = stats ? [
    {
      icon: Users,
      label: '总开发者数',
      value: stats.totalDevelopers,
      change: '+12%',
      color: 'text-cyber-blue',
      bgColor: 'from-cyber-blue/20 to-cyber-blue/5',
    },
    {
      icon: GitCommit,
      label: '总代码提交',
      value: stats.totalCommits,
      change: '+8%',
      color: 'text-cyber-green',
      bgColor: 'from-cyber-green/20 to-cyber-green/5',
    },
    {
      icon: GitPullRequest,
      label: '总Pull Request',
      value: stats.totalPRs,
      change: '+15%',
      color: 'text-cyber-purple',
      bgColor: 'from-cyber-purple/20 to-cyber-purple/5',
    },
    {
      icon: MessageSquare,
      label: '总Issue',
      value: stats.totalIssues,
      change: '+5%',
      color: 'text-cyber-yellow',
      bgColor: 'from-cyber-yellow/20 to-cyber-yellow/5',
    },
    {
      icon: Activity,
      label: '总代码评审',
      value: stats.totalReviews,
      change: '+20%',
      color: 'text-cyber-pink',
      bgColor: 'from-cyber-pink/20 to-cyber-pink/5',
    },
    {
      icon: Network,
      label: '协作关系数',
      value: stats.totalRelations,
      change: '+18%',
      color: 'text-cyber-red',
      bgColor: 'from-cyber-red/20 to-cyber-red/5',
    },
    {
      icon: Award,
      label: '🏆 金牌贡献者',
      value: stats.goldContributors ?? 0,
      change: 'AI 分析',
      color: 'text-yellow-400',
      bgColor: 'from-yellow-400/25 to-amber-600/5',
      border: 'border-yellow-500/40',
    },
    {
      icon: Snowflake,
      label: '❄️ 冷漠贡献者',
      value: stats.coldContributors ?? 0,
      change: '需关注',
      color: 'text-slate-300',
      bgColor: 'from-slate-500/20 to-slate-700/10',
      border: 'border-slate-500/40',
    },
  ] : [];

  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  };

  if (isLoading && !stats) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-cyber-blue border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-400">正在加载仪表盘数据...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-1">
            <span className="gradient-text">开发者人脉图谱</span>
          </h1>
          <p className="text-gray-400 text-sm">
            分析 {stats?.projectName || '开源项目'} 的开发者协作网络
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/graph" className="btn-primary flex items-center gap-2">
            <Network size={18} />
            查看关系图谱
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, index) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            className={`stat-card ${(stat as any).border || ''}`}
          >
            <div className="flex items-start justify-between">
              <div className={`p-3 rounded-xl bg-gradient-to-br ${stat.bgColor}`}>
                <stat.icon className={stat.color} size={24} />
              </div>
              <span className={`flex items-center gap-1 text-xs ${stat.label.includes('金牌') ? 'text-yellow-300' : stat.label.includes('冷漠') ? 'text-slate-400' : 'text-cyber-green'}`}>
                {stat.label.includes('冷漠') ? <Snowflake size={12} /> : stat.label.includes('金牌') ? <Sparkles size={12} /> : <ArrowUpRight size={12} />}
                {stat.change}
              </span>
            </div>
            <div className="mt-4">
              <p className="text-3xl font-bold text-white">{formatNumber(stat.value)}</p>
              <p className="text-sm text-gray-400 mt-1">{stat.label}</p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-panel p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <TrendingUp className="text-cyber-blue" size={20} />
              活跃度趋势
            </h2>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <Clock size={12} />
              最近 30 天
            </div>
          </div>
          <div className="h-64 flex items-end justify-between gap-1 px-4">
            {Array.from({ length: 30 }).map((_, i) => {
              const height = 30 + Math.random() * 70;
              return (
                <motion.div
                  key={i}
                  initial={{ height: 0 }}
                  animate={{ height: `${height}%` }}
                  transition={{ delay: i * 0.02, duration: 0.5 }}
                  className="flex-1 bg-gradient-to-t from-cyber-blue/60 to-cyber-purple/60 rounded-t hover:from-cyber-blue hover:to-cyber-purple transition-all duration-300 cursor-pointer group relative"
                >
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity px-2 py-1 bg-cyber-darker rounded text-xs whitespace-nowrap">
                    Day {i + 1}
                  </div>
                </motion.div>
              );
            })}
          </div>
          <div className="flex justify-between mt-4 text-xs text-gray-500 px-4">
            <span>30 天前</span>
            <span>今天</span>
          </div>
        </div>

        <div className="glass-panel p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Star className="text-cyber-yellow" size={20} />
              核心贡献者
            </h2>
            <Link to="/developers" className="text-xs text-cyber-blue hover:underline">
              查看全部
            </Link>
          </div>
          <div className="space-y-4">
            {topDevelopers.slice(0, 5).map((developer: Developer, index: number) => {
              const isGold = developer.codeStyleScore >= 80 && developer.friendlinessScore >= 75;
              const isCold = developer.friendlinessScore < 30;
              return (
                <motion.div
                  key={developer.id}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 + index * 0.1 }}
                >
                  <Link
                    to={`/developer/${developer.username}`}
                    className={`flex items-center gap-3 p-3 rounded-xl hover:bg-cyber-blue/5 transition-colors group ${isGold ? 'bg-yellow-900/10 border border-yellow-700/30' : isCold ? 'bg-slate-800/30 border border-slate-600/30' : ''}`}
                  >
                    <div className="relative">
                      <img
                        src={developer.avatarUrl}
                        alt={developer.username}
                        className="w-10 h-10 rounded-full border-2"
                        style={{
                          borderColor: isGold ? '#FACC15' : isCold ? '#64748B' : getActivityColor(developer.activityScore),
                          boxShadow: isGold ? '0 0 10px rgba(250, 204, 21, 0.4)' : 'none',
                        }}
                      />
                      <div className={`absolute -top-1 -left-1 w-5 h-5 rounded-full bg-cyber-darker border ${isGold ? 'border-yellow-500' : 'border-cyber-border'} flex items-center justify-center text-xs font-bold ${isGold ? 'text-yellow-300' : 'text-cyber-yellow'}`}>
                        {index + 1}
                      </div>
                      {(isGold || isCold) && (
                        <div className="absolute -bottom-1 -right-1 text-sm" title={isGold ? '金牌贡献者' : '冷漠贡献者'}>
                          {isGold ? '🏆' : '❄️'}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium truncate">{developer.name}</span>
                        <span className="text-gray-500 text-sm truncate">@{developer.username}</span>
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                        <span className="flex items-center gap-1">
                          <GitCommit size={12} className="text-cyber-green" />
                          {developer.commitCount}
                        </span>
                        <span className="flex items-center gap-1">
                          <GitPullRequest size={12} className="text-cyber-purple" />
                          {developer.prCount}
                        </span>
                        <span className="flex items-center gap-0.5 text-amber-300 font-mono">
                          <Sparkles size={11} /> {developer.codeStyleScore}
                        </span>
                        <span className="flex items-center gap-0.5 text-emerald-300 font-mono">
                          <Users size={11} /> {developer.friendlinessScore}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1 items-end">
                      <div className="w-16 h-2 bg-cyber-darker rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${developer.activityScore}%`,
                            backgroundColor: getActivityColor(developer.activityScore),
                          }}
                        />
                      </div>
                      <span className="text-[10px] text-gray-500">活跃度 {developer.activityScore}</span>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="glass-panel p-6">
        <h2 className="text-lg font-semibold mb-6 flex items-center gap-2">
          <Users className="text-cyber-purple" size={20} />
          关系类型分布
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { type: '代码评审', count: stats?.totalReviews || 0, color: 'cyber-purple', desc: 'REVIEW 关系' },
            { type: '共同作者', count: Math.floor((stats?.totalRelations || 0) * 0.3), color: 'cyber-blue', desc: 'CO_AUTHOR 关系' },
            { type: '评论互动', count: Math.floor((stats?.totalRelations || 0) * 0.4), color: 'cyber-green', desc: 'COMMENT 关系' },
            { type: '合并代码', count: Math.floor((stats?.totalRelations || 0) * 0.2), color: 'cyber-yellow', desc: 'MERGE 关系' },
          ].map((item, index) => (
            <motion.div
              key={item.type}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.5 + index * 0.1 }}
              className="p-4 rounded-xl bg-gradient-to-br from-cyber-panel to-cyber-darker border border-cyber-border"
            >
              <div className={`w-10 h-10 rounded-lg bg-${item.color}/20 flex items-center justify-center mb-3`}>
                <Network className={`text-${item.color}`} size={20} />
              </div>
              <p className="text-2xl font-bold text-white">{formatNumber(item.count)}</p>
              <p className="text-sm font-medium text-gray-300 mt-1">{item.type}</p>
              <p className="text-xs text-gray-500 mt-1">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
