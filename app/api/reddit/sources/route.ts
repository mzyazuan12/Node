import { NextRequest, NextResponse } from 'next/server';
import { CreateRedditSourceInput, RedditSource, ApiResponse } from '@/lib/types';

// POST /api/reddit/sources - Store Reddit source configuration
export async function POST(request: NextRequest) {
    try {
        const body: CreateRedditSourceInput = await request.json();

        // Validate required fields
        if (!body.projectId) {
            return NextResponse.json(
                { success: false, error: 'Project ID is required' },
                { status: 400 }
            );
        }

        if (!body.subreddits || body.subreddits.length === 0) {
            return NextResponse.json(
                { success: false, error: 'At least one subreddit is required' },
                { status: 400 }
            );
        }

        // TODO: Phase 3 - Replace with Supabase upsert
        // const { data, error } = await supabase
        //   .from('reddit_sources')
        //   .upsert({
        //     project_id: body.projectId,
        //     subreddits: body.subreddits,
        //     keywords: body.keywords || [],
        //   })
        //   .select()
        //   .single();

        // Create mock response
        const newSource: RedditSource = {
            id: `source-${Date.now()}`,
            projectId: body.projectId,
            subreddits: body.subreddits,
            keywords: body.keywords || [],
            createdAt: new Date().toISOString(),
        };

        const response: ApiResponse<RedditSource> = {
            success: true,
            data: newSource,
        };

        return NextResponse.json(response, { status: 201 });
    } catch (error) {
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

        // TODO: Phase 3 - Replace with Supabase query
        // const { data, error } = await supabase
        //   .from('reddit_sources')
        //   .select('*')
        //   .eq('project_id', projectId)
        //   .single();

        // Mock response
        const mockSource: RedditSource = {
            id: 'source-1',
            projectId: projectId,
            subreddits: ['webdev', 'reactjs', 'userexperience'],
            keywords: ['bug', 'feature request', 'issue'],
            createdAt: new Date().toISOString(),
        };

        const response: ApiResponse<RedditSource> = {
            success: true,
            data: mockSource,
        };

        return NextResponse.json(response);
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Failed to fetch Reddit sources' },
            { status: 500 }
        );
    }
}
