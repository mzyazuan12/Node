// ============================================
// Enhanced Build Pipeline
// Orchestrates the complete PR generation flow with AI debugging agent
// ============================================

import { getBuildJob, updateBuildStatus, addBuildLog, addBuildFileChanges, updateBuildPlanSummary, type ExtendedBuildStatus } from '@/lib/supabase/build-jobs';
import { getClusterDetail } from '@/lib/supabase/clusters';
import { createAdminClient } from '@/lib/supabase/server';
import { createSandbox, type LogCallback, type VerificationResult } from '@/lib/sandbox';
import { generatePlan, generateCode, generateFix, generateIterativeFix, validateGeneratedCode, type ClusterContext, type RepoContext } from '@/lib/openrouter';
import { diagnoseErrors, formatDiagnosisForLLM, areErrorsFixable } from '@/lib/agent';
import { GitHubClient, generatePRTitle, generatePRBody } from '@/lib/github/client';
import type { ClusterDetail } from '@/lib/types';

// Increased max iterations for more robust fixing
const MAX_FIX_ITERATIONS = 5;

// Different fix strategies for different iteration counts
const FIX_STRATEGIES = {
    1: 'direct',      // First attempt: direct fix based on errors
    2: 'focused',     // Second attempt: focus only on error files
    3: 'minimal',     // Third attempt: minimal changes only
    4: 'aggressive',  // Fourth attempt: more aggressive type fixes
    5: 'fallback',    // Fifth attempt: add defensive coding patterns
};

interface PrimaryComment {
    id: string;
    author: string;
    content: string;
    upvotes: number;
}

/**
 * Run the full build pipeline for a build job
 * Enhanced with intelligent debugging agent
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

        // Store plan summary for later reference
        await updateBuildPlanSummary(buildId, plan.summary);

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

        // Retry code generation up to 3 times if it fails
        let codeOutput;
        let codeGenAttempts = 0;
        const maxCodeGenAttempts = 3;

        while (codeGenAttempts < maxCodeGenAttempts) {
            try {
                // Pass full repoContext for project-type-aware code generation
                codeOutput = await generateCode(plan, fileContents, repoContext.eslintConfig, repoContext);

                // Validate generated code before proceeding
                const validation = validateGeneratedCode(codeOutput.files);
                if (!validation.valid) {
                    log(`Code validation issues: ${validation.issues.join(', ')}`, 'warning');
                    // Continue anyway, verification will catch real errors
                }

                break;
            } catch (error) {
                codeGenAttempts++;
                const errorMsg = error instanceof Error ? error.message : 'Unknown error';

                if (codeGenAttempts >= maxCodeGenAttempts) {
                    throw new Error(`Code generation failed after ${maxCodeGenAttempts} attempts: ${errorMsg}`);
                }

                log(`Code generation attempt ${codeGenAttempts} failed: ${errorMsg}. Retrying...`, 'warning');
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }

        if (!codeOutput) {
            throw new Error('Code generation failed - no output');
        }

        log(`Generated ${codeOutput.files.length} file changes`, 'success');

        // Apply changes
        await sandbox.applyChanges(codeOutput.files.map(f => ({
            path: f.path,
            content: f.content,
        })));

        // ========== STAGE 4: VERIFICATION & FIXING ==========
        await updateStatus(buildId, 'verifying', log);

        let verifyResult = await sandbox.verify();
        let fixIterations = 0;
        let lastErrorOutput = '';
        let lastFailingStep = '';

        while (!verifyResult.success && fixIterations < MAX_FIX_ITERATIONS) {
            fixIterations++;
            lastErrorOutput = verifyResult.output || '';
            lastFailingStep = verifyResult.failedStep || 'unknown';

            // Diagnose errors using the new engine
            const diagnosis = diagnoseErrors(lastErrorOutput, lastFailingStep);

            // Log detailed diagnosis
            log(`Diagnosed ${diagnosis.errors.length} errors:`, 'info');
            Object.entries(diagnosis.summary.byCategory).forEach(([cat, count]) => {
                log(`  - ${cat}: ${count}`, 'info');
            });

            if (diagnosis.summary.rootCause) {
                const rc = diagnosis.summary.rootCause;
                log(`Root cause: ${rc.code || rc.category} at ${rc.file}:${rc.line}`, 'warning');
                if (rc.suggestion) {
                    log(`Suggestion: ${rc.suggestion}`, 'info');
                }
            }

            // Check if errors are fixable
            if (!areErrorsFixable(diagnosis)) {
                log('Some errors require manual intervention', 'error');
                break;
            }

            // Determine fix strategy based on iteration
            const strategy = FIX_STRATEGIES[fixIterations as keyof typeof FIX_STRATEGIES] || 'direct';
            log(`Attempting fix ${fixIterations}/${MAX_FIX_ITERATIONS} (strategy: ${strategy})...`, 'warning');

            // Get current file contents
            const currentFiles: { path: string; content: string }[] = [];
            for (const file of codeOutput.files) {
                try {
                    const content = await sandbox.readFile(file.path);
                    currentFiles.push({ path: file.path, content });
                } catch {
                    log(`Could not read ${file.path} for fix`, 'warning');
                }
            }

            // Add files mentioned in errors that aren't in our list
            for (const errorFile of diagnosis.affectedFiles) {
                if (!currentFiles.find(f => f.path === errorFile)) {
                    try {
                        const content = await sandbox.readFile(errorFile);
                        currentFiles.push({ path: errorFile, content });
                    } catch {
                        // File doesn't exist
                    }
                }
            }

            if (currentFiles.length === 0) {
                throw new Error('No files available for fix attempt');
            }

            // Apply different strategies based on iteration
            let filesToFix = currentFiles;

            if (strategy === 'focused') {
                // Focus only on files with errors
                const errorFiles = currentFiles.filter(f =>
                    diagnosis.affectedFiles.includes(f.path)
                );
                if (errorFiles.length > 0) {
                    filesToFix = errorFiles;
                    log(`Focusing on ${errorFiles.length} files with errors`, 'info');
                }
            } else if (strategy === 'minimal') {
                // Focus on the root cause file only
                if (diagnosis.summary.rootCause?.file) {
                    const rootFile = currentFiles.find(f => f.path === diagnosis.summary.rootCause?.file);
                    if (rootFile) {
                        filesToFix = [rootFile];
                        log(`Minimal fix: focusing only on ${rootFile.path}`, 'info');
                    }
                }
            }

            // Generate fix
            try {
                if (strategy === 'aggressive' || strategy === 'fallback') {
                    // Use iterative fix for more complex strategies
                    codeOutput = await generateIterativeFix(
                        plan,
                        filesToFix,
                        lastFailingStep,
                        lastErrorOutput,
                        repoContext.eslintConfig,
                        2 // Sub-attempts
                    );
                } else {
                    codeOutput = await generateFix(
                        plan,
                        filesToFix,
                        lastFailingStep,
                        lastErrorOutput,
                        repoContext.eslintConfig,
                        repoContext
                    );
                }
            } catch (fixError) {
                const fixErrorMsg = fixError instanceof Error ? fixError.message : 'Unknown error';
                log(`Fix generation failed: ${fixErrorMsg}`, 'error');

                if (fixIterations >= MAX_FIX_ITERATIONS) {
                    throw new Error(`Failed to generate fix: ${fixErrorMsg}`);
                }
                continue;
            }

            // Validate fix before applying
            const fixValidation = validateGeneratedCode(codeOutput.files);
            if (!fixValidation.valid) {
                log(`Fix validation issues: ${fixValidation.issues.slice(0, 3).join(', ')}`, 'warning');
            }

            // Quick syntax check before applying
            const syntaxCheck = await sandbox.quickSyntaxCheck(codeOutput.files.map(f => f.path));
            if (!syntaxCheck.valid) {
                log(`Syntax issues in current files, applying fix anyway...`, 'warning');
            }

            // Apply fix
            for (const file of codeOutput.files) {
                log(`Modified: ${file.path} - ${file.description}`, 'info');
            }
            await sandbox.applyChanges(codeOutput.files.map(f => ({
                path: f.path,
                content: f.content,
            })));

            // Re-verify
            verifyResult = await sandbox.verify();

            // If still failing, check if we're making progress
            if (!verifyResult.success && verifyResult.output) {
                const newDiagnosis = diagnoseErrors(verifyResult.output, verifyResult.failedStep || 'unknown');

                // Compare error counts
                if (newDiagnosis.errors.length < diagnosis.errors.length) {
                    log(`Progress: ${diagnosis.errors.length} → ${newDiagnosis.errors.length} errors`, 'info');
                } else if (newDiagnosis.errors.length > diagnosis.errors.length) {
                    log(`Regression: ${diagnosis.errors.length} → ${newDiagnosis.errors.length} errors`, 'warning');

                    // Consider rolling back on regression
                    if (fixIterations < MAX_FIX_ITERATIONS - 1) {
                        log('Rolling back last change...', 'warning');
                        await sandbox.rollbackToSnapshot(codeOutput.files.map(f => f.path));
                    }
                }
            }
        }

        if (!verifyResult.success) {
            // Final error report
            const finalDiagnosis = diagnoseErrors(lastErrorOutput, lastFailingStep);
            const errorSummary = formatDiagnosisForLLM(finalDiagnosis);

            log(`Final verification failed after ${MAX_FIX_ITERATIONS} attempts`, 'error');
            log(`Remaining errors:`, 'error');
            finalDiagnosis.errors.slice(0, 5).forEach(e => {
                log(`  - ${e.code || e.category}: ${e.message.slice(0, 100)}`, 'error');
            });

            throw new Error(`Verification failed after ${MAX_FIX_ITERATIONS} fix attempts: ${lastFailingStep}`);
        }

        log('All verification checks passed', 'success');

        // Store file changes for tree diagram
        await addBuildFileChanges(
            buildId,
            codeOutput.files.map(f => ({
                path: f.path,
                action: plan.files_to_modify.find(m => m.path === f.path)?.action || 'modify',
                description: f.description,
            }))
        );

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
