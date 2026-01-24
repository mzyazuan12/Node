import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/server';
import { Octokit } from '@octokit/rest';
import { ApiResponse, GitHubRepo } from '@/lib/types';

// GET /api/github/repos - List user's GitHub repositories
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

        // Get GitHub token from profile
        const adminClient = createAdminClient();
        const { data: profile } = await adminClient
            .from('profiles')
            .select('github_access_token, github_username')
            .eq('id', user.id)
            .single();

        if (!profile?.github_access_token) {
            return NextResponse.json(
                { success: false, error: 'GitHub not connected' },
                { status: 400 }
            );
        }

        // Fetch repos from GitHub
        const octokit = new Octokit({ auth: profile.github_access_token });

        const { data: repos } = await octokit.rest.repos.listForAuthenticatedUser({
            sort: 'updated',
            per_page: 50,
            affiliation: 'owner,collaborator',
        });

        const formattedRepos: GitHubRepo[] = repos.map(repo => ({
            id: String(repo.id),
            name: repo.name,
            fullName: repo.full_name,
            private: repo.private,
            language: repo.language || undefined,
            stars: repo.stargazers_count || 0,
            updatedAt: getRelativeTime(repo.updated_at || repo.created_at || ''),
        }));

        const response: ApiResponse<GitHubRepo[]> = {
            success: true,
            data: formattedRepos,
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('[GitHub Repos] Error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch repositories' },
            { status: 500 }
        );
    }
}

function getRelativeTime(dateStr: string): string {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'today';
    if (diffDays === 1) return 'yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return `${Math.floor(diffDays / 30)} months ago`;
}
