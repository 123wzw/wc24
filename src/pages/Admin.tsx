import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Settings,
  Database,
  Play,
  Pause,
  RefreshCw,
  Trash2,
  Github,
  Clock,
  CheckCircle,
  AlertCircle,
  Loader,
  Key,
  FolderGit,
  BrainCircuit,
  Sliders,
  Zap,
  ToggleLeft,
  ToggleRight,
  Wand2
} from 'lucide-react';
import api from '../services/api.js';
import type { SyncStatus, RepoConfig, AIConfig } from '../types/index.js';

const Admin: React.FC = () => {
  const [config, setConfig] = useState<RepoConfig | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [isMockMode, setIsMockMode] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    owner: '',
    repo: '',
    githubToken: '',
    startDate: '',
    endDate: '',
    includeBranches: ['main'],
  });

  const [aiConfig, setAiConfig] = useState<AIConfig | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiForm, setAiForm] = useState({
    enabled: false,
    apiKey: '',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    temperature: 0.3,
    maxTokens: 1024,
  });

  useEffect(() => {
    fetchStatus();
    fetchAIConfig();
    const interval = setInterval(fetchStatus, 3000);
    return () => clearInterval(interval);
  }, []);

  const fetchAIConfig = async () => {
    try {
      const data = await api.getAIConfig();
      setAiConfig(data);
      setAiForm({
        enabled: data.enabled,
        apiKey: data.apiKey ? '••••••••••••••••' : '',
        baseUrl: data.baseUrl,
        model: data.model,
        temperature: data.temperature,
        maxTokens: data.maxTokens,
      });
    } catch (error) {
      console.error('Failed to fetch AI config:', error);
    }
  };

  const handleSaveAIConfig = async () => {
    setAiLoading(true);
    try {
      const toSave = { ...aiForm };
      if (toSave.apiKey === '••••••••••••••••') {
        delete toSave.apiKey;
      }
      await api.updateAIConfig(toSave);
      await fetchAIConfig();
    } catch (error) {
      console.error('Failed to save AI config:', error);
    } finally {
      setAiLoading(false);
    }
  };

  const handleRunAIAnalysis = async () => {
    setAiAnalyzing(true);
    try {
      await api.runAIAnalysis();
      await fetchStatus();
    } catch (error) {
      console.error('Failed to run AI analysis:', error);
    } finally {
      setAiAnalyzing(false);
    }
  };

  const fetchStatus = async () => {
    try {
      const [configData, statusData] = await Promise.all([
        api.getRepoConfig(),
        api.getSyncStatus(),
      ]);
      setConfig(configData);
      setSyncStatus(statusData.status);
      setIsMockMode(statusData.isMockMode);
      if (configData) {
        setFormData({
          owner: configData.owner || '',
          repo: configData.repo || '',
          githubToken: configData.githubToken ? '••••••••••••' : '',
          startDate: configData.startDate?.split('T')[0] || '',
          endDate: configData.endDate?.split('T')[0] || '',
          includeBranches: configData.includeBranches || ['main'],
        });
      }
    } catch (error) {
      console.error('Failed to fetch status:', error);
    }
  };

  const handleSaveConfig = async () => {
    setIsLoading(true);
    try {
      await api.updateRepoConfig(formData);
      await fetchStatus();
    } catch (error) {
      console.error('Failed to save config:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartSync = async () => {
    try {
      await api.startSync();
      await fetchStatus();
    } catch (error) {
      console.error('Failed to start sync:', error);
    }
  };

  const handleCancelSync = async () => {
    try {
      await api.cancelSync();
      await fetchStatus();
    } catch (error) {
      console.error('Failed to cancel sync:', error);
    }
  };

  const handleClearData = async () => {
    if (window.confirm('确定要清除所有数据吗？此操作不可撤销。')) {
      try {
        await api.clearData();
        await fetchStatus();
      } catch (error) {
        console.error('Failed to clear data:', error);
      }
    }
  };

  const getStatusIcon = (status: string) => {
    const icons = {
      IDLE: <CheckCircle size={16} className="text-gray-400" />,
      RUNNING: <Loader size={16} className="text-cyber-blue animate-spin" />,
      PAUSED: <Pause size={16} className="text-cyber-yellow" />,
      COMPLETED: <CheckCircle size={16} className="text-cyber-green" />,
      ERROR: <AlertCircle size={16} className="text-cyber-red" />,
    };
    return icons[status as keyof typeof icons] || <Clock size={16} />;
  };

  const getStatusLabel = (status: string) => {
    const labels = {
      IDLE: '空闲',
      RUNNING: '同步中',
      PAUSED: '已暂停',
      COMPLETED: '已完成',
      ERROR: '出错',
    };
    return labels[status as keyof typeof labels] || status;
  };

  const getPhaseLabel = (phase: string) => {
    const labels = {
      FETCHING_ISSUES: '正在获取 Issue...',
      FETCHING_PRS: '正在获取 Pull Request...',
      FETCHING_COMMITS: '正在获取 Commit...',
      PROCESSING: '正在处理数据...',
      SAVING: '正在保存到数据库...',
    };
    return labels[phase as keyof typeof labels] || phase;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Settings className="text-cyber-purple" size={26} />
          <span className="gradient-text">数据管理</span>
        </h1>
        <p className="text-gray-400 text-sm mt-1">配置 GitHub 仓库和数据同步设置</p>
      </div>

      {isMockMode && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 rounded-xl bg-cyber-yellow/10 border border-cyber-yellow/30"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="text-cyber-yellow flex-shrink-0 mt-0.5" size={20} />
            <div>
              <p className="font-medium text-cyber-yellow">当前运行在 Mock 数据模式</p>
              <p className="text-sm text-gray-400 mt-1">
                系统未连接到 Neo4j 数据库或缺少 GitHub Token。配置下方的仓库信息和 Token 后即可开始真实数据同步。
              </p>
            </div>
          </div>
        </motion.div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel p-6">
          <h2 className="text-lg font-semibold mb-6 flex items-center gap-2">
            <FolderGit className="text-cyber-blue" size={20} />
            GitHub 仓库配置
          </h2>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  仓库所有者
                </label>
                <input
                  type="text"
                  value={formData.owner}
                  onChange={(e) => setFormData({ ...formData, owner: e.target.value })}
                  placeholder="例如: facebook"
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  仓库名称
                </label>
                <input
                  type="text"
                  value={formData.repo}
                  onChange={(e) => setFormData({ ...formData, repo: e.target.value })}
                  placeholder="例如: react"
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                <Key size={14} />
                GitHub Token
              </label>
              <input
                type="password"
                value={formData.githubToken}
                onChange={(e) => setFormData({ ...formData, githubToken: e.target.value })}
                placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                className="input-field"
              />
              <p className="text-xs text-gray-500 mt-1.5">
                Token 需要 repo 权限以访问 Issue、PR 和 Commit 数据
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  开始日期 (可选)
                </label>
                <input
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  结束日期 (可选)
                </label>
                <input
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                包含分支 (逗号分隔)
              </label>
              <input
                type="text"
                value={formData.includeBranches.join(', ')}
                onChange={(e) => setFormData({ 
                  ...formData, 
                  includeBranches: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                })}
                placeholder="main, master, develop"
                className="input-field"
              />
            </div>

            <button
              onClick={handleSaveConfig}
              disabled={isLoading}
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader size={16} className="animate-spin" />
                  保存中...
                </>
              ) : (
                <>
                  <CheckCircle size={16} />
                  保存配置
                </>
              )}
            </button>
          </div>
        </div>

        <div className="space-y-6">
          <div className="glass-panel p-6">
            <h2 className="text-lg font-semibold mb-6 flex items-center gap-2">
              <Database className="text-cyber-green" size={20} />
              同步状态
            </h2>

            {syncStatus ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">当前状态</span>
                  <span className={`flex items-center gap-2 font-medium ${
                    syncStatus.status === 'RUNNING' ? 'text-cyber-blue' :
                    syncStatus.status === 'COMPLETED' ? 'text-cyber-green' :
                    syncStatus.status === 'ERROR' ? 'text-cyber-red' :
                    'text-gray-300'
                  }`}>
                    {getStatusIcon(syncStatus.status)}
                    {getStatusLabel(syncStatus.status)}
                  </span>
                </div>

                {syncStatus.status === 'RUNNING' && (
                  <div>
                    <div className="flex items-center justify-between text-sm mb-2">
                      <span className="text-gray-400">{getPhaseLabel(syncStatus.phase)}</span>
                      <span className="text-cyber-blue font-medium">{syncStatus.progress}%</span>
                    </div>
                    <div className="h-2 bg-cyber-darker rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-cyber-blue to-cyber-purple rounded-full transition-all duration-300"
                        style={{ width: `${syncStatus.progress}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-3 pt-2">
                  <div className="p-3 rounded-xl bg-cyber-darker/50 text-center">
                    <p className="text-xl font-bold text-cyber-yellow">{syncStatus.fetchedIssues}</p>
                    <p className="text-xs text-gray-500">Issue</p>
                  </div>
                  <div className="p-3 rounded-xl bg-cyber-darker/50 text-center">
                    <p className="text-xl font-bold text-cyber-purple">{syncStatus.fetchedPRs}</p>
                    <p className="text-xs text-gray-500">PR</p>
                  </div>
                  <div className="p-3 rounded-xl bg-cyber-darker/50 text-center">
                    <p className="text-xl font-bold text-cyber-green">{syncStatus.fetchedCommits}</p>
                    <p className="text-xs text-gray-500">Commit</p>
                  </div>
                </div>

                {syncStatus.message && (
                  <div className="p-3 rounded-xl bg-cyber-darker/50 text-sm text-gray-400">
                    {syncStatus.message}
                  </div>
                )}

                <div className="flex gap-3">
                  {syncStatus.status === 'RUNNING' ? (
                    <button
                      onClick={handleCancelSync}
                      className="btn-secondary flex-1 flex items-center justify-center gap-2"
                    >
                      <Pause size={16} />
                      取消同步
                    </button>
                  ) : (
                    <button
                      onClick={handleStartSync}
                      className="btn-primary flex-1 flex items-center justify-center gap-2"
                    >
                      <Play size={16} />
                      开始同步
                    </button>
                  )}
                  <button
                    onClick={fetchStatus}
                    className="btn-secondary flex items-center justify-center gap-2 px-4"
                  >
                    <RefreshCw size={16} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <Clock size={48} className="mx-auto mb-3 opacity-30" />
                <p>暂无同步任务</p>
                <button
                  onClick={handleStartSync}
                  className="btn-primary mt-4"
                >
                  开始首次同步
                </button>
              </div>
            )}
          </div>

          <div className="glass-panel p-6">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Trash2 className="text-cyber-red" size={20} />
              危险操作
            </h2>
            <p className="text-sm text-gray-400 mb-4">
              清除所有已同步的数据。此操作不会影响 GitHub 上的原始数据。
            </p>
            <button
              onClick={handleClearData}
              className="w-full px-6 py-2.5 bg-cyber-red/10 border border-cyber-red/30 text-cyber-red font-medium rounded-xl hover:bg-cyber-red/20 transition-all duration-300 flex items-center justify-center gap-2"
            >
              <Trash2 size={16} />
              清除所有数据
            </button>
          </div>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="glass-panel p-6"
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <BrainCircuit className="text-purple-400" size={20} />
            AI 开发者画像分析配置
            <span className="ml-2 px-2 py-0.5 rounded-full text-xs bg-purple-500/20 text-purple-300 border border-purple-500/30">
              新功能 Beta
            </span>
          </h2>
          <button
            onClick={() => setAiForm({ ...aiForm, enabled: !aiForm.enabled })}
            className="flex items-center gap-2 text-sm"
            title="启用/禁用 AI 分析"
          >
            {aiForm.enabled ? (
              <>
                <ToggleRight size={28} className="text-purple-400" />
                <span className="text-purple-300">已启用</span>
              </>
            ) : (
              <>
                <ToggleLeft size={28} className="text-gray-500" />
                <span className="text-gray-400">已禁用</span>
              </>
            )}
          </button>
        </div>

        {!aiForm.enabled && (
          <div className="mb-6 p-4 rounded-xl bg-slate-800/40 border border-slate-700/50 text-sm text-gray-400 flex items-start gap-3">
            <AlertCircle className="text-gray-500 flex-shrink-0 mt-0.5" size={18} />
            <div>
              <p className="text-gray-300 font-medium mb-1">AI 大模型分析未启用</p>
              <p className="text-xs">当前使用内置规则引擎进行评分分析（免费、低延迟）。配置并启用大模型后，可获得更精准的提交语义与情感分析。</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-1.5">
                <Key size={13} /> API Key
              </label>
              <input
                type="password"
                value={aiForm.apiKey}
                onChange={(e) => setAiForm({ ...aiForm, apiKey: e.target.value })}
                placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                className="input-field"
              />
              <p className="text-xs text-gray-500 mt-1.5">兼容 OpenAI 协议的 API Key（支持 DeepSeek、硅基流动、通义等）</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">API Base URL</label>
              <input
                type="text"
                value={aiForm.baseUrl}
                onChange={(e) => setAiForm({ ...aiForm, baseUrl: e.target.value })}
                placeholder="https://api.openai.com/v1"
                className="input-field"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">模型选择</label>
                <select
                  value={aiForm.model}
                  onChange={(e) => setAiForm({ ...aiForm, model: e.target.value })}
                  className="input-field"
                >
                  <option value="gpt-4o-mini">GPT-4o Mini（推荐）</option>
                  <option value="gpt-4o">GPT-4o</option>
                  <option value="deepseek-chat">DeepSeek-V3</option>
                  <option value="qwen-plus">Qwen Plus（通义）</option>
                  <option value="glm-4-flash">GLM-4 Flash（智谱）</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Max Tokens</label>
                <input
                  type="number"
                  min={512}
                  max={4096}
                  step={256}
                  value={aiForm.maxTokens}
                  onChange={(e) => setAiForm({ ...aiForm, maxTokens: Number(e.target.value) })}
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-gray-300 flex items-center gap-1.5">
                  <Sliders size={13} /> Temperature
                </label>
                <span className="text-xs font-mono text-purple-300 bg-purple-900/30 px-2 py-0.5 rounded">
                  {aiForm.temperature.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={aiForm.temperature}
                onChange={(e) => setAiForm({ ...aiForm, temperature: parseFloat(e.target.value) })}
                className="w-full accent-purple-500"
              />
              <div className="flex justify-between text-[10px] text-gray-500 mt-0.5">
                <span>严谨</span>
                <span>创意</span>
              </div>
            </div>

            <button
              onClick={handleSaveAIConfig}
              disabled={aiLoading}
              className="w-full btn-secondary flex items-center justify-center gap-2 border-purple-500/30 text-purple-200 hover:bg-purple-500/10"
            >
              {aiLoading ? (
                <>
                  <Loader size={16} className="animate-spin" />
                  保存中...
                </>
              ) : (
                <>
                  <CheckCircle size={16} />
                  保存 AI 配置
                </>
              )}
            </button>
          </div>

          <div className="space-y-4">
            <div className="p-5 rounded-xl bg-gradient-to-br from-purple-900/20 via-cyber-panel to-blue-900/20 border border-purple-800/30">
              <h3 className="text-sm font-semibold text-purple-300 mb-3 flex items-center gap-1.5">
                <Zap size={15} />
                手动触发 AI 分析
              </h3>
              <p className="text-xs text-gray-400 mb-4 leading-relaxed">
                对图数据库中的所有开发者重新执行画像分析：读取提交历史、Issue 评论语气、代码风格，
                生成最新的代码风格评分与友好度评分，并更新金牌/冷漠贡献者标签。
              </p>
              <button
                onClick={handleRunAIAnalysis}
                disabled={aiAnalyzing || isMockMode}
                className={`w-full px-4 py-2.5 rounded-xl font-medium flex items-center justify-center gap-2 transition-all ${
                  isMockMode
                    ? 'bg-slate-700/50 text-slate-400 cursor-not-allowed'
                    : aiAnalyzing
                    ? 'bg-purple-600/50 text-white'
                    : 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white shadow-lg shadow-purple-900/40'
                }`}
              >
                {aiAnalyzing ? (
                  <>
                    <Loader size={16} className="animate-spin" />
                    正在分析中，请稍候...
                  </>
                ) : (
                  <>
                    <Wand2 size={16} />
                    {isMockMode ? 'Mock 模式下无需重新分析' : '🧠 重新分析所有开发者'}
                  </>
                )}
              </button>
              {isMockMode && (
                <p className="mt-3 text-[11px] text-yellow-400/80 flex items-start gap-1.5">
                  <AlertCircle size={12} className="mt-0.5 flex-shrink-0" />
                  切换到真实 Neo4j 模式后可触发分析（当前内置规则已自动评分）
                </p>
              )}
            </div>

            {aiConfig && (
              <div className="p-4 rounded-xl bg-cyber-darker/50 border border-cyber-border space-y-3">
                <h4 className="text-xs text-gray-500 font-medium uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle size={11} className="text-green-400" />
                  当前生效的 AI 配置
                </h4>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-gray-500">启用状态</span>
                    <p className={`font-medium mt-0.5 ${aiConfig.enabled ? 'text-green-400' : 'text-slate-400'}`}>
                      {aiConfig.enabled ? '✅ 已启用大模型' : '⚙️ 规则引擎降级'}
                    </p>
                  </div>
                  <div>
                    <span className="text-gray-500">模型</span>
                    <p className="font-medium mt-0.5 text-purple-300 truncate">{aiConfig.model}</p>
                  </div>
                  <div>
                    <span className="text-gray-500">Base URL</span>
                    <p className="font-medium mt-0.5 text-cyber-blue truncate">{aiConfig.baseUrl}</p>
                  </div>
                  <div>
                    <span className="text-gray-500">API Key</span>
                    <p className="font-medium mt-0.5 text-amber-300">
                      {aiConfig.apiKey ? '🔑 已设置' : '未配置'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="p-4 rounded-xl bg-gradient-to-br from-slate-800/60 to-slate-900/60 border border-slate-700/50">
              <h4 className="text-xs font-semibold text-slate-300 mb-2">💡 阈值说明</h4>
              <ul className="text-[11px] text-gray-400 space-y-1.5 leading-relaxed">
                <li>
                  <span className="text-yellow-300 font-semibold">🏆 金牌贡献者：</span>
                  代码风格 ≥ 80 <b>且</b> 友好度 ≥ 75
                </li>
                <li>
                  <span className="text-slate-300 font-semibold">❄️ 冷漠贡献者：</span>
                  友好度 {'<'} 30（极少互动）
                </li>
                <li className="pt-1 text-gray-500 border-t border-slate-700/50">
                  评分基于：提交信息规范性、提交增量分布、评论情感词汇、评审参与度、协作广度
                </li>
              </ul>
            </div>
          </div>
        </div>
      </motion.div>

      <div className="glass-panel p-6">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Github className="text-gray-300" size={20} />
          当前配置
        </h2>
        {config ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-cyber-darker/50">
              <p className="text-xs text-gray-500 mb-1">仓库</p>
              <p className="font-medium text-white">{config.owner}/{config.repo}</p>
            </div>
            <div className="p-4 rounded-xl bg-cyber-darker/50">
              <p className="text-xs text-gray-500 mb-1">Token 状态</p>
              <p className={`font-medium ${config.githubToken ? 'text-cyber-green' : 'text-cyber-red'}`}>
                {config.githubToken ? '已配置' : '未配置'}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-cyber-darker/50">
              <p className="text-xs text-gray-500 mb-1">分支</p>
              <p className="font-medium text-white">{config.includeBranches.join(', ')}</p>
            </div>
            <div className="p-4 rounded-xl bg-cyber-darker/50">
              <p className="text-xs text-gray-500 mb-1">创建时间</p>
              <p className="font-medium text-gray-300 text-sm">
                {new Date(config.createdAt).toLocaleDateString('zh-CN')}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-gray-500 text-center py-4">暂无配置</p>
        )}
      </div>
    </div>
  );
};

export default Admin;
