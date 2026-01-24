-- ============================================
-- Node Database Schema for Supabase
-- Run this in the Supabase SQL Editor
-- ============================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 1. PROFILES TABLE (extends auth.users)
-- ============================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  avatar_url TEXT,
  github_username TEXT,
  github_access_token TEXT, -- Will be encrypted
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Trigger to create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for new user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- 2. PROJECTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  github_repo_url TEXT,
  github_repo_owner TEXT,
  github_repo_name TEXT,
  install_command TEXT DEFAULT 'npm install',
  build_command TEXT DEFAULT 'npm run build',
  test_command TEXT DEFAULT 'npm test',
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused', 'archived')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_projects_user_id ON projects(user_id);

-- ============================================
-- 3. REDDIT SOURCES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS reddit_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE UNIQUE,
  subreddits TEXT[] DEFAULT '{}',
  keywords TEXT[] DEFAULT '{}',
  thread_urls TEXT[] DEFAULT '{}',
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_reddit_sources_project_id ON reddit_sources(project_id);

-- ============================================
-- 4. FEEDBACK ITEMS TABLE (from Reddit)
-- ============================================
CREATE TABLE IF NOT EXISTS feedback_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  external_id TEXT NOT NULL,
  source_type TEXT CHECK (source_type IN ('subreddit', 'thread_url')),
  source_id TEXT,
  type TEXT CHECK (type IN ('post', 'comment')),
  parent_external_id TEXT,
  subreddit TEXT,
  title TEXT,
  body TEXT,
  author TEXT,
  url TEXT,
  score INTEGER DEFAULT 0,
  num_comments INTEGER DEFAULT 0,
  created_utc TIMESTAMPTZ,
  fetched_at TIMESTAMPTZ DEFAULT NOW(),
  raw_json JSONB,
  UNIQUE(project_id, external_id)
);

CREATE INDEX idx_feedback_items_project_id ON feedback_items(project_id);
CREATE INDEX idx_feedback_items_external_id ON feedback_items(external_id);
CREATE INDEX idx_feedback_items_source ON feedback_items(source_type, source_id);

-- ============================================
-- 5. CLUSTERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS clusters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  summary TEXT,
  type TEXT CHECK (type IN ('bug', 'feature', 'ux')),
  severity NUMERIC(3,1) DEFAULT 5.0,
  status TEXT DEFAULT 'open' CHECK (status IN ('open', 'in-progress', 'resolved', 'archived')),
  repro_steps TEXT[] DEFAULT '{}',
  acceptance_criteria TEXT[] DEFAULT '{}',
  github_issue_url TEXT,
  github_issue_number INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_clusters_project_id ON clusters(project_id);
CREATE INDEX idx_clusters_status ON clusters(status);
CREATE INDEX idx_clusters_severity ON clusters(severity DESC);

-- ============================================
-- 6. CLUSTER MEMBERS TABLE (junction table)
-- ============================================
CREATE TABLE IF NOT EXISTS cluster_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cluster_id UUID NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  feedback_item_id UUID NOT NULL REFERENCES feedback_items(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(cluster_id, feedback_item_id)
);

CREATE INDEX idx_cluster_members_cluster_id ON cluster_members(cluster_id);
CREATE INDEX idx_cluster_members_feedback_item_id ON cluster_members(feedback_item_id);

-- ============================================
-- 7. BUILD JOBS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS build_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  cluster_id UUID NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'queued' CHECK (status IN ('queued', 'sandboxing', 'planning', 'coding', 'verifying', 'pushing', 'pr_opened', 'failed', 'cancelled')),
  branch_name TEXT,
  pr_number INTEGER,
  pr_url TEXT,
  error_message TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_build_jobs_project_id ON build_jobs(project_id);
CREATE INDEX idx_build_jobs_cluster_id ON build_jobs(cluster_id);
CREATE INDEX idx_build_jobs_status ON build_jobs(status);

-- ============================================
-- 8. BUILD LOGS TABLE (for realtime streaming)
-- ============================================
CREATE TABLE IF NOT EXISTS build_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  build_job_id UUID NOT NULL REFERENCES build_jobs(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  level TEXT DEFAULT 'info' CHECK (level IN ('info', 'success', 'error', 'warning')),
  message TEXT NOT NULL
);

CREATE INDEX idx_build_logs_build_job_id ON build_logs(build_job_id);
CREATE INDEX idx_build_logs_timestamp ON build_logs(timestamp);

-- ============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE reddit_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE clusters ENABLE ROW LEVEL SECURITY;
ALTER TABLE cluster_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE build_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE build_logs ENABLE ROW LEVEL SECURITY;

-- PROFILES: Users can only access their own profile
CREATE POLICY "Users can view own profile" ON profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- PROJECTS: Users can only access their own projects
CREATE POLICY "Users can view own projects" ON projects
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can create own projects" ON projects
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own projects" ON projects
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete own projects" ON projects
  FOR DELETE USING (user_id = auth.uid());

-- REDDIT SOURCES: Access through project ownership
CREATE POLICY "Users can access project reddit sources" ON reddit_sources
  FOR ALL USING (
    project_id IN (SELECT id FROM projects WHERE user_id = auth.uid())
  );

-- FEEDBACK ITEMS: Access through project ownership
CREATE POLICY "Users can access project feedback items" ON feedback_items
  FOR ALL USING (
    project_id IN (SELECT id FROM projects WHERE user_id = auth.uid())
  );

-- CLUSTERS: Access through project ownership
CREATE POLICY "Users can access project clusters" ON clusters
  FOR ALL USING (
    project_id IN (SELECT id FROM projects WHERE user_id = auth.uid())
  );

-- CLUSTER MEMBERS: Access through cluster ownership
CREATE POLICY "Users can access cluster members" ON cluster_members
  FOR ALL USING (
    cluster_id IN (
      SELECT c.id FROM clusters c 
      JOIN projects p ON c.project_id = p.id 
      WHERE p.user_id = auth.uid()
    )
  );

-- BUILD JOBS: Access through project ownership
CREATE POLICY "Users can access project build jobs" ON build_jobs
  FOR ALL USING (
    project_id IN (SELECT id FROM projects WHERE user_id = auth.uid())
  );

-- BUILD LOGS: Access through build job ownership
CREATE POLICY "Users can access build logs" ON build_logs
  FOR ALL USING (
    build_job_id IN (
      SELECT bj.id FROM build_jobs bj 
      JOIN projects p ON bj.project_id = p.id 
      WHERE p.user_id = auth.uid()
    )
  );

-- ============================================
-- REALTIME SUBSCRIPTIONS
-- Enable realtime for build_logs table
-- ============================================
ALTER PUBLICATION supabase_realtime ADD TABLE build_logs;

-- ============================================
-- HELPER FUNCTIONS
-- ============================================

-- Function to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at triggers
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_projects_updated_at
  BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_reddit_sources_updated_at
  BEFORE UPDATE ON reddit_sources
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_clusters_updated_at
  BEFORE UPDATE ON clusters
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
