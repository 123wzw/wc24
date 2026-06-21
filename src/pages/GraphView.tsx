import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Network, 
  Filter, 
  RefreshCw, 
  Download,
  Maximize2,
  Users,
  GitCommit,
  Activity
} from 'lucide-react';
import { useGraphStore } from '../store/useGraphStore.js';
import { getActivityColor, getNodeSize } from '../utils/graphColors.js';
import ForceGraph from '../components/ForceGraph/ForceGraph.js';
import type { Developer } from '../types/index.js';

const GraphView: React.FC = () => {
  const { graphData, isLoading, fetchGraph, filters, setFilters } = useGraphStore();
  const [showFilters, setShowFilters] = useState(false);
  const [localFilters, setLocalFilters] = useState(filters);

  useEffect(() => {
    fetchGraph();
  }, [fetchGraph]);

  const handleApplyFilters = () => {
    setFilters(localFilters);
    fetchGraph();
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    const reset = { minActivity: 0, minCommits: 0 };
    setLocalFilters(reset);
    setFilters(reset);
    fetchGraph();
  };

  if (isLoading && !graphData) {
    return (
      <div className="flex items-center justify-center h-[70vh]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-cyber-blue border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-400">正在加载关系图谱...</p>
          <p className="text-gray-500 text-sm mt-2">正在计算 {graphData?.metadata?.totalDevelopers || 0} 个节点的布局</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-120px)] flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Network className="text-cyber-blue" size={26} />
            <span className="gradient-text">开发者人脉图谱</span>
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            {graphData?.metadata?.projectName} · 
            <span className="text-cyber-blue ml-1">{graphData?.metadata?.totalDevelopers}</span> 位开发者 · 
            <span className="text-cyber-purple ml-1">{graphData?.metadata?.totalRelations}</span> 条协作关系
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`btn-secondary flex items-center gap-2 ${
              showFilters ? 'border-cyber-blue/50 text-cyber-blue' : ''
            }`}
          >
            <Filter size={16} />
            筛选
            {(localFilters.minActivity > 0 || localFilters.minCommits > 0) && (
              <span className="w-5 h-5 bg-cyber-blue text-white text-xs rounded-full flex items-center justify-center">
                !
              </span>
            )}
          </button>
          <button
            onClick={fetchGraph}
            className="btn-secondary flex items-center gap-2"
            disabled={isLoading}
          >
            <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
            刷新
          </button>
          <button className="btn-secondary flex items-center gap-2">
            <Download size={16} />
            导出
          </button>
          <button className="btn-secondary flex items-center gap-2">
            <Maximize2 size={16} />
            全屏
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: -20 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -20 }}
            className="glass-panel p-6 overflow-hidden"
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300 flex items-center gap-2">
                  <Activity size={14} className="text-cyber-pink" />
                  最低活跃度
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={localFilters.minActivity}
                  onChange={(e) => setLocalFilters({ ...localFilters, minActivity: Number(e.target.value) })}
                  className="w-full h-2 bg-cyber-darker rounded-lg appearance-none cursor-pointer accent-cyber-blue"
                />
                <div className="flex justify-between text-xs text-gray-500">
                  <span>0</span>
                  <span className="text-cyber-blue font-medium">{localFilters.minActivity}</span>
                  <span>100</span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300 flex items-center gap-2">
                  <GitCommit size={14} className="text-cyber-green" />
                  最低提交数
                </label>
                <input
                  type="range"
                  min="0"
                  max="500"
                  step="10"
                  value={localFilters.minCommits}
                  onChange={(e) => setLocalFilters({ ...localFilters, minCommits: Number(e.target.value) })}
                  className="w-full h-2 bg-cyber-darker rounded-lg appearance-none cursor-pointer accent-cyber-green"
                />
                <div className="flex justify-between text-xs text-gray-500">
                  <span>0</span>
                  <span className="text-cyber-green font-medium">{localFilters.minCommits}</span>
                  <span>500+</span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300 flex items-center gap-2">
                  <Users size={14} className="text-cyber-purple" />
                  关系类型
                </label>
                <div className="flex flex-wrap gap-2">
                  {['REVIEW', 'CO_AUTHOR', 'COMMENT', 'MERGE'].map((type) => (
                    <span
                      key={type}
                      className="px-2 py-1 text-xs rounded-lg bg-cyber-blue/10 text-cyber-blue border border-cyber-blue/30 cursor-pointer hover:bg-cyber-blue/20 transition-colors"
                    >
                      {type}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-end gap-3">
                <button
                  onClick={handleApplyFilters}
                  className="btn-primary flex-1"
                >
                  应用筛选
                </button>
                <button
                  onClick={handleResetFilters}
                  className="btn-secondary"
                >
                  重置
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 relative glass-panel overflow-hidden">
        {graphData ? (
          <>
            <ForceGraph graphData={graphData} />
            
            <div className="absolute bottom-4 left-4 glass-panel p-4 text-xs">
              <p className="text-gray-400 mb-2 font-medium">图例说明</p>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: getActivityColor(90) }} />
                  <span>高活跃度 (80-100)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: getActivityColor(60) }} />
                  <span>中活跃度 (40-80)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: getActivityColor(20) }} />
                  <span>低活跃度 (0-40)</span>
                </div>
                <div className="border-t border-cyber-border pt-2 mt-2">
                  <div className="flex items-center gap-2">
                    <svg width="20" height="4"><line x1="0" y1="2" x2="20" y2="2" stroke="#7c3aed" strokeWidth="2" strokeDasharray="4 2" /></svg>
                    <span className="text-cyber-purple">REVIEW 评审</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <svg width="20" height="4"><line x1="0" y1="2" x2="20" y2="2" stroke="#00d4ff" strokeWidth="2" /></svg>
                    <span className="text-cyber-blue">CO_AUTHOR 合著</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="absolute bottom-4 right-4 glass-panel p-4 text-xs">
              <p className="text-gray-400 mb-2 font-medium">节点大小 = 代码提交量</p>
              <div className="flex items-end gap-2 h-8">
                {[10, 50, 200].map((commits) => (
                  <div key={commits} className="flex flex-col items-center gap-1">
                    <div
                      className="rounded-full bg-cyber-blue/60 border border-cyber-blue"
                      style={{ width: getNodeSize(commits), height: getNodeSize(commits) }}
                    />
                    <span className="text-gray-500">{commits}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="absolute top-4 right-4 glass-panel p-3 text-xs text-gray-400">
              <p className="flex items-center gap-1.5 mb-1">
                <span className="w-2 h-2 bg-cyber-green rounded-full animate-pulse" />
                图谱渲染中
              </p>
              <p>
                <span className="text-cyber-blue">{graphData.nodes.length}</span> 节点 · 
                <span className="text-cyber-purple ml-1">{graphData.links.length}</span> 连线
              </p>
            </div>
          </>
        ) : (
          <div className="flex items-center justify-center h-full text-gray-500">
            <div className="text-center">
              <Network size={64} className="mx-auto mb-4 opacity-30" />
              <p>暂无图谱数据</p>
              <button onClick={fetchGraph} className="btn-primary mt-4">
                加载数据
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GraphView;
