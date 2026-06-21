import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import config from '../config/index.js';
import type { RepoConfig, SyncStatus } from '../../src/types/index.js';

let db: Database.Database | null = null;

export function initConfigDB(): void {
  const dbDir = path.dirname(config.sqlite.path);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  db = new Database(config.sqlite.path);
  db.pragma('journal_mode = WAL');
  
  db.exec(`
    CREATE TABLE IF NOT EXISTS repo_config (
      id TEXT PRIMARY KEY,
      owner TEXT NOT NULL,
      repo TEXT NOT NULL,
      github_token TEXT NOT NULL,
      start_date TEXT,
      end_date TEXT,
      include_branches TEXT DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sync_status (
      id TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      progress REAL DEFAULT 0,
      phase TEXT,
      message TEXT,
      fetched_issues INTEGER DEFAULT 0,
      fetched_prs INTEGER DEFAULT 0,
      fetched_commits INTEGER DEFAULT 0,
      processed_developers INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sync_status_created ON sync_status(created_at DESC);
  `);

  const defaultConfig = db.prepare('SELECT COUNT(*) as count FROM repo_config').get() as { count: number };
  if (defaultConfig.count === 0) {
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO repo_config (id, owner, repo, github_token, include_branches, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      'default',
      'facebook',
      'react',
      '',
      JSON.stringify(['main']),
      now,
      now
    );
  }
}

export function closeConfigDB(): void {
  if (db) {
    db.close();
    db = null;
  }
}

export function getRepoConfig(): RepoConfig | null {
  if (!db) return null;
  const row = db.prepare('SELECT * FROM repo_config ORDER BY created_at DESC LIMIT 1').get() as any;
  if (!row) return null;

  return {
    id: row.id,
    owner: row.owner,
    repo: row.repo,
    githubToken: row.github_token,
    startDate: row.start_date,
    endDate: row.end_date,
    includeBranches: JSON.parse(row.include_branches || '[]'),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function saveRepoConfig(configData: Omit<RepoConfig, 'id' | 'createdAt' | 'updatedAt'>): RepoConfig {
  if (!db) throw new Error('Database not initialized');
  
  const now = new Date().toISOString();
  const existing = getRepoConfig();
  const id = existing?.id || 'default';

  db.prepare(`
    INSERT OR REPLACE INTO repo_config 
    (id, owner, repo, github_token, start_date, end_date, include_branches, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    configData.owner,
    configData.repo,
    configData.githubToken,
    configData.startDate,
    configData.endDate,
    JSON.stringify(configData.includeBranches),
    existing?.createdAt || now,
    now
  );

  return {
    id,
    ...configData,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
}

export function createSyncStatus(): SyncStatus {
  if (!db) throw new Error('Database not initialized');
  
  const now = new Date().toISOString();
  const id = `sync-${Date.now()}`;

  db.prepare(`
    INSERT INTO sync_status 
    (id, status, progress, phase, message, fetched_issues, fetched_prs, fetched_commits, processed_developers, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, 'IDLE', 0, null, 'Sync task created', 0, 0, 0, 0, now, now);

  return getSyncStatus(id)!;
}

export function updateSyncStatus(id: string, updates: Partial<Omit<SyncStatus, 'id' | 'createdAt'>>): SyncStatus {
  if (!db) throw new Error('Database not initialized');
  
  const now = new Date().toISOString();
  const fields: string[] = [];
  const values: any[] = [];

  if (updates.status !== undefined) { fields.push('status = ?'); values.push(updates.status); }
  if (updates.progress !== undefined) { fields.push('progress = ?'); values.push(updates.progress); }
  if (updates.phase !== undefined) { fields.push('phase = ?'); values.push(updates.phase); }
  if (updates.message !== undefined) { fields.push('message = ?'); values.push(updates.message); }
  if (updates.fetchedIssues !== undefined) { fields.push('fetched_issues = ?'); values.push(updates.fetchedIssues); }
  if (updates.fetchedPRs !== undefined) { fields.push('fetched_prs = ?'); values.push(updates.fetchedPRs); }
  if (updates.fetchedCommits !== undefined) { fields.push('fetched_commits = ?'); values.push(updates.fetchedCommits); }
  if (updates.processedDevelopers !== undefined) { fields.push('processed_developers = ?'); values.push(updates.processedDevelopers); }
  
  fields.push('updated_at = ?');
  values.push(now);
  values.push(id);

  db.prepare(`UPDATE sync_status SET ${fields.join(', ')} WHERE id = ?`).run(...values);

  return getSyncStatus(id)!;
}

export function getSyncStatus(id: string): SyncStatus | null {
  if (!db) return null;
  const row = db.prepare('SELECT * FROM sync_status WHERE id = ?').get(id) as any;
  if (!row) return null;

  return {
    id: row.id,
    status: row.status as SyncStatus['status'],
    progress: row.progress,
    phase: row.phase as SyncStatus['phase'],
    message: row.message,
    fetchedIssues: row.fetched_issues,
    fetchedPRs: row.fetched_prs,
    fetchedCommits: row.fetched_commits,
    processedDevelopers: row.processed_developers,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getLatestSyncStatus(): SyncStatus | null {
  if (!db) return null;
  const row = db.prepare('SELECT * FROM sync_status ORDER BY created_at DESC LIMIT 1').get() as any;
  if (!row) return null;

  return {
    id: row.id,
    status: row.status as SyncStatus['status'],
    progress: row.progress,
    phase: row.phase as SyncStatus['phase'],
    message: row.message,
    fetchedIssues: row.fetched_issues,
    fetchedPRs: row.fetched_prs,
    fetchedCommits: row.fetched_commits,
    processedDevelopers: row.processed_developers,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
