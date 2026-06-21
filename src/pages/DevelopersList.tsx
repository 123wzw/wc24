import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { 
  Users, 
  GitCommit, 
  GitPullRequest, 
  MessageSquare, 
  Activity,
  Search,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import api from '../services/api.js';
import { getActivityColor } from '../utils/graphColors.js';
import type { Developer } from '../types/index.js';

const DevelopersList: React.FC = () => {
  const [developers, setDevelopers] = useState<Developer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [perPage] = useState(20);
  const [total, setTotal] = useState(0);
  const [sortBy, setSortBy] = useState<'commitCount' | 'activityScore' | 'prCount' | 'reviewCount'>('commitCount');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const fetchDevelopers = async () => {
      setIsLoading(true);
      try {
        const data = await api.listDevelopers(page, perPage, sortBy, sortDir);
        setDevelopers(data.developers);
        setTotal(data.total);
      } catch (error) {
        console.error('Failed to fetch developers:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchDevelopers();
  }, [page, perPage, sortBy, sortDir]);

  const handleSort = (column: typeof sortBy) => {
    if (sortBy === column) {
      setSortDir(sortDir === 'desc' ? 'asc' : 'desc');
    } else {
      setSortBy(column);
      setSortDir('desc');
    }
  };

  const filteredDevelopers = developers.filter(dev =>
    dev.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    dev.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalPages = Math.ceil(total / perPage);

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const SortHeader = ({ column, label }: { column: typeof sortBy; label: string }) => (
    <button
      onClick={() => handleSort(column)}
      className="flex items-center gap-1 text-xs font-medium text-gray-400 hover:text-cyber-blue transition-colors"
    >
      {label}
      <ArrowUpDown size={12} className={sortBy === column ? 'text-cyber-blue' : 'opacity-50'} />
    </button>
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-cyber-blue border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-400">正在加载开发者列表...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users className="text-cyber-purple" size={26} />
            <span className="gradient-text">开发者列表</span>
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            共 {total} 位贡献者参与了项目开发
          </p>
        </div>
        <div className="relative w-full sm:w-80">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索开发者..."
            className="input-field pl-10"
          />
        </div>
      </div>

      <div className="glass-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-cyber-border">
                <th className="px-6 py-4 text-left">
                  <span className="text-xs font-medium text-gray-400">开发者</span>
                </th>
                <th className="px-6 py-4 text-left">
                  <SortHeader column="commitCount" label="代码提交" />
                </th>
                <th className="px-6 py-4 text-left">
                  <SortHeader column="prCount" label="Pull Request" />
                </th>
                <th className="px-6 py-4 text-left">
                  <span className="text-xs font-medium text-gray-400">Issue</span>
                </th>
                <th className="px-6 py-4 text-left">
                  <SortHeader column="reviewCount" label="代码评审" />
                </th>
                <th className="px-6 py-4 text-left">
                  <SortHeader column="activityScore" label="活跃度" />
                </th>
                <th className="px-6 py-4 text-left">
                  <span className="text-xs font-medium text-gray-400">首次贡献</span>
                </th>
                <th className="px-6 py-4 text-left">
                  <span className="text-xs font-medium text-gray-400">最近活跃</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cyber-border/50">
              {filteredDevelopers.map((developer, index) => (
                <motion.tr
                  key={developer.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.03 }}
                  className="hover:bg-cyber-blue/5 transition-colors group"
                >
                  <td className="px-6 py-4">
                    <Link
                      to={`/developer/${developer.username}`}
                      className="flex items-center gap-3"
                    >
                      <img
                        src={developer.avatarUrl}
                        alt={developer.username}
                        className="w-9 h-9 rounded-full border-2"
                        style={{ borderColor: getActivityColor(developer.activityScore) }}
                      />
                      <div>
                        <p className="font-medium text-white group-hover:text-cyber-blue transition-colors">
                          {developer.name}
                        </p>
                        <p className="text-xs text-gray-500">@{developer.username}</p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-6 py-4">
                    <span className="flex items-center gap-1.5 text-sm">
                      <GitCommit size={14} className="text-cyber-green" />
                      <span className="text-white font-medium">{developer.commitCount}</span>
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="flex items-center gap-1.5 text-sm">
                      <GitPullRequest size={14} className="text-cyber-purple" />
                      <span className="text-white font-medium">{developer.prCount}</span>
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="flex items-center gap-1.5 text-sm">
                      <MessageSquare size={14} className="text-cyber-yellow" />
                      <span className="text-white font-medium">{developer.issueCount}</span>
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="flex items-center gap-1.5 text-sm">
                      <Activity size={14} className="text-cyber-pink" />
                      <span className="text-white font-medium">{developer.reviewCount}</span>
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-2 bg-cyber-darker rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${developer.activityScore}%`,
                            backgroundColor: getActivityColor(developer.activityScore),
                          }}
                        />
                      </div>
                      <span
                        className="text-sm font-medium"
                        style={{ color: getActivityColor(developer.activityScore) }}
                      >
                        {developer.activityScore}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-400">
                    {formatDate(developer.firstContributionAt)}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-400">
                    {formatDate(developer.lastContributionAt)}
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredDevelopers.length === 0 && (
          <div className="py-12 text-center text-gray-500">
            <Users size={48} className="mx-auto mb-3 opacity-30" />
            <p>未找到匹配的开发者</p>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-cyber-border">
            <p className="text-sm text-gray-400">
              显示 {(page - 1) * perPage + 1} - {Math.min(page * perPage, total)} 条，共 {total} 条
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-2 rounded-lg border border-cyber-border text-gray-400 hover:text-cyber-blue hover:border-cyber-blue/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum = i + 1;
                if (totalPages > 5) {
                  if (page > 3) {
                    pageNum = page - 2 + i;
                  }
                  if (page > totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  }
                }
                return (
                  <button
                    key={pageNum}
                    onClick={() => setPage(pageNum)}
                    className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
                      page === pageNum
                        ? 'bg-cyber-blue text-white'
                        : 'border border-cyber-border text-gray-400 hover:text-cyber-blue hover:border-cyber-blue/50'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="p-2 rounded-lg border border-cyber-border text-gray-400 hover:text-cyber-blue hover:border-cyber-blue/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DevelopersList;
