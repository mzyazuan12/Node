import { NextRequest, NextResponse } from 'next/server';
import { mockClusters } from '@/lib/mock-data';
import { ApiResponse, Cluster, PaginatedResponse } from '@/lib/types';

// GET /api/clusters - List clusters with filtering and pagination
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const projectId = searchParams.get('projectId');
        const type = searchParams.get('type'); // 'bug' | 'feature' | 'ux'
        const status = searchParams.get('status'); // 'open' | 'in-progress' | 'resolved' | 'archived'
        const minSeverity = searchParams.get('minSeverity');
        const maxSeverity = searchParams.get('maxSeverity');
        const sortBy = searchParams.get('sortBy') || 'severity'; // 'severity' | 'time' | 'posts'
        const sortOrder = searchParams.get('sortOrder') || 'desc';
        const page = parseInt(searchParams.get('page') || '1');
        const pageSize = parseInt(searchParams.get('pageSize') || '20');

        // TODO: Phase 3 - Replace with Supabase query with filters
        // let query = supabase
        //   .from('clusters')
        //   .select('*', { count: 'exact' });
        // 
        // if (projectId) query = query.eq('project_id', projectId);
        // if (type) query = query.eq('type', type);
        // if (status) query = query.eq('status', status);
        // if (minSeverity) query = query.gte('severity', parseFloat(minSeverity));
        // if (maxSeverity) query = query.lte('severity', parseFloat(maxSeverity));

        // Filter mock data
        let filteredClusters = [...mockClusters];

        if (projectId) {
            filteredClusters = filteredClusters.filter(c => c.projectId === projectId);
        }

        if (type) {
            filteredClusters = filteredClusters.filter(c => c.type === type);
        }

        if (status) {
            filteredClusters = filteredClusters.filter(c => c.status === status);
        }

        if (minSeverity) {
            filteredClusters = filteredClusters.filter(c => c.severity >= parseFloat(minSeverity));
        }

        if (maxSeverity) {
            filteredClusters = filteredClusters.filter(c => c.severity <= parseFloat(maxSeverity));
        }

        // Sort
        filteredClusters.sort((a, b) => {
            let comparison = 0;
            switch (sortBy) {
                case 'severity':
                    comparison = a.severity - b.severity;
                    break;
                case 'posts':
                    comparison = a.posts - b.posts;
                    break;
                case 'time':
                    comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
                    break;
                default:
                    comparison = a.severity - b.severity;
            }
            return sortOrder === 'desc' ? -comparison : comparison;
        });

        // Paginate
        const total = filteredClusters.length;
        const startIndex = (page - 1) * pageSize;
        const paginatedClusters = filteredClusters.slice(startIndex, startIndex + pageSize);

        const response: PaginatedResponse<Cluster> = {
            success: true,
            data: paginatedClusters,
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
            { success: false, error: 'Failed to fetch clusters' },
            { status: 500 }
        );
    }
}
