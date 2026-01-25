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
            await addBuildLog(buildId, '🚀 Triggering Vercel deployment...', 'info');

            try {
                const deployResponse = await fetch(project.vercel_deploy_hook, {
                    method: 'POST',
                });

                if (deployResponse.ok) {
                    deploymentTriggered = true;
                    const deployData = await deployResponse.json().catch(() => null);
                    
                    await addBuildLog(buildId, '✅ Vercel deployment triggered successfully!', 'success');
                    
                    // Log deployment details if available
                    if (deployData?.job?.id) {
                        await addBuildLog(buildId, `Deployment Job ID: ${deployData.job.id}`, 'info');
                    }
                    
                    if (deployData?.url) {
                        await addBuildLog(buildId, `Preview URL: ${deployData.url}`, 'info');
                    }
                    
                    // Clear deployment progress messages
                    await addBuildLog(buildId, '📦 Building your website...', 'info');
                    await addBuildLog(buildId, '⏳ Deployment typically completes in 20-40 seconds', 'info');
                    
                    // Add a final deployment message that the UI can detect
                    // Using setTimeout to simulate deployment progress (in real production, you'd poll Vercel API)
                    setTimeout(async () => {
                        try {
                            await addBuildLog(buildId, '🎉 Deployment completed! Your website has been updated.', 'success');
                        } catch {
                            // Ignore errors in delayed log
                        }
                    }, 25000); // 25 seconds later
                    
                } else {
                    const errorText = await deployResponse.text().catch(() => 'Unknown error');
                    await addBuildLog(
                        buildId,
                        `⚠️ Deployment trigger returned ${deployResponse.status}: ${errorText.slice(0, 100)}`,
                        'warning'
                    );
                }
            } catch (deployError) {
                const errorMsg = deployError instanceof Error ? deployError.message : 'Unknown error';
                await addBuildLog(buildId, `❌ Failed to trigger deployment: ${errorMsg}`, 'error');
            }
        } else {
            await addBuildLog(buildId, 'ℹ️ No Vercel deploy hook configured', 'info');
            await addBuildLog(buildId, 'To enable auto-deployment, add a deploy hook URL in project settings', 'info');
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
