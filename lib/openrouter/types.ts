// ============================================
// OpenRouter Types
// Type definitions for LLM agent outputs
// ============================================

/**
 * File edit from Coder agent
 */
export interface FileEdit {
    path: string;
    content: string;
    description: string;
}

/**
 * Risk flags for changes
 */
export type RiskLevel = 'low' | 'medium' | 'high';

export interface RiskFlag {
    flag: string;
    level: RiskLevel;
    reason: string;
}

/**
 * Planner agent output
 */
export interface PlannerOutput {
    summary: string;
    files_to_modify: {
        path: string;
        action: 'modify' | 'create' | 'delete';
        reason: string;
    }[];
    tests_to_add: {
        path: string;
        description: string;
    }[];
    commands_to_run: string[];
    risk_flags: RiskFlag[];
    estimated_complexity: 'simple' | 'moderate' | 'complex';
}

/**
 * Coder agent output
 */
export interface CoderOutput {
    files: FileEdit[];
    summary: string;
    notes: string[];
}

/**
 * OpenRouter API message format
 */
export interface OpenRouterMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}

/**
 * OpenRouter API request
 */
export interface OpenRouterRequest {
    model: string;
    messages: OpenRouterMessage[];
    temperature?: number;
    max_tokens?: number;
    response_format?: {
        type: 'json_object';
    };
}

/**
 * OpenRouter API response
 */
export interface OpenRouterResponse {
    id: string;
    model: string;
    choices: {
        message: {
            role: string;
            content: string;
        };
        finish_reason: string;
    }[];
    usage: {
        prompt_tokens: number;
        completion_tokens: number;
        total_tokens: number;
    };
}

/**
 * Repo context for planning
 */
export interface RepoContext {
    tree: string;
    packageManager: 'npm' | 'yarn' | 'pnpm' | 'bun';
    hasNextJs: boolean;
    nextRouterType?: 'app' | 'pages' | 'none';  // App Router vs Pages Router
    availableScripts: string[];
    relevantFiles: {
        path: string;
        content: string;
    }[];
    eslintConfig?: string;
    // Extended project information for intelligent code generation
    projectType?: 'nextjs' | 'react' | 'vue' | 'nuxt' | 'astro' | 'svelte' | 'angular' | 'express' | 'node' | 'static-html' | 'python' | 'unknown';
    hasTypeScript?: boolean;
    hasTailwind?: boolean;
    buildTool?: 'vite' | 'webpack' | 'turbopack' | 'esbuild' | 'rollup' | 'parcel' | 'none' | 'unknown';
    frameworkVersion?: string;
}

/**
 * Cluster context for planning
 */
export interface ClusterContext {
    id: string;
    title: string;
    summary: string;
    type: 'bug' | 'feature' | 'ux';
    severity: number;
    reproSteps?: string[];
    acceptanceCriteria?: string[];
    evidence: {
        posts: number;
        comments: number;
        engagement: number;
        subreddit: string;
    };
    // Primary requirement based on top upvoted comment
    primaryRequirement?: {
        content: string;
        author: string;
        upvotes: number;
    };
}
