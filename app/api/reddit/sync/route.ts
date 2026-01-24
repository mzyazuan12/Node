import { NextRequest, NextResponse } from 'next/server';
import { syncProject, ingestThreadUrl } from '@/lib/sync/sync-service';
import { clusterProject } from '@/lib/supabase/clusters';
import { ApiResponse } from '@/lib/types';

interface SyncResult {
    postsIngested: number;
    commentsIngested: number;
    clustersGenerated: number;
    duration: number;
    errors: string[];
}

// POST /api/reddit/sync - Sync Reddit data and generate clusters
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { projectId, threadUrls, subreddits, keywords, runClustering = true } = body;

        // Validate required fields
        if (!projectId) {
            return NextResponse.json(
                { success: false, error: 'Project ID is required' },
                { status: 400 }
            );
        }

        console.log(`[SYNC API] Starting sync for project: ${projectId}`);

        let totalPosts = 0;
        let totalComments = 0;
        const errors: string[] = [];

        // Ingest thread URLs if provided (Link Ingestion Mode - no API needed)
        if (threadUrls && Array.isArray(threadUrls) && threadUrls.length > 0) {
            console.log(`[SYNC API] Ingesting ${threadUrls.length} thread URLs`);

            for (const url of threadUrls) {
                if (!url || typeof url !== 'string') continue;

                const result = await ingestThreadUrl(projectId, url);

                if (result.success) {
                    totalPosts += result.postsIngested;
                    totalComments += result.commentsIngested;
                } else if (result.error) {
                    errors.push(`${url}: ${result.error}`);
                }

                // Small delay between requests
                await new Promise(resolve => setTimeout(resolve, 300));
            }
        }

        // Run full project sync if subreddits configured or no URLs provided
        if (subreddits && Array.isArray(subreddits) && subreddits.length > 0) {
            console.log(`[SYNC API] Running full project sync`);

            const syncResult = await syncProject(projectId);

            totalPosts += syncResult.postsIngested;
            totalComments += syncResult.commentsIngested;
            errors.push(...syncResult.errors);
        }

        // Generate clusters if requested
        let clustersGenerated = 0;
        if (runClustering && (totalPosts > 0 || totalComments > 0)) {
            console.log(`[SYNC API] Running clustering`);
            const clusters = await clusterProject(projectId);
            clustersGenerated = clusters.length;
        }

        const response: ApiResponse<SyncResult> = {
            success: true,
            data: {
                postsIngested: totalPosts,
                commentsIngested: totalComments,
                clustersGenerated,
                duration: 0, // Would calculate from sync
                errors,
            },
        };

        console.log(`[SYNC API] Complete. Posts: ${totalPosts}, Comments: ${totalComments}, Clusters: ${clustersGenerated}`);

        return NextResponse.json(response);
    } catch (error) {
        console.error('Reddit sync failed:', error);
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : 'Failed to sync Reddit data' },
            { status: 500 }
        );
    }
}
