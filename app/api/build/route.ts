import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createBuildJob, getBuildJobs, calculateDuration, addBuildLog, updateBuildStatus } from '@/lib/supabase/build-jobs';
import { ApiResponse, BuildJob, PaginatedResponse } from '@/lib/types';

// GET /api/build - List all build jobs
export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const { searchParams } = new URL(request.url);
        const projectId = searchParams.get('projectId') || undefined;
        const status = searchParams.get('status') || undefined;
        const page = parseInt(searchParams.get('page') || '1');
        const pageSize = parseInt(searchParams.get('pageSize') || '20');

        // Fetch from Supabase
        const builds = await getBuildJobs(projectId, status, pageSize);

        // Add duration calculation
        const buildsWithDuration: BuildJob[] = builds.map(build => ({
            ...build,
            duration: calculateDuration(build.startedAt, build.completedAt),
        }));

        const response: PaginatedResponse<BuildJob> = {
            success: true,
            data: buildsWithDuration,
            pagination: {
                page,
                pageSize,
                total: buildsWithDuration.length,
                totalPages: Math.ceil(buildsWithDuration.length / pageSize),
            },
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('[Build API] GET error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch build jobs' },
            { status: 500 }
        );
    }
}

// POST /api/build - Start a new build job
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
        const { projectId, clusterId, primaryComment } = body;

        // Validate required fields
        if (!projectId || !clusterId) {
            return NextResponse.json(
                { success: false, error: 'Project ID and Cluster ID are required' },
                { status: 400 }
            );
        }

        // Create build job in database
        const newBuild = await createBuildJob(projectId, clusterId);

        // Add initial log
        if (primaryComment) {
            await addBuildLog(newBuild.id, `Build job queued with custom requirement from u/${primaryComment.author}`, 'info');
        } else {
            await addBuildLog(newBuild.id, 'Build job queued', 'info');
        }

        // Trigger build runner asynchronously (non-blocking)
        // In production, this would be a background job/queue
        triggerBuildRunner(newBuild.id, primaryComment).catch(error => {
            console.error('[Build API] Runner error:', error);
        });

        const response: ApiResponse<BuildJob> = {
            success: true,
            data: newBuild,
        };

        return NextResponse.json(response, { status: 201 });
    } catch (error) {
        console.error('[Build API] POST error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to start build job' },
            { status: 500 }
        );
    }
}

interface PrimaryComment {
    id: string;
    author: string;
    content: string;
    upvotes: number;
}

/**
 * Trigger the build runner in the background
 */
async function triggerBuildRunner(buildId: string, primaryComment?: PrimaryComment): Promise<void> {
    // Import dynamically to avoid circular deps
    const { runFullBuildPipeline } = await import('@/lib/jobs/build-pipeline');

    try {
        await runFullBuildPipeline(buildId, primaryComment);
    } catch (error) {
        console.error(`[Build Runner] Failed for build ${buildId}:`, error);
        await updateBuildStatus(buildId, 'failed', {
            error_message: error instanceof Error ? error.message : 'Unknown error',
        });
        await addBuildLog(buildId, `Build failed: ${error instanceof Error ? error.message : 'Unknown error'}`, 'error');
    }
}
