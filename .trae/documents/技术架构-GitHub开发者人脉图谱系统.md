## 1. 架构设计

本系统采用前后端分离架构，后端负责GitHub数据抓取、图谱构建和Neo4j存储，前端负责力导向图可视化和交互。整体架构如下：

```mermaid
flowchart TB
    subgraph "前端层"
        A["React 18 + Vite"]
        B["D3.js 力导向图"]
        C["搜索面板"]
        D["开发者详情页"]
        E["TailwindCSS 3"]
    end
    
    subgraph "后端层"
        F["Node.js + Express 4"]
        G["GitHub API 客户端"]
        H["数据清洗引擎"]
        I["图谱构建器"]
        J["Neo4j 驱动"]
    end
    
    subgraph "数据层"
        K["Neo4j 图数据库"]
        L["SQLite 配置存储"]
    end
    
    subgraph "外部服务"
        M["GitHub REST API v3"]
        N["GitHub GraphQL API v4"]
    end
    
    A <-->|REST API| F
    G --> M
    G --> N
    G --> H
    H --> I
    I --> J
    J --> K
    F --> L
    F --> J
    B --> A
    C --> A
    D --> A
    E --> A
```

---

## 2. 技术选型说明

### 2.1 前端技术栈
- **框架**: React 18 + TypeScript
- **构建工具**: Vite 5
- **样式方案**: TailwindCSS 3
- **图谱可视化**: D3.js v7 (力导向图)
- **状态管理**: Zustand
- **路由**: React Router v6
- **UI组件**: Headless UI + Heroicons
- **动画**: Framer Motion
- **图表**: Recharts

### 2.2 后端技术栈
- **运行时**: Node.js 20+
- **Web框架**: Express 4
- **类型系统**: TypeScript
- **GitHub API**: Octokit (@octokit/rest + @octokit/graphql)
- **Neo4j驱动**: neo4j-driver
- **任务队列**: Bull (基于Redis)
- **缓存**: Redis
- **配置存储**: SQLite + better-sqlite3
- **日志**: Winston

### 2.3 数据库
- **图数据库**: Neo4j 5.x (社区版)
- **配置数据库**: SQLite 3
- **缓存/队列**: Redis 7

---

## 3. 目录结构

```
wc24/
├── .trae/documents/              # 文档目录
├── frontend/                     # 前端项目
│   ├── src/
│   │   ├── components/           # 公共组件
│   │   │   ├── ForceGraph/       # 力导向图组件
│   │   │   ├── SearchPanel/      # 搜索面板组件
│   │   │   └── Layout/           # 布局组件
│   │   ├── pages/                # 页面
│   │   │   ├── Dashboard.tsx     # 首页仪表盘
│   │   │   ├── GraphView.tsx     # 图谱可视化页
│   │   │   ├── Developer.tsx     # 开发者详情页
│   │   │   └── Admin.tsx         # 数据管理页
│   │   ├── store/                # 状态管理
│   │   ├── services/             # API服务
│   │   ├── types/                # 类型定义
│   │   └── utils/                # 工具函数
│   ├── package.json
│   └── vite.config.ts
├── backend/                      # 后端项目
│   ├── src/
│   │   ├── controllers/          # 控制器
│   │   │   ├── graph.controller.ts
│   │   │   ├── developer.controller.ts
│   │   │   └── admin.controller.ts
│   │   ├── services/             # 业务逻辑
│   │   │   ├── github.service.ts       # GitHub数据抓取
│   │   │   ├── dataclean.service.ts    # 数据清洗
│   │   │   ├── graphbuilder.service.ts # 图谱构建
│   │   │   └── neo4j.service.ts        # Neo4j操作
│   │   ├── models/               # 数据模型
│   │   ├── routes/               # 路由定义
│   │   ├── middleware/           # 中间件
│   │   ├── jobs/                 # 定时任务
│   │   ├── config/               # 配置
│   │   └── server.ts             # 入口
│   ├── package.json
│   └── tsconfig.json
├── docker-compose.yml            # Docker编排
└── README.md
```

---

## 4. 路由定义

### 4.1 前端路由

| 路由路径 | 页面组件 | 权限 | 说明 |
|---------|---------|------|------|
| `/` | Dashboard | 公开 | 首页仪表盘 |
| `/graph` | GraphView | 公开 | 图谱可视化页 |
| `/developer/:username` | Developer | 公开 | 开发者详情页 |
| `/admin` | Admin | 需Token | 数据管理页 |
| `/search` | SearchResults | 公开 | 搜索结果页 |

### 4.2 后端API路由

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/stats` | 获取项目统计数据 |
| GET | `/api/graph` | 获取完整图谱数据 |
| GET | `/api/graph/subgraph/:username` | 获取以开发者为中心的子图 |
| GET | `/api/developers` | 获取开发者列表（分页） |
| GET | `/api/developers/:username` | 获取开发者详情 |
| GET | `/api/developers/:username/history` | 获取开发者贡献历史 |
| GET | `/api/developers/search?q=xxx` | 搜索开发者 |
| GET | `/api/developers/top?limit=10` | 获取Top贡献者 |
| POST | `/api/admin/repo/config` | 配置GitHub仓库信息 |
| GET | `/api/admin/repo/config` | 获取仓库配置 |
| POST | `/api/admin/sync/start` | 触发数据同步 |
| GET | `/api/admin/sync/status` | 获取同步状态 |
| POST | `/api/admin/sync/cancel` | 取消同步任务 |
| DELETE | `/api/admin/data/clear` | 清空图谱数据 |

---

## 5. API数据结构定义

### 5.1 核心类型定义

```typescript
// 开发者节点
interface Developer {
  id: string;
  username: string;
  name: string;
  avatarUrl: string;
  githubUrl: string;
  commitCount: number;
  prCount: number;
  issueCount: number;
  reviewCount: number;
  activityScore: number; // 0-100 活跃度
  firstContributionAt: string;
  lastContributionAt: string;
}

// 协作关系边
interface Collaboration {
  id: string;
  source: string; // 开发者username
  target: string; // 开发者username
  type: 'REVIEW' | 'CO_AUTHOR' | 'COMMENT' | 'MERGE';
  weight: number; // 关系权重
  count: number; // 交互次数
  lastInteractionAt: string;
}

// 图谱数据
interface GraphData {
  nodes: Developer[];
  links: Collaboration[];
  metadata: {
    projectName: string;
    lastSyncAt: string;
    totalDevelopers: number;
    totalRelations: number;
  };
}

// 贡献记录
interface Contribution {
  id: string;
  type: 'COMMIT' | 'PR' | 'ISSUE' | 'REVIEW' | 'COMMENT';
  title: string;
  url: string;
  createdAt: string;
  repository: string;
  additions?: number;
  deletions?: number;
}

// 同步状态
interface SyncStatus {
  id: string;
  status: 'IDLE' | 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'ERROR';
  progress: number;
  phase: 'FETCHING_ISSUES' | 'FETCHING_PRS' | 'FETCHING_COMMITS' | 'PROCESSING' | 'SAVING';
  message: string;
  fetchedIssues: number;
  fetchedPRs: number;
  fetchedCommits: number;
  processedDevelopers: number;
  createdAt: string;
  updatedAt: string;
}

// 仓库配置
interface RepoConfig {
  id: string;
  owner: string;
  repo: string;
  githubToken: string;
  startDate?: string;
  endDate?: string;
  includeBranches: string[];
  createdAt: string;
  updatedAt: string;
}
```

### 5.2 API响应格式

```typescript
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  timestamp: string;
}
```

---

## 6. 服务端架构

```mermaid
flowchart LR
    subgraph "API 层"
        A["Express Routes"] --> B["Controllers"]
    end
    
    subgraph "业务逻辑层"
        B --> C["GitHub Service"]
        B --> D["Graph Service"]
        B --> E["Admin Service"]
    end
    
    subgraph "核心处理层"
        C --> F["Octokit API Client"]
        C --> G["Data Clean Service"]
        G --> H["Graph Builder Service"]
        H --> I["Neo4j Service"]
    end
    
    subgraph "数据持久层"
        I --> J["Neo4j Graph DB"]
        K["Config Service"] --> L["SQLite"]
    end
    
    subgraph "任务队列层"
        M["Bull Queue"] --> N["Sync Worker"]
        N --> C
    end
    
    subgraph "缓存层"
        O["Redis Cache"]
    end
    
    B --> O
    I --> O
```

---

## 7. 数据模型

### 7.1 Neo4j 图数据模型

```mermaid
erDiagram
    DEVELOPER {
        string id PK
        string username
        string name
        string avatarUrl
        string githubUrl
        int commitCount
        int prCount
        int issueCount
        int reviewCount
        float activityScore
        datetime firstContributionAt
        datetime lastContributionAt
    }
    
    REPOSITORY {
        string id PK
        string fullName
        string description
        string owner
        string name
        int starCount
        int forkCount
    }
    
    ISSUE {
        string id PK
        int number
        string title
        string state
        datetime createdAt
        datetime closedAt
    }
    
    PULL_REQUEST {
        string id PK
        int number
        string title
        string state
        int additions
        int deletions
        datetime createdAt
        datetime mergedAt
    }
    
    COMMIT {
        string id PK
        string sha
        string message
        int additions
        int deletions
        datetime committedAt
    }
    
    DEVELOPER ||--o{ ISSUE : "CREATED"
    DEVELOPER ||--o{ PULL_REQUEST : "AUTHOR"
    DEVELOPER ||--o{ COMMIT : "COMMITTED"
    DEVELOPER ||--o{ PULL_REQUEST : "REVIEWED"
    DEVELOPER ||--o{ ISSUE : "COMMENTED"
    PULL_REQUEST ||--o{ COMMIT : "CONTAINS"
    REPOSITORY ||--o{ ISSUE : "HAS"
    REPOSITORY ||--o{ PULL_REQUEST : "HAS"
    REPOSITORY ||--o{ COMMIT : "HAS"
    DEVELOPER }o--o{ DEVELOPER : "COLLABORATED"
```

### 7.2 Neo4j 关系类型

| 关系类型 | 起点 | 终点 | 属性 | 说明 |
|---------|------|------|------|------|
| `CREATED` | Developer | Issue | {count, firstAt, lastAt} | 开发者创建Issue |
| `AUTHOR` | Developer | PullRequest | {count, firstAt, lastAt} | 开发者提交PR |
| `COMMITTED` | Developer | Commit | {additions, deletions} | 开发者提交代码 |
| `REVIEWED` | Developer | PullRequest | {count, state, firstAt, lastAt} | 开发者评审PR |
| `COMMENTED` | Developer | Issue \| PR | {count, firstAt, lastAt} | 开发者评论 |
| `MERGED` | Developer | PullRequest | {count} | 开发者合并PR |
| `COLLABORATED` | Developer | Developer | {type, weight, count} | 开发者协作关系 |
| `HAS` | Repository | Issue \| PR \| Commit | - | 仓库包含 |
| `CONTAINS` | PullRequest | Commit | - | PR包含提交 |

### 7.3 索引与约束

```cypher
// 开发者节点约束
CREATE CONSTRAINT developer_id_unique IF NOT EXISTS FOR (d:Developer) REQUIRE d.id IS UNIQUE;
CREATE CONSTRAINT developer_username_unique IF NOT EXISTS FOR (d:Developer) REQUIRE d.username IS UNIQUE;

// 仓库节点约束
CREATE CONSTRAINT repo_id_unique IF NOT EXISTS FOR (r:Repository) REQUIRE r.id IS UNIQUE;
CREATE CONSTRAINT repo_fullname_unique IF NOT EXISTS FOR (r:Repository) REQUIRE r.fullName IS UNIQUE;

// 索引 - 提升查询性能
CREATE INDEX developer_activity IF NOT EXISTS FOR (d:Developer) ON (d.activityScore);
CREATE INDEX developer_commits IF NOT EXISTS FOR (d:Developer) ON (d.commitCount);
CREATE INDEX issue_number IF NOT EXISTS FOR (i:Issue) ON (i.number);
CREATE INDEX pr_number IF NOT EXISTS FOR (pr:PullRequest) ON (pr.number);
CREATE INDEX commit_sha IF NOT EXISTS FOR (c:Commit) ON (c.sha);
CREATE FULLTEXT INDEX developer_search IF NOT EXISTS FOR (d:Developer) ON EACH [d.username, d.name];
```

---

## 8. 核心算法

### 8.1 活跃度计算

```typescript
/**
 * 计算开发者活跃度得分 (0-100)
 * 权重分配：提交代码40%，PR30%，评审15%，Issue15%
 * 时间衰减：近30天贡献权重为1.0，超过按指数衰减
 */
function calculateActivityScore(developer: Developer, contributions: Contribution[]): number {
  const now = Date.now();
  const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
  
  let weightedSum = 0;
  let maxPossibleSum = 0;
  
  contributions.forEach(contribution => {
    const age = now - new Date(contribution.createdAt).getTime();
    const decayFactor = Math.exp(-age / (THIRTY_DAYS * Math.log(2)));
    
    let weight = 0;
    switch (contribution.type) {
      case 'COMMIT': weight = 4; break;
      case 'PR': weight = 3; break;
      case 'REVIEW': weight = 1.5; break;
      case 'ISSUE': weight = 1.5; break;
    }
    
    weightedSum += weight * decayFactor;
    maxPossibleSum += weight;
  });
  
  return Math.min(100, (weightedSum / maxPossibleSum) * 100);
}
```

### 8.2 协作关系提取

```typescript
/**
 * 从PR评审记录中提取REVIEW关系
 * 从共同提交记录中提取CO_AUTHOR关系
 * 从评论互动中提取COMMENT关系
 */
function extractCollaborations(
  pullRequests: PRWithReviews[],
  commits: CommitWithAuthor[],
  comments: Comment[]
): Collaboration[] {
  const collaborationMap = new Map<string, Collaboration>();
  
  // 处理PR评审关系
  pullRequests.forEach(pr => {
    pr.reviews.forEach(review => {
      const key = `${review.reviewer.username}|${pr.author.username}|REVIEW`;
      const existing = collaborationMap.get(key);
      if (existing) {
        existing.count++;
        existing.weight += 1;
        existing.lastInteractionAt = review.submittedAt;
      } else {
        collaborationMap.set(key, {
          id: key,
          source: review.reviewer.username,
          target: pr.author.username,
          type: 'REVIEW',
          weight: 1,
          count: 1,
          lastInteractionAt: review.submittedAt
        });
      }
    });
  });
  
  // 处理共同提交关系
  // 处理评论互动关系...
  
  return Array.from(collaborationMap.values());
}
```

---

## 9. 配置与部署

### 9.1 环境变量

```dotenv
# 后端
NODE_ENV=development
PORT=3001

# Neo4j
NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=devpass123

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# SQLite
SQLITE_PATH=./data/config.db

# CORS
CORS_ORIGIN=http://localhost:5173

# 限流
RATE_LIMIT_WINDOW=15m
RATE_LIMIT_MAX=100
```

### 9.2 Docker Compose 配置

```yaml
version: '3.8'
services:
  neo4j:
    image: neo4j:5.16-community
    ports:
      - "7474:7474"
      - "7687:7687"
    environment:
      NEO4J_AUTH: neo4j/devpass123
      NEO4J_apoc_export_file_enabled: "true"
      NEO4J_apoc_import_file_enabled: "true"
    volumes:
      - neo4j_data:/data
  
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
  
  backend:
    build: ./backend
    ports:
      - "3001:3001"
    depends_on:
      - neo4j
      - redis
    environment:
      NEO4J_URI: bolt://neo4j:7687
      REDIS_HOST: redis
  
  frontend:
    build: ./frontend
    ports:
      - "80:80"
    depends_on:
      - backend

volumes:
  neo4j_data:
```
