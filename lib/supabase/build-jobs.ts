// ============================================
// Build Jobs Database Service
// CRUD operations for build_jobs and build_logs
// ============================================

import { createAdminClient } from './server';
import { BuildJob, BuildLog, BuildStatus, LogLevel } from '../types';

// Extended build status for pipeline
export type ExtendedBuildStatus =
    | 'queued'
    | 'sandboxing'
    | 'planning'
    | 'coding'
    | 'verifying'
    | 'pushing'
    | 'pr_opened'
    | 'failed'
    | 'cancelled';

export interface BuildJobWithCluster extends BuildJob {
    cluster?: {
        title: string;
        type: string;
        severity: number;
    };
    project?: {
        name: string;
        github_repo_owner: string;
        github_repo_name: string;
    };
}

/**
 * Create a new build job
 */
export async function createBuildJob(
    projectId: string,
    clusterId: string
): Promise<BuildJob> {
    const supabase = createAdminClient();

    // Get cluster info
    const { data: cluster } = await supabase
        .from('clusters')
        .select('title')
        .eq('id', clusterId)
        .single();

    // Get project info
    const { data: project } = await supabase
        .from('projects')
        .select('github_repo_name')
        .eq('id', projectId)
        .single();

    const { data, error } = await supabase
        .from('build_jobs')
        .insert({
            project_id: projectId,
            cluster_id: clusterId,
            status: 'queued',
        })
        .select()
        .single();

    if (error || !data) {
        throw new Error(`Failed to create build job: ${error?.message}`);
    }

    return {
        id: data.id,
        projectId: data.project_id,
        clusterId: data.cluster_id,
        clusterTitle: cluster?.title || 'Unknown',
        status: data.status as BuildStatus,
        repo: project?.github_repo_name || 'unknown',
        branchName: data.branch_name || undefined,
        prNumber: data.pr_number || undefined,
        prUrl: data.pr_url || undefined,
        errorMessage: data.error_message || undefined,
        startedAt: data.started_at || undefined,
        completedAt: data.completed_at || undefined,
        createdAt: data.created_at,
    };
}

/**
 * Get a build job by ID
 */
export async function getBuildJob(buildId: string): Promise<BuildJobWithCluster | null> {
    const supabase = createAdminClient();

    const { data, error } = await supabase
        .from('build_jobs')
        .select(`
            *,
            clusters (
                title,
                type,
                severity
            ),
            projects (
                name,
                github_repo_owner,
                github_repo_name
            )
        `)
        .eq('id', buildId)
        .single();

    if (error || !data) {
        return null;
    }

    const cluster = data.clusters as { title: string; type: string; severity: number } | null;
    const project = data.projects as { name: string; github_repo_owner: string; github_repo_name: string } | null;

    return {
        id: data.id,
        projectId: data.project_id,
        clusterId: data.cluster_id,
        clusterTitle: cluster?.title || 'Unknown',
        status: data.status as BuildStatus,
        repo: project?.github_repo_name || 'unknown',
        branchName: data.branch_name || undefined,
        prNumber: data.pr_number || undefined,
        prUrl: data.pr_url || undefined,
        errorMessage: data.error_message || undefined,
        startedAt: data.started_at || undefined,
        completedAt: data.completed_at || undefined,
        createdAt: data.created_at,
        cluster: cluster || undefined,
        project: project || undefined,
    };
}

/**
 * Get build jobs for a project
 */
export async function getBuildJobs(
    projectId?: string,
    status?: string,
    limit = 50
): Promise<BuildJobWithCluster[]> {
    const supabase = createAdminClient();

    let query = supabase
        .from('build_jobs')
        .select(`
            *,
            clusters (
                title,
                type,
                severity
            ),
            projects (
                name,
                github_repo_owner,
                github_repo_name
            )
        `)
        .order('created_at', { ascending: false })
        .limit(limit);

    if (projectId) {
        query = query.eq('project_id', projectId);
    }

    if (status) {
        query = query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) {
        throw new Error(`Failed to fetch build jobs: ${error.message}`);
    }

    return (data || []).map(job => {
        const cluster = job.clusters as { title: string; type: string; severity: number } | null;
        const project = job.projects as { name: string; github_repo_owner: string; github_repo_name: string } | null;

        return {
            id: job.id,
            projectId: job.project_id,
            clusterId: job.cluster_id,
            clusterTitle: cluster?.title || 'Unknown',
            status: job.status as BuildStatus,
            repo: project?.github_repo_name || 'unknown',
            branchName: job.branch_name || undefined,
            prNumber: job.pr_number || undefined,
            prUrl: job.pr_url || undefined,
            errorMessage: job.error_message || undefined,
            startedAt: job.started_at || undefined,
            completedAt: job.completed_at || undefined,
            createdAt: job.created_at,
            cluster: cluster || undefined,
            project: project || undefined,
        };
    });
}

/**
 * Update build job status
 */
export async function updateBuildStatus(
    buildId: string,
    status: ExtendedBuildStatus,
    additionalData?: Partial<{
        branch_name: string;
        pr_number: number;
        pr_url: string;
        error_message: string;
        started_at: string;
        completed_at: string;
    }>
): Promise<void> {
    const supabase = createAdminClient();

    const update: Record<string, unknown> = { status };

    if (status === 'sandboxing' && !additionalData?.started_at) {
        update.started_at = new Date().toISOString();
    }

    if ((status === 'pr_opened' || status === 'failed') && !additionalData?.completed_at) {
        update.completed_at = new Date().toISOString();
    }

    if (additionalData) {
        Object.assign(update, additionalData);
    }

    const { error } = await supabase
        .from('build_jobs')
        .update(update)
        .eq('id', buildId);

    if (error) {
        throw new Error(`Failed to update build status: ${error.message}`);
    }
}

/**
 * Add a log entry for a build job
 */
export async function addBuildLog(
    buildJobId: string,
    message: string,
    level: LogLevel = 'info'
): Promise<void> {
    const supabase = createAdminClient();

    const { error } = await supabase
        .from('build_logs')
        .insert({
            build_job_id: buildJobId,
            message,
            level,
        });

    if (error) {
        console.error('[BuildLog] Failed to insert log:', error);
    }
}

/**
 * Get logs for a build job
 */
export async function getBuildLogs(buildJobId: string): Promise<BuildLog[]> {
    const supabase = createAdminClient();

    const { data, error } = await supabase
        .from('build_logs')
        .select('*')
        .eq('build_job_id', buildJobId)
        .order('timestamp', { ascending: true });

    if (error) {
        throw new Error(`Failed to fetch build logs: ${error.message}`);
    }

    return (data || []).map(log => ({
        id: log.id,
        buildJobId: log.build_job_id,
        timestamp: log.timestamp,
        level: log.level as LogLevel,
        message: log.message,
    }));
}

/**
 * Calculate duration string from timestamps
 */
export function calculateDuration(startedAt?: string, completedAt?: string): string | undefined {
    if (!startedAt) return undefined;

    const start = new Date(startedAt).getTime();
    const end = completedAt ? new Date(completedAt).getTime() : Date.now();
    const durationMs = end - start;

    const minutes = Math.floor(durationMs / 60000);
    const seconds = Math.floor((durationMs % 60000) / 1000);

    return `${minutes}m ${seconds.toString().padStart(2, '0')}s`;
}

/**
 * Update build plan summary
 */
export async function updateBuildPlanSummary(
    buildId: string,
    planSummary: string
): Promise<void> {
    const supabase = createAdminClient();

    const { error } = await supabase
        .from('build_jobs')
        .update({ plan_summary: planSummary })
        .eq('id', buildId);

    if (error) {
        // Non-critical, just log
        console.error('[BuildJob] Failed to update plan summary:', error);
    }
}

/**
 * Add file changes to a build job
 */
export async function addBuildFileChanges(
    buildId: string,
    fileChanges: { path: string; action: string; description: string }[]
): Promise<void> {
    const supabase = createAdminClient();

    const { error } = await supabase
        .from('build_jobs')
        .update({ file_changes: fileChanges })
        .eq('id', buildId);

    if (error) {
        // Non-critical, just log
        console.error('[BuildJob] Failed to update file changes:', error);
    }
}
