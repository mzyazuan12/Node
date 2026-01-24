import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/server';
import { ApiResponse } from '@/lib/types';

interface IntegrationsStatus {
    github: {
        connected: boolean;
        username: string | null;
        connectedAt: string | null;
    };
    reddit: {
        configured: boolean;
        sourcesCount: number;
    };
}

// GET /api/integrations/status - Get integration status for current user
export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const adminClient = createAdminClient();

        // Get profile for GitHub connection status
        const { data: profile } = await adminClient
            .from('profiles')
            .select('github_username, github_access_token, updated_at')
            .eq('id', user.id)
            .single();

        // Get reddit sources count for the user's projects
        const { data: projects } = await adminClient
            .from('projects')
            .select('id')
            .eq('user_id', user.id);

        let redditSourcesCount = 0;
        if (projects && projects.length > 0) {
            const projectIds = projects.map(p => p.id);
            const { count } = await adminClient
                .from('reddit_sources')
                .select('*', { count: 'exact', head: true })
                .in('project_id', projectIds);
            redditSourcesCount = count || 0;
        }

        const status: IntegrationsStatus = {
            github: {
                connected: !!profile?.github_access_token,
                username: profile?.github_username || null,
                connectedAt: profile?.github_access_token ? profile?.updated_at : null,
            },
            reddit: {
                configured: redditSourcesCount > 0,
                sourcesCount: redditSourcesCount,
            },
        };

        const response: ApiResponse<IntegrationsStatus> = {
            success: true,
            data: status,
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('[Integrations Status] Error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch integration status' },
            { status: 500 }
        );
    }
}
