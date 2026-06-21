import React from 'react';
import { motion } from 'framer-motion';
import { NavLink, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Network, 
  Users, 
  Settings, 
  Search, 
  Github, 
  Database,
  Menu,
  X
} from 'lucide-react';
import SearchPanel from '../SearchPanel/SearchPanel.js';
import { useGraphStore } from '../../store/useGraphStore.js';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const location = useLocation();
  const { setSearchOpen, stats } = useGraphStore();
  const [sidebarOpen, setSidebarOpen] = React.useState(true);

  const navItems = [
    { path: '/', icon: LayoutDashboard, label: '仪表盘' },
    { path: '/graph', icon: Network, label: '关系图谱' },
    { path: '/developers', icon: Users, label: '开发者列表' },
    { path: '/admin', icon: Settings, label: '数据管理' },
  ];

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SearchPanel />
      
      <header className="glass-panel border-b border-cyber-border sticky top-0 z-40">
        <div className="flex items-center justify-between px-6 py-3">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 rounded-lg hover:bg-cyber-blue/10 text-gray-400 hover:text-cyber-blue transition-colors lg:hidden"
            >
              {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Network className="text-cyber-blue" size={28} />
                <div className="absolute -top-1 -right-1 w-3 h-3 bg-cyber-green rounded-full animate-pulse" />
              </div>
              <div>
                <h1 className="text-xl font-bold gradient-text">DevGraph</h1>
                <p className="text-xs text-gray-500">GitHub 开发者人脉图谱</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 px-4 py-2 glass-panel-hover text-sm text-gray-400 hover:text-gray-200"
            >
              <Search size={16} />
              <span className="hidden sm:inline">搜索开发者...</span>
              <kbd className="hidden sm:inline px-2 py-0.5 text-xs bg-cyber-darker rounded border border-cyber-border ml-2">
                Ctrl K
              </kbd>
            </button>

            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 rounded-lg hover:bg-cyber-blue/10 text-gray-400 hover:text-cyber-blue transition-colors"
            >
              <Github size={20} />
            </a>

            {stats && (
              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 glass-panel">
                <Database size={14} className="text-cyber-green" />
                <span className="text-xs text-gray-400">
                  <span className="text-cyber-green font-medium">{stats.totalDevelopers}</span> 开发者
                </span>
                <span className="text-gray-600">|</span>
                <span className="text-xs text-gray-400">
                  <span className="text-cyber-blue font-medium">{stats.totalRelations}</span> 关系
                </span>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <aside
          className={`${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          } fixed lg:relative lg:translate-x-0 z-30 w-64 h-[calc(100vh-73px)] glass-panel border-r border-cyber-border transition-transform duration-300`}
        >
          <nav className="p-4 space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`nav-link flex items-center gap-3 ${
                  isActive(item.path) ? 'nav-link-active' : ''
                }`}
              >
                <item.icon size={18} />
                <span>{item.label}</span>
                {isActive(item.path) && (
                  <motion.div
                    layoutId="activeNav"
                    className="ml-auto w-1.5 h-1.5 bg-cyber-blue rounded-full"
                  />
                )}
              </NavLink>
            ))}
          </nav>

          <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-cyber-border">
            <div className="glass-panel-hover p-4">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 bg-cyber-green rounded-full animate-pulse" />
                <span className="text-sm font-medium">系统状态</span>
              </div>
              <div className="space-y-1.5 text-xs text-gray-400">
                <div className="flex justify-between">
                  <span>数据模式</span>
                  <span className="text-cyber-blue">Mock Demo</span>
                </div>
                <div className="flex justify-between">
                  <span>最后同步</span>
                  <span className="text-gray-300">刚刚</span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-20 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;
