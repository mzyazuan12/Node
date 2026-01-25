import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { ingestThreadUrl } from '@/lib/sync/sync-service';
import { clusterProject } from '@/lib/supabase/clusters';
import { ApiResponse } from '@/lib/types';

interface RouteParams {
    params: Promise<{ id: string }>;
}

interface ResyncResult {
    commentsUpdated: number;
    clustersRegenerated: number;
    threadUrl: string;
}

// POST /api/clusters/[id]/resync - Resync a cluster's source thread
export async function POST(request: NextRequest, { params }: RouteParams) {
    try {
        const { id } = await params;
        const supabase = createAdminClient();

        // Get the cluster
        const { data: cluster, error: clusterError } = await supabase
            .from('clusters')
            .select('id, project_id')
            .eq('id', id)
            .single();

        if (clusterError || !cluster) {
            return NextResponse.json(
                { success: false, error: 'Cluster not found' },
                { status: 404 }
            );
        }

        // Get the feedback items for this cluster to find the thread URL
        const { data: members } = await supabase
            .from('cluster_members')
            .select('feedback_item_id')
            .eq('cluster_id', id);

        if (!members || members.length === 0) {
            return NextResponse.json(
                { success: false, error: 'No feedback items found in cluster' },
                { status: 400 }
            );
        }

        const feedbackItemIds = members.map(m => m.feedback_item_id);

        // Get the source_id (thread URL) from feedback items
        const { data: feedbackItems } = await supabase
            .from('feedback_items')
            .select('source_id, source_type')
            .in('id', feedbackItemIds)
            .eq('source_type', 'thread_url')
            .limit(1);

        if (!feedbackItems || feedbackItems.length === 0 || !feedbackItems[0].source_id) {
            return NextResponse.json(
                { success: false, error: 'Could not find thread URL for this cluster' },
                { status: 400 }
            );
        }

        const threadUrl = feedbackItems[0].source_id;
        console.log(`[API] Resyncing cluster ${id} from thread: ${threadUrl}`);

        // Resync the thread (with resync mode to remove deleted items)
        const result = await ingestThreadUrl(cluster.project_id, threadUrl, {
            maxComments: 500,
            resync: true,
        });

        if (!result.success) {
            return NextResponse.json(
                { success: false, error: result.error || 'Failed to resync thread' },
                { status: 500 }
            );
        }

        // Re-run clustering to update the cluster
        console.log(`[API] Re-clustering project: ${cluster.project_id}`);
        const clusters = await clusterProject(cluster.project_id);

        const response: ApiResponse<ResyncResult> = {
            success: true,
            data: {
                commentsUpdated: result.commentsIngested,
                clustersRegenerated: clusters.length,
                threadUrl: threadUrl,
            },
        };

        console.log(`[API] ✓ Resync complete: ${result.commentsIngested} comments, ${clusters.length} clusters`);

        return NextResponse.json(response);
    } catch (error) {
        console.error('Cluster resync failed:', error);
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : 'Failed to resync cluster' },
            { status: 500 }
        );
    }
}
