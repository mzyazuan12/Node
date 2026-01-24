import { NextRequest, NextResponse } from 'next/server';
import { ingestThreadUrl } from '@/lib/sync/sync-service';
import { ApiResponse } from '@/lib/types';

interface IngestResult {
    postsIngested: number;
    commentsIngested: number;
}

// POST /api/reddit/ingest-url - Ingest a single Reddit thread URL
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { projectId, url, maxComments } = body;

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

        // Validate URL format
        if (!url.includes('reddit.com') || !url.includes('/comments/')) {
            return NextResponse.json(
                { success: false, error: 'Invalid Reddit thread URL. Must be a full thread URL (e.g., https://reddit.com/r/subreddit/comments/...)' },
                { status: 400 }
            );
        }

        console.log(`[API] Ingesting thread URL: ${url} for project: ${projectId}`);

        const result = await ingestThreadUrl(projectId, url, {
            maxComments: maxComments || 100,
        });

        if (!result.success) {
            return NextResponse.json(
                { success: false, error: result.error || 'Failed to ingest thread' },
                { status: 500 }
            );
        }

        const response: ApiResponse<IngestResult> = {
            success: true,
            data: {
                postsIngested: result.postsIngested,
                commentsIngested: result.commentsIngested,
            },
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('Thread ingestion failed:', error);
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : 'Failed to ingest Reddit thread' },
            { status: 500 }
        );
    }
}
