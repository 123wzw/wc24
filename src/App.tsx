import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout/Layout.js';
import Dashboard from './pages/Dashboard.js';
import GraphView from './pages/GraphView.js';
import Developer from './pages/Developer.js';
import DevelopersList from './pages/DevelopersList.js';
import Admin from './pages/Admin.js';

export default function App() {
  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/graph" element={<GraphView />} />
          <Route path="/developers" element={<DevelopersList />} />
          <Route path="/developer/:username" element={<Developer />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={
            <div className="flex flex-col items-center justify-center h-[60vh]">
              <h1 className="text-6xl font-bold gradient-text mb-4">404</h1>
              <p className="text-gray-400 mb-6">页面未找到</p>
              <button onClick={() => window.location.href = '/'} className="btn-primary">
                返回首页
              </button>
            </div>
          } />
        </Routes>
      </Layout>
    </Router>
  );
}
