import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getBuildJob, updateBuildStatus, addBuildLog, calculateDuration } from '@/lib/supabase/build-jobs';
import { ApiResponse, BuildJob } from '@/lib/types';

interface RouteParams {
    params: Promise<{ id: string }>;
}

// GET /api/build/[id] - Get build job details
export async function GET(request: NextRequest, { params }: RouteParams) {
    try {
        const { id } = await params;

        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const build = await getBuildJob(id);

        if (!build) {
            return NextResponse.json(
                { success: false, error: 'Build job not found' },
                { status: 404 }
            );
        }

        // Add duration calculation
        const buildWithDuration: BuildJob = {
            ...build,
            duration: calculateDuration(build.startedAt, build.completedAt),
        };

        const response: ApiResponse<BuildJob> = {
            success: true,
            data: buildWithDuration,
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('[Build API] GET by ID error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch build job' },
            { status: 500 }
        );
    }
}

// DELETE /api/build/[id] - Cancel a build job
export async function DELETE(request: NextRequest, { params }: RouteParams) {
    try {
        const { id } = await params;

        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const build = await getBuildJob(id);

        if (!build) {
            return NextResponse.json(
                { success: false, error: 'Build job not found' },
                { status: 404 }
            );
        }

        // Only allow cancelling queued or in-progress builds
        const cancellableStatuses = ['queued', 'sandboxing', 'planning', 'coding', 'verifying', 'pushing'];
        if (!cancellableStatuses.includes(build.status)) {
            return NextResponse.json(
                { success: false, error: 'Can only cancel active builds' },
                { status: 400 }
            );
        }

        // Update status to cancelled
        await updateBuildStatus(id, 'cancelled');
        await addBuildLog(id, 'Build cancelled by user', 'warning');

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('[Build API] DELETE error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to cancel build job' },
            { status: 500 }
        );
    }
}
