// ============================================
// Full Build Pipeline
// Orchestrates the complete PR generation flow
// ============================================

import { getBuildJob, updateBuildStatus, addBuildLog, type ExtendedBuildStatus } from '@/lib/supabase/build-jobs';
import { getClusterDetail } from '@/lib/supabase/clusters';
import { createAdminClient } from '@/lib/supabase/server';
import { createSandbox, type LogCallback } from '@/lib/sandbox';
import { generatePlan, generateCode, generateFix, type ClusterContext, type RepoContext } from '@/lib/openrouter';
import { GitHubClient, generatePRTitle, generatePRBody } from '@/lib/github/client';
import type { ClusterDetail } from '@/lib/types';

const MAX_FIX_ITERATIONS = 2;

interface PrimaryComment {
    id: string;
    author: string;
    content: string;
    upvotes: number;
}

/**
 * Run the full build pipeline for a build job
 * @param buildId - The build job ID
 * @param overridePrimaryComment - Optional comment to use as the primary requirement instead of the top upvoted
 */
export async function runFullBuildPipeline(buildId: string, overridePrimaryComment?: PrimaryComment): Promise<void> {
    console.log(`[Pipeline] Starting build: ${buildId}`);

    // Get build job with project and cluster info
    const build = await getBuildJob(buildId);
    if (!build) {
        throw new Error('Build job not found');
    }

    // Get cluster details
    const cluster = await getClusterDetail(build.clusterId);
    if (!cluster) {
        throw new Error('Cluster not found');
    }

    // Get GitHub token from user profile
    const supabase = createAdminClient();
    const { data: project } = await supabase
        .from('projects')
        .select('user_id, github_repo_owner, github_repo_name, github_repo_url')
        .eq('id', build.projectId)
        .single();

    if (!project?.github_repo_owner || !project?.github_repo_name) {
        throw new Error('Project not configured with GitHub repository');
    }

    const { data: profile } = await supabase
        .from('profiles')
        .select('github_access_token')
        .eq('id', project.user_id)
        .single();

    if (!profile?.github_access_token) {
        throw new Error('GitHub not connected');
    }

    const githubToken = profile.github_access_token;
    const repoOwner = project.github_repo_owner;
    const repoName = project.github_repo_name;
    const repoUrl = project.github_repo_url || `https://github.com/${repoOwner}/${repoName}`;

    // Create log callback
    const log: LogCallback = (message, level) => {
        addBuildLog(buildId, message, level);
        console.log(`[Pipeline][${level}] ${message}`);
    };

    const branchName = `node/cluster-${build.clusterId.slice(0, 8)}`;

    // Create sandbox
    const sandbox = createSandbox({
        repoUrl,
        githubToken,
    }, log);

    try {
        // ========== STAGE 1: SANDBOXING ==========
        await updateStatus(buildId, 'sandboxing', log);

        await sandbox.setup();
        await sandbox.cloneRepo();
        await sandbox.createBranch(branchName);
        await sandbox.installDeps();

        // ========== STAGE 2: PLANNING ==========
        await updateStatus(buildId, 'planning', log);

        const repoContext = await sandbox.getRepoContext();
        const clusterContext = buildClusterContext(cluster, overridePrimaryComment);

        log('Generating implementation plan...', 'info');
        const plan = await generatePlan(clusterContext, repoContext);
        log(`Plan generated: ${plan.files_to_modify.length} files to modify`, 'success');

        if (plan.risk_flags.length > 0) {
            for (const flag of plan.risk_flags) {
                log(`Risk: ${flag.flag} (${flag.level}) - ${flag.reason}`, 'warning');
            }
        }

        // ========== STAGE 3: CODING ==========
        await updateStatus(buildId, 'coding', log);

        // Read current file contents for files to modify
        const fileContents: { path: string; content: string }[] = [];
        for (const file of plan.files_to_modify) {
            if (file.action !== 'create' && await sandbox.fileExists(file.path)) {
                const content = await sandbox.readFile(file.path);
                fileContents.push({ path: file.path, content });
            }
        }

        log('Generating code changes...', 'info');
        let codeOutput = await generateCode(plan, fileContents);
        log(`Generated ${codeOutput.files.length} file changes`, 'success');

        // Apply changes
        await sandbox.applyChanges(codeOutput.files.map(f => ({
            path: f.path,
            content: f.content,
        })));

        // ========== STAGE 4: VERIFICATION ==========
        await updateStatus(buildId, 'verifying', log);

        let verifyResult = await sandbox.verify();
        let fixIterations = 0;

        while (!verifyResult.success && fixIterations < MAX_FIX_ITERATIONS) {
            fixIterations++;
            log(`Verification failed at ${verifyResult.failedStep}, attempting fix ${fixIterations}/${MAX_FIX_ITERATIONS}...`, 'warning');

            // Get current file contents
            const currentFiles: { path: string; content: string }[] = [];
            for (const file of codeOutput.files) {
                const content = await sandbox.readFile(file.path);
                currentFiles.push({ path: file.path, content });
            }

            // Generate fix
            codeOutput = await generateFix(
                plan,
                currentFiles,
                verifyResult.failedStep || 'unknown',
                verifyResult.output || ''
            );

            // Apply fix
            await sandbox.applyChanges(codeOutput.files.map(f => ({
                path: f.path,
                content: f.content,
            })));

            // Re-verify
            verifyResult = await sandbox.verify();
        }

        if (!verifyResult.success) {
            throw new Error(`Verification failed after ${MAX_FIX_ITERATIONS} fix attempts: ${verifyResult.failedStep}`);
        }

        log('All verification checks passed', 'success');

        // ========== STAGE 5: PUSHING ==========
        await updateStatus(buildId, 'pushing', log);

        const commitMessage = `fix: ${cluster.title.toLowerCase().slice(0, 50)}\n\nGenerated by Node from cluster ${build.clusterId}`;
        await sandbox.commit(commitMessage);
        await sandbox.push(branchName);

        // ========== STAGE 6: CREATE PR ==========
        const github = new GitHubClient(githubToken, repoOwner, repoName);

        log('Opening pull request...', 'info');

        const prTitle = generatePRTitle(cluster);
        const prBody = generatePRBody(
            cluster,
            codeOutput.files.map(f => ({ file: f.path, description: f.description }))
        );

        const pr = await github.createPullRequest(branchName, prTitle, prBody);

        // ========== COMPLETE ==========
        await updateBuildStatus(buildId, 'pr_opened', {
            branch_name: branchName,
            pr_number: pr.number,
            pr_url: pr.url,
        });

        log(`PR #${pr.number} opened: ${pr.url}`, 'success');

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        log(`Build failed: ${errorMessage}`, 'error');

        await updateBuildStatus(buildId, 'failed', {
            branch_name: branchName,
            error_message: errorMessage,
        });

        throw error;
    } finally {
        // Cleanup sandbox
        await sandbox.cleanup();
    }
}

/**
 * Update build status with logging
 */
async function updateStatus(
    buildId: string,
    status: ExtendedBuildStatus,
    log: LogCallback
): Promise<void> {
    const statusMessages: Record<ExtendedBuildStatus, string> = {
        queued: 'Build queued',
        sandboxing: 'Creating sandbox environment...',
        planning: 'Generating implementation plan...',
        coding: 'Generating code changes...',
        verifying: 'Running verification...',
        pushing: 'Pushing changes to GitHub...',
        pr_opened: 'Pull request opened',
        failed: 'Build failed',
        cancelled: 'Build cancelled',
    };

    await updateBuildStatus(buildId, status);
    log(statusMessages[status] || `Status: ${status}`, 'info');
}

/**
 * Build cluster context for planning
 * Keeps context minimal and focused for simpler, safer code changes
 * Uses the highest upvoted comment as the primary requirement (PRD)
 * @param cluster - The cluster detail
 * @param overridePrimaryComment - Optional comment to use instead of top upvoted
 */
function buildClusterContext(cluster: ClusterDetail, overridePrimaryComment?: PrimaryComment): ClusterContext {
    // Use override comment if provided, otherwise use top upvoted comment
    const topComment = overridePrimaryComment || cluster.topComments?.[0];
    
    return {
        id: cluster.id,
        title: cluster.title,
        // Keep summary concise
        summary: cluster.summary.length > 300 ? cluster.summary.substring(0, 300) + '...' : cluster.summary,
        type: cluster.type,
        severity: cluster.severity,
        // Limit repro steps to avoid overwhelming the planner
        reproSteps: (cluster.reproSteps || []).slice(0, 5),
        acceptanceCriteria: (cluster.acceptanceCriteria || []).slice(0, 3),
        evidence: {
            posts: cluster.posts,
            comments: Math.min(cluster.comments, 10), // Don't overwhelm with comment count
            engagement: cluster.engagement,
            subreddit: cluster.subreddit,
        },
        // Primary requirement from selected comment
        primaryRequirement: topComment ? {
            content: topComment.content,
            author: topComment.author,
            upvotes: topComment.upvotes,
        } : undefined,
    };
}
