import { NextRequest, NextResponse } from 'next/server';
import { clusterProject } from '@/lib/supabase/clusters';
import { ApiResponse, Cluster } from '@/lib/types';

// POST /api/clusters/generate - Generate clusters from feedback items
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { projectId } = body;

        if (!projectId) {
            return NextResponse.json(
                { success: false, error: 'Project ID is required' },
                { status: 400 }
            );
        }

        console.log(`[CLUSTER API] Generating clusters for project: ${projectId}`);

        // Run clustering on all feedback items for the project
        const clusters = await clusterProject(projectId);

        console.log(`[CLUSTER API] Generated ${clusters.length} clusters`);

        const response: ApiResponse<{
            clusters: Cluster[];
            total: number;
            newClusters: number;
        }> = {
            success: true,
            data: {
                clusters,
                total: clusters.length,
                newClusters: clusters.length,
            },
        };

        return NextResponse.json(response, { status: 201 });
    } catch (error) {
        console.error('Cluster generation failed:', error);
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : 'Failed to generate clusters' },
            { status: 500 }
        );
    }
}
