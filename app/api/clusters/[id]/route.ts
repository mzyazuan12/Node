import { NextRequest, NextResponse } from 'next/server';
import { getClusterDetail, updateClusterStatus } from '@/lib/supabase/clusters';
import { ApiResponse, ClusterDetail, ClusterStatus } from '@/lib/types';

interface RouteParams {
    params: Promise<{ id: string }>;
}

// GET /api/clusters/[id] - Get cluster details with evidence
export async function GET(request: NextRequest, { params }: RouteParams) {
    try {
        const { id } = await params;

        const clusterDetail = await getClusterDetail(id);

        if (!clusterDetail) {
            return NextResponse.json(
                { success: false, error: 'Cluster not found' },
                { status: 404 }
            );
        }

        const response: ApiResponse<ClusterDetail> = {
            success: true,
            data: clusterDetail,
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('Failed to fetch cluster details:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch cluster details' },
            { status: 500 }
        );
    }
}

// PATCH /api/clusters/[id] - Update cluster status
export async function PATCH(request: NextRequest, { params }: RouteParams) {
    try {
        const { id } = await params;
        const body = await request.json();
        const { status, githubIssueUrl } = body;

        // Validate status
        const validStatuses: ClusterStatus[] = ['open', 'in-progress', 'resolved', 'archived'];
        if (status && !validStatuses.includes(status)) {
            return NextResponse.json(
                { success: false, error: 'Invalid status' },
                { status: 400 }
            );
        }

        await updateClusterStatus(id, status, githubIssueUrl);

        // Fetch updated cluster
        const updatedCluster = await getClusterDetail(id);

        if (!updatedCluster) {
            return NextResponse.json(
                { success: false, error: 'Cluster not found' },
                { status: 404 }
            );
        }

        const response: ApiResponse<ClusterDetail> = {
            success: true,
            data: updatedCluster,
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('Failed to update cluster:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to update cluster' },
            { status: 500 }
        );
    }
}
