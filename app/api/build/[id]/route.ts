import { NextRequest, NextResponse } from 'next/server';
import { getBuildById } from '@/lib/mock-data';
import { ApiResponse, BuildJob } from '@/lib/types';

interface RouteParams {
    params: Promise<{ id: string }>;
}

// GET /api/build/[id] - Get build job details
export async function GET(request: NextRequest, { params }: RouteParams) {
    try {
        const { id } = await params;

        // TODO: Phase 3 - Replace with Supabase query
        // const { data: build, error } = await supabase
        //   .from('build_jobs')
        //   .select('*, clusters(title, type)')
        //   .eq('id', id)
        //   .single();

        const build = getBuildById(id);

        if (!build) {
            return NextResponse.json(
                { success: false, error: 'Build job not found' },
                { status: 404 }
            );
        }

        const response: ApiResponse<BuildJob> = {
            success: true,
            data: build,
        };

        return NextResponse.json(response);
    } catch (error) {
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

        const build = getBuildById(id);

        if (!build) {
            return NextResponse.json(
                { success: false, error: 'Build job not found' },
                { status: 404 }
            );
        }

        if (build.status !== 'queued' && build.status !== 'building') {
            return NextResponse.json(
                { success: false, error: 'Can only cancel queued or building jobs' },
                { status: 400 }
            );
        }

        // TODO: Phase 5 - Actually cancel the build runner
        // await cancelBuildRunner(id);

        // TODO: Phase 3 - Update status in Supabase
        // await supabase
        //   .from('build_jobs')
        //   .update({ status: 'cancelled' })
        //   .eq('id', id);

        console.log(`[STUB] Cancelled build job: ${id}`);

        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Failed to cancel build job' },
            { status: 500 }
        );
    }
}
