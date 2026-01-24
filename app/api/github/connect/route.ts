import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ApiResponse } from '@/lib/types';

const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID!;

async function initiateGitHubOAuth() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.json(
            { success: false, error: 'Unauthorized' },
            { status: 401 }
        );
    }

    // Generate state token for CSRF protection
    const state = Buffer.from(JSON.stringify({
        userId: user.id,
        timestamp: Date.now(),
        random: Math.random().toString(36).substring(7),
    })).toString('base64');

    // Build GitHub OAuth URL
    const params = new URLSearchParams({
        client_id: GITHUB_CLIENT_ID,
        redirect_uri: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/github/callback`,
        scope: 'repo read:user user:email',
        state,
    });

    const authUrl = `https://github.com/login/oauth/authorize?${params.toString()}`;

    const response: ApiResponse<{ authUrl: string }> = {
        success: true,
        data: { authUrl },
    };

    return NextResponse.json(response);
}

// GET /api/github/connect - Initiate GitHub OAuth flow
export async function GET() {
    try {
        return await initiateGitHubOAuth();
    } catch (error) {
        console.error('[GitHub Connect] Error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to initiate GitHub connection' },
            { status: 500 }
        );
    }
}

// POST /api/github/connect - Initiate GitHub OAuth flow (backward compatibility)
export async function POST() {
    try {
        return await initiateGitHubOAuth();
    } catch (error) {
        console.error('[GitHub Connect] Error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to initiate GitHub connection' },
            { status: 500 }
        );
    }
}
