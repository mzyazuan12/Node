import { NextRequest, NextResponse } from 'next/server';
import { mockGitHubRepos } from '@/lib/mock-data';
import { ApiResponse, GitHubRepo } from '@/lib/types';

// GET /api/github/repos - List user's GitHub repositories
export async function GET(request: NextRequest) {
    try {
        // TODO: Phase 5 - Replace with real GitHub API call
        // const octokit = new Octokit({ auth: accessToken });
        // const { data: repos } = await octokit.rest.repos.listForAuthenticatedUser({
        //   sort: 'updated',
        //   per_page: 50,
        // });

        const response: ApiResponse<GitHubRepo[]> = {
            success: true,
            data: mockGitHubRepos,
        };

        return NextResponse.json(response);
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Failed to fetch repositories' },
            { status: 500 }
        );
    }
}
