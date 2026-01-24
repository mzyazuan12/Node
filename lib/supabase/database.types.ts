// ============================================
// Supabase Database Types (auto-generated style)
// These match the schema.sql table definitions
// ============================================

export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[];

export interface Database {
    public: {
        Tables: {
            profiles: {
                Row: {
                    id: string;
                    email: string | null;
                    full_name: string | null;
                    avatar_url: string | null;
                    github_username: string | null;
                    github_access_token: string | null;
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id: string;
                    email?: string | null;
                    full_name?: string | null;
                    avatar_url?: string | null;
                    github_username?: string | null;
                    github_access_token?: string | null;
                    created_at?: string;
                    updated_at?: string;
                };
                Update: {
                    id?: string;
                    email?: string | null;
                    full_name?: string | null;
                    avatar_url?: string | null;
                    github_username?: string | null;
                    github_access_token?: string | null;
                    created_at?: string;
                    updated_at?: string;
                };
            };
            projects: {
                Row: {
                    id: string;
                    user_id: string;
                    name: string;
                    github_repo_url: string | null;
                    github_repo_owner: string | null;
                    github_repo_name: string | null;
                    install_command: string;
                    build_command: string;
                    test_command: string;
                    status: 'active' | 'paused' | 'archived';
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id?: string;
                    user_id: string;
                    name: string;
                    github_repo_url?: string | null;
                    github_repo_owner?: string | null;
                    github_repo_name?: string | null;
                    install_command?: string;
                    build_command?: string;
                    test_command?: string;
                    status?: 'active' | 'paused' | 'archived';
                    created_at?: string;
                    updated_at?: string;
                };
                Update: {
                    id?: string;
                    user_id?: string;
                    name?: string;
                    github_repo_url?: string | null;
                    github_repo_owner?: string | null;
                    github_repo_name?: string | null;
                    install_command?: string;
                    build_command?: string;
                    test_command?: string;
                    status?: 'active' | 'paused' | 'archived';
                    created_at?: string;
                    updated_at?: string;
                };
            };
            reddit_sources: {
                Row: {
                    id: string;
                    project_id: string;
                    subreddits: string[];
                    keywords: string[];
                    thread_urls: string[];
                    last_synced_at: string | null;
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id?: string;
                    project_id: string;
                    subreddits?: string[];
                    keywords?: string[];
                    thread_urls?: string[];
                    last_synced_at?: string | null;
                    created_at?: string;
                    updated_at?: string;
                };
                Update: {
                    id?: string;
                    project_id?: string;
                    subreddits?: string[];
                    keywords?: string[];
                    thread_urls?: string[];
                    last_synced_at?: string | null;
                    created_at?: string;
                    updated_at?: string;
                };
            };
            feedback_items: {
                Row: {
                    id: string;
                    project_id: string;
                    external_id: string;
                    source_type: 'subreddit' | 'thread_url' | null;
                    source_id: string | null;
                    type: 'post' | 'comment' | null;
                    parent_external_id: string | null;
                    subreddit: string | null;
                    title: string | null;
                    body: string | null;
                    author: string | null;
                    url: string | null;
                    score: number;
                    num_comments: number;
                    created_utc: string | null;
                    fetched_at: string;
                    raw_json: Record<string, unknown> | null;
                };
                Insert: {
                    id?: string;
                    project_id: string;
                    external_id: string;
                    source_type?: 'subreddit' | 'thread_url' | null;
                    source_id?: string | null;
                    type?: 'post' | 'comment' | null;
                    parent_external_id?: string | null;
                    subreddit?: string | null;
                    title?: string | null;
                    body?: string | null;
                    author?: string | null;
                    url?: string | null;
                    score?: number;
                    num_comments?: number;
                    created_utc?: string | null;
                    fetched_at?: string;
                    raw_json?: Record<string, unknown> | null;
                };
                Update: {
                    id?: string;
                    project_id?: string;
                    external_id?: string;
                    source_type?: 'subreddit' | 'thread_url' | null;
                    source_id?: string | null;
                    type?: 'post' | 'comment' | null;
                    parent_external_id?: string | null;
                    subreddit?: string | null;
                    title?: string | null;
                    body?: string | null;
                    author?: string | null;
                    url?: string | null;
                    score?: number;
                    num_comments?: number;
                    created_utc?: string | null;
                    fetched_at?: string;
                    raw_json?: Record<string, unknown> | null;
                };
            };
            clusters: {
                Row: {
                    id: string;
                    project_id: string;
                    title: string;
                    summary: string | null;
                    type: 'bug' | 'feature' | 'ux' | null;
                    severity: number;
                    status: 'open' | 'in-progress' | 'resolved' | 'archived';
                    repro_steps: string[];
                    acceptance_criteria: string[];
                    github_issue_url: string | null;
                    github_issue_number: number | null;
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id?: string;
                    project_id: string;
                    title: string;
                    summary?: string | null;
                    type?: 'bug' | 'feature' | 'ux' | null;
                    severity?: number;
                    status?: 'open' | 'in-progress' | 'resolved' | 'archived';
                    repro_steps?: string[];
                    acceptance_criteria?: string[];
                    github_issue_url?: string | null;
                    github_issue_number?: number | null;
                    created_at?: string;
                    updated_at?: string;
                };
                Update: {
                    id?: string;
                    project_id?: string;
                    title?: string;
                    summary?: string | null;
                    type?: 'bug' | 'feature' | 'ux' | null;
                    severity?: number;
                    status?: 'open' | 'in-progress' | 'resolved' | 'archived';
                    repro_steps?: string[];
                    acceptance_criteria?: string[];
                    github_issue_url?: string | null;
                    github_issue_number?: number | null;
                    created_at?: string;
                    updated_at?: string;
                };
            };
            cluster_members: {
                Row: {
                    id: string;
                    cluster_id: string;
                    feedback_item_id: string;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    cluster_id: string;
                    feedback_item_id: string;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    cluster_id?: string;
                    feedback_item_id?: string;
                    created_at?: string;
                };
            };
            build_jobs: {
                Row: {
                    id: string;
                    project_id: string;
                    cluster_id: string;
                    status: 'queued' | 'building' | 'failed' | 'pr-opened' | 'cancelled';
                    branch_name: string | null;
                    pr_number: number | null;
                    pr_url: string | null;
                    error_message: string | null;
                    started_at: string | null;
                    completed_at: string | null;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    project_id: string;
                    cluster_id: string;
                    status?: 'queued' | 'building' | 'failed' | 'pr-opened' | 'cancelled';
                    branch_name?: string | null;
                    pr_number?: number | null;
                    pr_url?: string | null;
                    error_message?: string | null;
                    started_at?: string | null;
                    completed_at?: string | null;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    project_id?: string;
                    cluster_id?: string;
                    status?: 'queued' | 'building' | 'failed' | 'pr-opened' | 'cancelled';
                    branch_name?: string | null;
                    pr_number?: number | null;
                    pr_url?: string | null;
                    error_message?: string | null;
                    started_at?: string | null;
                    completed_at?: string | null;
                    created_at?: string;
                };
            };
            build_logs: {
                Row: {
                    id: string;
                    build_job_id: string;
                    timestamp: string;
                    level: 'info' | 'success' | 'error' | 'warning';
                    message: string;
                };
                Insert: {
                    id?: string;
                    build_job_id: string;
                    timestamp?: string;
                    level?: 'info' | 'success' | 'error' | 'warning';
                    message: string;
                };
                Update: {
                    id?: string;
                    build_job_id?: string;
                    timestamp?: string;
                    level?: 'info' | 'success' | 'error' | 'warning';
                    message?: string;
                };
            };
        };
        Views: Record<string, never>;
        Functions: Record<string, never>;
        Enums: Record<string, never>;
    };
}
