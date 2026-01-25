// ============================================
// Node - TypeScript Type Definitions
// ============================================

// ---------- User & Auth ----------
export interface User {
  id: string;
  email: string;
  fullName?: string;
  githubUsername?: string;
  createdAt: string;
}

// ---------- Projects ----------
export interface Project {
  id: string;
  userId: string;
  name: string;
  githubRepoUrl?: string;
  githubRepoOwner?: string;
  githubRepoName?: string;
  installCommand: string;
  buildCommand: string;
  testCommand: string;
  vercelDeployHook?: string;
  status: 'active' | 'paused' | 'archived';
  createdAt: string;
}

export interface CreateProjectInput {
  name: string;
  githubRepoUrl?: string;
  installCommand?: string;
  buildCommand?: string;
  testCommand?: string;
}

// ---------- Reddit Sources ----------
export interface RedditSource {
  id: string;
  projectId: string;
  subreddits: string[];
  keywords: string[];
  createdAt: string;
}

export interface CreateRedditSourceInput {
  projectId: string;
  subreddits: string[];
  keywords: string[];
}

// ---------- Feedback Items ----------
export interface FeedbackItem {
  id: string;
  projectId: string;
  redditId: string;
  type: 'post' | 'comment';
  subreddit: string;
  title?: string;
  body: string;
  author: string;
  url: string;
  upvotes: number;
  commentsCount: number;
  fetchedAt: string;
}

// ---------- Clusters ----------
export type ClusterType = 'bug' | 'feature' | 'ux';
export type ClusterStatus = 'open' | 'in-progress' | 'resolved' | 'archived';

export interface Cluster {
  id: string;
  projectId: string;
  title: string;
  summary: string;
  type: ClusterType;
  severity: number;
  status: ClusterStatus;
  reproSteps?: string[];
  acceptanceCriteria?: string[];
  githubIssueUrl?: string;
  posts: number; // count of feedback items
  comments: number;
  engagement: number;
  time: string; // relative time string
  subreddit: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClusterDetail extends Cluster {
  feedbackItems: FeedbackItem[];
  topComments: {
    id: string;
    author: string;
    content: string;
    upvotes: number;
  }[];
  severityBreakdown: {
    impact: number;
    frequency: number;
    workaround: number;
    userSentiment: number;
  };
}

// ---------- Build Jobs ----------
export type BuildStatus = 'queued' | 'sandboxing' | 'planning' | 'coding' | 'verifying' | 'pushing' | 'building' | 'failed' | 'pr-opened' | 'pr_opened' | 'cancelled';

export interface BuildJob {
  id: string;
  projectId: string;
  clusterId: string;
  clusterTitle: string;
  status: BuildStatus;
  repo: string;
  branchName?: string;
  prNumber?: number;
  prUrl?: string;
  errorMessage?: string;
  startedAt?: string;
  completedAt?: string;
  duration?: string;
  createdAt: string;
}

export interface CreateBuildInput {
  projectId: string;
  clusterId: string;
}

// ---------- Build Logs ----------
export type LogLevel = 'info' | 'success' | 'error' | 'warning';

export interface BuildLog {
  id: string;
  buildJobId: string;
  timestamp: string;
  level: LogLevel;
  message: string;
}

// ---------- GitHub ----------
export interface GitHubRepo {
  id: string;
  name: string;
  fullName: string;
  private: boolean;
  language?: string;
  stars: number;
  updatedAt: string;
}

// ---------- API Responses ----------
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}
