import { NextRequest, NextResponse } from 'next/server';
import { getClusters, getClusterStats } from '@/lib/supabase/clusters';
import { Cluster, PaginatedResponse } from '@/lib/types';

// GET /api/clusters - List clusters with filtering and pagination
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const projectId = searchParams.get('projectId');
        const type = searchParams.get('type') as 'bug' | 'feature' | 'ux' | null;
        const status = searchParams.get('status') as 'open' | 'in-progress' | 'resolved' | 'archived' | null;
        const minSeverity = searchParams.get('minSeverity');
        const maxSeverity = searchParams.get('maxSeverity');
        const sortBy = (searchParams.get('sortBy') || 'severity') as 'severity' | 'created_at';
        const sortOrder = (searchParams.get('sortOrder') || 'desc') as 'asc' | 'desc';
        const page = parseInt(searchParams.get('page') || '1');
        const pageSize = parseInt(searchParams.get('pageSize') || '20');

        if (!projectId) {
            return NextResponse.json(
                { success: false, error: 'Project ID is required' },
                { status: 400 }
            );
        }

        // Fetch clusters from database
        const clusters = await getClusters(projectId, {
            type: type || undefined,
            status: status || undefined,
            minSeverity: minSeverity ? parseFloat(minSeverity) : undefined,
            maxSeverity: maxSeverity ? parseFloat(maxSeverity) : undefined,
            sortBy,
            order: sortOrder,
            limit: pageSize,
            offset: (page - 1) * pageSize,
        });

        // Get total count for pagination
        const stats = await getClusterStats(projectId);
        const total = stats.total;

        const response: PaginatedResponse<Cluster> = {
            success: true,
            data: clusters,
            pagination: {
                page,
                pageSize,
                total,
                totalPages: Math.ceil(total / pageSize),
            },
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('Failed to fetch clusters:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch clusters' },
            { status: 500 }
        );
    }
}
