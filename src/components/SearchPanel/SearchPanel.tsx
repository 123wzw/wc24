import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, User, GitCommit, GitPullRequest, MessageSquare, ChevronRight, Activity } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useGraphStore } from '../../store/useGraphStore.js';
import api from '../../services/api.js';
import type { SearchResult } from '../../types/index.js';
import { getActivityColor } from '../../utils/graphColors.js';

const SearchPanel: React.FC = () => {
  const navigate = useNavigate();
  const { isSearchOpen, setSearchOpen, searchQuery, setSearchQuery } = useGraphStore();
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSearchOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isSearchOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [searchQuery]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const data = await api.searchDevelopers(searchQuery, 10);
        setResults(data);
      } catch (error) {
        console.error('Search error:', error);
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchOpen(!isSearchOpen);
      }
      if (e.key === 'Escape' && isSearchOpen) {
        setSearchOpen(false);
      }
      if (isSearchOpen && results.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedIndex((prev) => (prev + 1) % results.length);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
        } else if (e.key === 'Enter' && results[selectedIndex]) {
          handleSelectDeveloper(results[selectedIndex]);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchOpen, results, selectedIndex, setSearchOpen]);

  const handleSelectDeveloper = (developer: SearchResult) => {
    navigate(`/developer/${developer.username}`);
    setSearchOpen(false);
    setSearchQuery('');
    setResults([]);
  };

  const closePanel = () => {
    setSearchOpen(false);
    setSearchQuery('');
    setResults([]);
  };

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

  return (
    <AnimatePresence>
      {isSearchOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
            onClick={closePanel}
          />
          <motion.div
            initial={{ opacity: 0, y: -50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -50, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed top-[15%] left-1/2 -translate-x-1/2 w-full max-w-2xl z-50 px-4"
          >
            <div className="glass-panel neon-border overflow-hidden">
              <div className="flex items-center gap-3 px-5 py-4 border-b border-cyber-border">
                <Search className="text-cyber-blue flex-shrink-0" size={22} />
                <input
                  ref={inputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索开发者用户名或姓名..."
                  className="flex-1 bg-transparent text-lg outline-none placeholder-gray-500"
                />
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <kbd className="px-2 py-1 bg-cyber-darker rounded border border-cyber-border">ESC</kbd>
                  <kbd className="px-2 py-1 bg-cyber-darker rounded border border-cyber-border">↑↓</kbd>
                  <kbd className="px-2 py-1 bg-cyber-darker rounded border border-cyber-border">↵</kbd>
                </div>
                <button
                  onClick={closePanel}
                  className="p-1.5 rounded-lg hover:bg-cyber-blue/10 text-gray-400 hover:text-cyber-blue transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="max-h-[400px] overflow-y-auto">
                {isLoading && (
                  <div className="px-5 py-8 text-center text-gray-500">
                    <div className="inline-block w-6 h-6 border-2 border-cyber-blue border-t-transparent rounded-full animate-spin mb-3" />
                    <p>正在搜索开发者...</p>
                  </div>
                )}

                {!isLoading && searchQuery && results.length === 0 && (
                  <div className="px-5 py-8 text-center text-gray-500">
                    <User size={48} className="mx-auto mb-3 opacity-30" />
                    <p>未找到匹配的开发者</p>
                    <p className="text-sm mt-1">尝试使用其他关键词搜索</p>
                  </div>
                )}

                {!isLoading && !searchQuery && (
                  <div className="px-5 py-8 text-center text-gray-500">
                    <Search size={48} className="mx-auto mb-3 opacity-30" />
                    <p>输入关键词开始搜索</p>
                    <p className="text-sm mt-1">支持按用户名、姓名模糊搜索</p>
                    <div className="mt-6 flex flex-wrap justify-center gap-2 text-xs">
                      <span className="px-3 py-1.5 bg-cyber-darker rounded-full border border-cyber-border">
                        快捷键: Ctrl + K
                      </span>
                      <span className="px-3 py-1.5 bg-cyber-darker rounded-full border border-cyber-border">
                        点击节点查看详情
                      </span>
                    </div>
                  </div>
                )}

                {results.map((developer, index) => (
                  <motion.div
                    key={developer.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.03 }}
                    onClick={() => handleSelectDeveloper(developer)}
                    className={`flex items-center gap-4 px-5 py-3.5 cursor-pointer transition-all duration-200 border-l-4 ${
                      index === selectedIndex
                        ? 'bg-cyber-blue/10 border-l-cyber-blue'
                        : 'hover:bg-cyber-blue/5 border-l-transparent'
                    }`}
                  >
                    <img
                      src={developer.avatarUrl}
                      alt={developer.username}
                      className="w-10 h-10 rounded-full border-2"
                      style={{ borderColor: getActivityColor(developer.activityScore) }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white truncate">{developer.name}</span>
                        <span className="text-gray-500 text-sm truncate">@{developer.username}</span>
                      </div>
                      <div className="flex items-center gap-4 mt-1 text-xs text-gray-400">
                        <span className="flex items-center gap-1">
                          <Activity size={12} style={{ color: getActivityColor(developer.activityScore) }} />
                          活跃度 {developer.activityScore}
                        </span>
                        <span className="flex items-center gap-1">
                          <GitCommit size={12} className="text-cyber-green" />
                          {developer.commitCount} 次提交
                        </span>
                      </div>
                    </div>
                    <ChevronRight size={18} className="text-gray-500 flex-shrink-0" />
                  </motion.div>
                ))}
              </div>

              {results.length > 0 && (
                <div className="px-5 py-3 border-t border-cyber-border text-xs text-gray-500 flex items-center justify-between">
                  <span>找到 {results.length} 个匹配的开发者</span>
                  <span>使用 ↑↓ 选择，Enter 查看详情</span>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default SearchPanel;
