import { NextRequest, NextResponse } from 'next/server';
import { mockBuildJobs } from '@/lib/mock-data';
import { ApiResponse, BuildJob, CreateBuildInput, PaginatedResponse } from '@/lib/types';

// GET /api/build - List all build jobs
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const projectId = searchParams.get('projectId');
        const status = searchParams.get('status');
        const page = parseInt(searchParams.get('page') || '1');
        const pageSize = parseInt(searchParams.get('pageSize') || '20');

        // TODO: Phase 3 - Replace with Supabase query
        // let query = supabase
        //   .from('build_jobs')
        //   .select('*, clusters(title)', { count: 'exact' })
        //   .order('created_at', { ascending: false });
        // 
        // if (projectId) query = query.eq('project_id', projectId);
        // if (status) query = query.eq('status', status);

        let filteredBuilds = [...mockBuildJobs];

        if (projectId) {
            filteredBuilds = filteredBuilds.filter(b => b.projectId === projectId);
        }

        if (status) {
            filteredBuilds = filteredBuilds.filter(b => b.status === status);
        }

        // Paginate
        const total = filteredBuilds.length;
        const startIndex = (page - 1) * pageSize;
        const paginatedBuilds = filteredBuilds.slice(startIndex, startIndex + pageSize);

        const response: PaginatedResponse<BuildJob> = {
            success: true,
            data: paginatedBuilds,
            pagination: {
                page,
                pageSize,
                total,
                totalPages: Math.ceil(total / pageSize),
            },
        };

        return NextResponse.json(response);
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Failed to fetch build jobs' },
            { status: 500 }
        );
    }
}

// POST /api/build - Start a new build job
export async function POST(request: NextRequest) {
    try {
        const body: CreateBuildInput = await request.json();

        // Validate required fields
        if (!body.projectId || !body.clusterId) {
            return NextResponse.json(
                { success: false, error: 'Project ID and Cluster ID are required' },
                { status: 400 }
            );
        }

        // TODO: Phase 3 - Replace with Supabase insert
        // const { data: build, error } = await supabase
        //   .from('build_jobs')
        //   .insert({
        //     project_id: body.projectId,
        //     cluster_id: body.clusterId,
        //     status: 'queued',
        //   })
        //   .select()
        //   .single();

        // TODO: Phase 5 - Trigger build runner
        // await triggerBuildRunner(build.id);

        const newBuild: BuildJob = {
            id: `build-${Date.now()}`,
            projectId: body.projectId,
            clusterId: body.clusterId,
            clusterTitle: 'New Build', // Would be fetched from cluster
            status: 'queued',
            repo: 'my-saas-app',
            createdAt: new Date().toISOString(),
        };

        console.log(`[STUB] Created build job: ${newBuild.id} for cluster: ${body.clusterId}`);

        const response: ApiResponse<BuildJob> = {
            success: true,
            data: newBuild,
        };

        return NextResponse.json(response, { status: 201 });
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Failed to start build job' },
            { status: 500 }
        );
    }
}
