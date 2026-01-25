import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/server';
import { GitHubClient } from '@/lib/github/client';
import { getBuildJob, addBuildLog, updateBuildStatus } from '@/lib/supabase/build-jobs';
import { ApiResponse } from '@/lib/types';

interface MergeResult {
    merged: boolean;
    deploymentTriggered: boolean;
    sha?: string;
    message?: string;
}

// POST /api/github/merge - Merge a PR and trigger Vercel deployment
export async function POST(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const body = await request.json();
        const { buildId, prNumber } = body;

        if (!buildId || !prNumber) {
            return NextResponse.json(
                { success: false, error: 'buildId and prNumber are required' },
                { status: 400 }
            );
        }

        // Get build job to find project
        const build = await getBuildJob(buildId);
        if (!build) {
            return NextResponse.json(
                { success: false, error: 'Build not found' },
                { status: 404 }
            );
        }

        // Get project with GitHub info and deploy hook
        const adminClient = createAdminClient();
        const { data: project } = await adminClient
            .from('projects')
            .select('user_id, github_repo_owner, github_repo_name, vercel_deploy_hook')
            .eq('id', build.projectId)
            .single();

        if (!project?.github_repo_owner || !project?.github_repo_name) {
            return NextResponse.json(
                { success: false, error: 'Project not configured with GitHub repository' },
                { status: 400 }
            );
        }

        // Verify user owns the project
        if (project.user_id !== user.id) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 403 }
            );
        }

        // Get GitHub token
        const { data: profile } = await adminClient
            .from('profiles')
            .select('github_access_token')
            .eq('id', user.id)
            .single();

        if (!profile?.github_access_token) {
            return NextResponse.json(
                { success: false, error: 'GitHub not connected' },
                { status: 400 }
            );
        }

        // Log merge start
        await addBuildLog(buildId, 'Merging pull request...', 'info');

        // Merge the PR
        const github = new GitHubClient(
            profile.github_access_token,
            project.github_repo_owner,
            project.github_repo_name
        );

        let mergeResult;
        try {
            mergeResult = await github.mergePullRequest(prNumber);
            await addBuildLog(buildId, `PR #${prNumber} merged successfully`, 'success');
        } catch (mergeError) {
            const errorMsg = mergeError instanceof Error ? mergeError.message : 'Unknown error';
            await addBuildLog(buildId, `Failed to merge PR: ${errorMsg}`, 'error');
            return NextResponse.json(
                { success: false, error: `Failed to merge PR: ${errorMsg}` },
                { status: 500 }
            );
        }

        // Trigger Vercel deployment if deploy hook is configured
        let deploymentTriggered = false;
        
        if (project.vercel_deploy_hook) {
            await addBuildLog(buildId, 'Triggering Vercel deployment...', 'info');

            try {
                const deployResponse = await fetch(project.vercel_deploy_hook, {
                    method: 'POST',
                });

                if (deployResponse.ok) {
                    deploymentTriggered = true;
                    const deployData = await deployResponse.json().catch(() => null);
                    
                    await addBuildLog(buildId, 'Vercel deployment triggered successfully', 'success');
                    
                    // Vercel deploy hooks typically return deployment info
                    if (deployData?.url) {
                        await addBuildLog(buildId, `Deployment URL: ${deployData.url}`, 'info');
                    }
                    
                    // Note: Deployment completion will be detected by the UI polling logs
                    // Most Vercel deployments complete within 15-30 seconds
                } else {
                    await addBuildLog(
                        buildId,
                        `Vercel deployment trigger failed: ${deployResponse.status} ${deployResponse.statusText}`,
                        'warning'
                    );
                }
            } catch (deployError) {
                const errorMsg = deployError instanceof Error ? deployError.message : 'Unknown error';
                await addBuildLog(buildId, `Failed to trigger Vercel deployment: ${errorMsg}`, 'warning');
            }
        } else {
            await addBuildLog(buildId, 'No Vercel deploy hook configured - skipping deployment trigger', 'info');
        }

        // Update build status to indicate merge
        await updateBuildStatus(buildId, 'pr_opened', {
            completed_at: new Date().toISOString(),
        });

        const response: ApiResponse<MergeResult> = {
            success: true,
            data: {
                merged: mergeResult.merged,
                deploymentTriggered,
                sha: mergeResult.sha,
                message: mergeResult.message,
            },
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('[Merge API] Error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to merge PR' },
            { status: 500 }
        );
    }
}
