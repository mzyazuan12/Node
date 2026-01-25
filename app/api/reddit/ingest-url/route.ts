import { NextRequest, NextResponse } from 'next/server';
import { ingestThreadUrl } from '@/lib/sync/sync-service';
import { clusterProject } from '@/lib/supabase/clusters';
import { isValidRedditUrl } from '@/lib/reddit/thread-parser';
import { ApiResponse } from '@/lib/types';

interface IngestResult {
    postsIngested: number;
    commentsIngested: number;
    clustersGenerated: number;
    url: string;
    postTitle?: string;
    postAuthor?: string;
}

// POST /api/reddit/ingest-url - Ingest a single Reddit thread URL
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { projectId, url, maxComments, runClustering = true, resync = false } = body;

        // Validate required fields
        if (!projectId) {
            return NextResponse.json(
                { success: false, error: 'Project ID is required' },
                { status: 400 }
            );
        }

        if (!url) {
            return NextResponse.json(
                { success: false, error: 'Reddit thread URL is required' },
                { status: 400 }
            );
        }

        // Validate URL format - supports various Reddit URL formats
        // Will auto-convert to /comments/ format during ingestion
        if (!isValidRedditUrl(url)) {
            return NextResponse.json(
                { success: false, error: 'Invalid Reddit URL. Please provide a Reddit post URL (e.g., https://reddit.com/r/subreddit/comments/abc123 or https://reddit.com/r/subreddit/abc123)' },
                { status: 400 }
            );
        }

        console.log(`[API] Ingesting thread URL: ${url} for project: ${projectId}${resync ? ' (resync mode)' : ''}`);
        console.log(`[API] Max comments: ${maxComments || 500}`);

        const result = await ingestThreadUrl(projectId, url, {
            maxComments: maxComments || 500,
            resync: resync,
        });

        if (!result.success) {
            return NextResponse.json(
                { success: false, error: result.error || 'Failed to ingest thread' },
                { status: 500 }
            );
        }

        // Run clustering after successful ingestion
        let clustersGenerated = 0;
        if (runClustering) {
            try {
                console.log(`[API] Running clustering for project: ${projectId}`);
                const clusters = await clusterProject(projectId);
                clustersGenerated = clusters.length;
                console.log(`[API] Generated ${clustersGenerated} clusters`);
            } catch (clusterError) {
                console.error('[API] Clustering error:', clusterError);
                // Don't fail the request if clustering fails
            }
        }

        const response: ApiResponse<IngestResult> = {
            success: true,
            data: {
                postsIngested: result.postsIngested,
                commentsIngested: result.commentsIngested,
                clustersGenerated,
                url: url,
                postTitle: result.postTitle,
                postAuthor: result.postAuthor,
            },
        };

        console.log(`[API] ✓ Ingestion complete:`);
        console.log(`[API]   - Post: "${result.postTitle}" by u/${result.postAuthor}`);
        console.log(`[API]   - ${result.postsIngested} post(s), ${result.commentsIngested} comment(s)`);
        console.log(`[API]   - ${clustersGenerated} cluster(s) generated`);

        return NextResponse.json(response);
    } catch (error) {
        console.error('Thread ingestion failed:', error);
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : 'Failed to ingest Reddit thread' },
            { status: 500 }
        );
    }
}
