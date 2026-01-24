import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { ApiResponse } from '@/lib/types';

interface RedditSource {
    id: string;
    projectId: string;
    subreddits: string[];
    keywords: string[];
    threadUrls: string[];
    lastSyncedAt: string | null;
    createdAt: string;
}

// POST /api/reddit/sources - Store Reddit source configuration
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { projectId, subreddits, keywords, threadUrls } = body;

        // Validate required fields
        if (!projectId) {
            return NextResponse.json(
                { success: false, error: 'Project ID is required' },
                { status: 400 }
            );
        }

        // At least one source type is required
        const hasSubreddits = subreddits && subreddits.length > 0;
        const hasThreadUrls = threadUrls && threadUrls.length > 0;

        if (!hasSubreddits && !hasThreadUrls) {
            return NextResponse.json(
                { success: false, error: 'At least one subreddit or thread URL is required' },
                { status: 400 }
            );
        }

        const supabase = createAdminClient();

        // Upsert reddit source for the project
        const { data, error } = await supabase
            .from('reddit_sources')
            .upsert({
                project_id: projectId,
                subreddits: subreddits || [],
                keywords: keywords || [],
                thread_urls: threadUrls || [],
            }, {
                onConflict: 'project_id',
            })
            .select()
            .single();

        if (error) {
            console.error('[REDDIT SOURCES] Upsert error:', error);
            return NextResponse.json(
                { success: false, error: 'Failed to save Reddit sources' },
                { status: 500 }
            );
        }

        const source: RedditSource = {
            id: data.id,
            projectId: data.project_id,
            subreddits: data.subreddits || [],
            keywords: data.keywords || [],
            threadUrls: data.thread_urls || [],
            lastSyncedAt: data.last_synced_at,
            createdAt: data.created_at,
        };

        const response: ApiResponse<RedditSource> = {
            success: true,
            data: source,
        };

        return NextResponse.json(response, { status: 201 });
    } catch (error) {
        console.error('Failed to save Reddit sources:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to save Reddit sources' },
            { status: 500 }
        );
    }
}

// GET /api/reddit/sources - Get Reddit sources for a project
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const projectId = searchParams.get('projectId');

        if (!projectId) {
            return NextResponse.json(
                { success: false, error: 'Project ID is required' },
                { status: 400 }
            );
        }

        const supabase = createAdminClient();

        const { data, error } = await supabase
            .from('reddit_sources')
            .select('*')
            .eq('project_id', projectId)
            .single();

        if (error && error.code !== 'PGRST116') { // PGRST116 = no rows found
            console.error('[REDDIT SOURCES] Query error:', error);
            return NextResponse.json(
                { success: false, error: 'Failed to fetch Reddit sources' },
                { status: 500 }
            );
        }

        // Return empty source if not found
        if (!data) {
            const emptySource: RedditSource = {
                id: '',
                projectId: projectId,
                subreddits: [],
                keywords: [],
                threadUrls: [],
                lastSyncedAt: null,
                createdAt: new Date().toISOString(),
            };

            return NextResponse.json({
                success: true,
                data: emptySource,
            });
        }

        const source: RedditSource = {
            id: data.id,
            projectId: data.project_id,
            subreddits: data.subreddits || [],
            keywords: data.keywords || [],
            threadUrls: data.thread_urls || [],
            lastSyncedAt: data.last_synced_at,
            createdAt: data.created_at,
        };

        const response: ApiResponse<RedditSource> = {
            success: true,
            data: source,
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('Failed to fetch Reddit sources:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch Reddit sources' },
            { status: 500 }
        );
    }
}
