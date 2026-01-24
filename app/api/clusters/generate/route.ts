import { NextRequest, NextResponse } from 'next/server';
import { clusterFeedbackItems, generateReproSteps, generateAcceptanceCriteria } from '@/lib/clustering/simple-cluster';
import { mockClusters } from '@/lib/mock-data';
import { ApiResponse, Cluster, FeedbackItem } from '@/lib/types';

// POST /api/clusters/generate - Generate clusters from feedback items
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { projectId, feedbackItems } = body;

        if (!projectId) {
            return NextResponse.json(
                { success: false, error: 'Project ID is required' },
                { status: 400 }
            );
        }

        // If no feedback items provided, use mock data for demo
        if (!feedbackItems || feedbackItems.length === 0) {
            console.log('[CLUSTER] No feedback items provided, returning mock clusters');

            // Return mock clusters with generated repro steps and acceptance criteria
            const enhancedClusters = mockClusters.map(cluster => ({
                ...cluster,
                reproSteps: cluster.reproSteps || generateReproSteps([]),
                acceptanceCriteria: cluster.acceptanceCriteria || generateAcceptanceCriteria(cluster),
            }));

            return NextResponse.json({
                success: true,
                data: {
                    clusters: enhancedClusters,
                    total: enhancedClusters.length,
                    newClusters: 0,
                },
                message: 'Using mock clusters. Sync Reddit data first for real clustering.',
            });
        }

        // Cluster the feedback items
        const clusters = clusterFeedbackItems(feedbackItems, projectId);

        // Enhance clusters with repro steps and acceptance criteria
        const enhancedClusters = clusters.map(cluster => ({
            ...cluster,
            reproSteps: generateReproSteps(feedbackItems.filter((i: FeedbackItem) =>
                // In a real implementation, we'd track which items belong to which cluster
                true
            )),
            acceptanceCriteria: generateAcceptanceCriteria(cluster),
        }));

        // TODO: Phase 3 - Store clusters in Supabase
        // const { data, error } = await supabase
        //   .from('clusters')
        //   .insert(enhancedClusters.map(c => ({
        //     project_id: projectId,
        //     title: c.title,
        //     summary: c.summary,
        //     type: c.type,
        //     severity: c.severity,
        //     status: 'open',
        //     repro_steps: c.reproSteps,
        //     acceptance_criteria: c.acceptanceCriteria,
        //   })))
        //   .select();

        console.log(`[CLUSTER] Generated ${enhancedClusters.length} clusters from ${feedbackItems.length} items`);

        const response: ApiResponse<{
            clusters: Cluster[];
            total: number;
            newClusters: number;
        }> = {
            success: true,
            data: {
                clusters: enhancedClusters,
                total: enhancedClusters.length,
                newClusters: enhancedClusters.length,
            },
        };

        return NextResponse.json(response, { status: 201 });
    } catch (error) {
        console.error('Cluster generation failed:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to generate clusters' },
            { status: 500 }
        );
    }
}
