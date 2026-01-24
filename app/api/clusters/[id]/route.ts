import { NextRequest, NextResponse } from 'next/server';
import { getClusterById } from '@/lib/mock-data';
import { ApiResponse, ClusterDetail } from '@/lib/types';

interface RouteParams {
    params: Promise<{ id: string }>;
}

// GET /api/clusters/[id] - Get cluster details
export async function GET(request: NextRequest, { params }: RouteParams) {
    try {
        const { id } = await params;

        // TODO: Phase 3 - Replace with Supabase query
        // const { data: cluster, error } = await supabase
        //   .from('clusters')
        //   .select(`
        //     *,
        //     cluster_members (
        //       feedback_items (*)
        //     )
        //   `)
        //   .eq('id', id)
        //   .single();

        const cluster = getClusterById(id);

        if (!cluster) {
            return NextResponse.json(
                { success: false, error: 'Cluster not found' },
                { status: 404 }
            );
        }

        // Create detailed cluster response
        const clusterDetail: ClusterDetail = {
            ...cluster,
            feedbackItems: [
                {
                    id: 'fi-1',
                    projectId: cluster.projectId,
                    redditId: 'abc123',
                    type: 'post',
                    subreddit: cluster.subreddit.replace('r/', ''),
                    title: 'Dark mode resets every time I refresh - super annoying',
                    body: 'I love the app but the dark mode setting resets every time I refresh the page. Is this a known bug?',
                    author: 'u/devuser123',
                    url: 'https://reddit.com/r/webdev/comments/abc123',
                    upvotes: 89,
                    commentsCount: 23,
                    fetchedAt: new Date().toISOString(),
                },
                {
                    id: 'fi-2',
                    projectId: cluster.projectId,
                    redditId: 'def456',
                    type: 'post',
                    subreddit: cluster.subreddit.replace('r/', ''),
                    title: 'Theme preference not saving?',
                    body: 'Reported this weeks ago. The dark mode preference still doesn\'t save. This is an accessibility issue for people with light sensitivity.',
                    author: 'u/a11y_advocate',
                    url: 'https://reddit.com/r/webdev/comments/def456',
                    upvotes: 67,
                    commentsCount: 8,
                    fetchedAt: new Date().toISOString(),
                },
            ],
            topComments: [
                {
                    id: 'tc-1',
                    author: 'u/senior_dev',
                    content: 'This is likely a localStorage issue. They\'re probably not setting the key properly or it\'s getting cleared on navigation.',
                    upvotes: 34,
                },
                {
                    id: 'tc-2',
                    author: 'u/react_expert',
                    content: 'Check if they\'re using a useEffect that runs on every render instead of only on mount. Classic mistake.',
                    upvotes: 28,
                },
                {
                    id: 'tc-3',
                    author: 'u/css_wizard',
                    content: 'They need to add the class to the HTML element before React hydrates, otherwise you get the flash of wrong theme.',
                    upvotes: 21,
                },
            ],
            severityBreakdown: {
                impact: 8.0,
                frequency: 7.5,
                workaround: 6.0,
                userSentiment: 7.5,
            },
        };

        const response: ApiResponse<ClusterDetail> = {
            success: true,
            data: clusterDetail,
        };

        return NextResponse.json(response);
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Failed to fetch cluster details' },
            { status: 500 }
        );
    }
}

// PATCH /api/clusters/[id] - Update cluster status
export async function PATCH(request: NextRequest, { params }: RouteParams) {
    try {
        const { id } = await params;
        const body = await request.json();

        // TODO: Phase 3 - Replace with Supabase update
        // const { data, error } = await supabase
        //   .from('clusters')
        //   .update({
        //     status: body.status,
        //     github_issue_url: body.githubIssueUrl,
        //     updated_at: new Date().toISOString(),
        //   })
        //   .eq('id', id)
        //   .select()
        //   .single();

        const cluster = getClusterById(id);

        if (!cluster) {
            return NextResponse.json(
                { success: false, error: 'Cluster not found' },
                { status: 404 }
            );
        }

        const updatedCluster = {
            ...cluster,
            ...body,
            updatedAt: new Date().toISOString(),
        };

        const response: ApiResponse<typeof updatedCluster> = {
            success: true,
            data: updatedCluster,
        };

        return NextResponse.json(response);
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Failed to update cluster' },
            { status: 500 }
        );
    }
}
