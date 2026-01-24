import { NextRequest, NextResponse } from 'next/server';
import { getClusterById } from '@/lib/mock-data';
import { ApiResponse } from '@/lib/types';

interface CreateIssueInput {
    clusterId: string;
    projectId: string;
}

interface GitHubIssue {
    id: string;
    number: number;
    url: string;
    title: string;
    state: 'open' | 'closed';
}

// POST /api/issue/create - Create GitHub issue from cluster
export async function POST(request: NextRequest) {
    try {
        const body: CreateIssueInput = await request.json();

        // Validate required fields
        if (!body.clusterId) {
            return NextResponse.json(
                { success: false, error: 'Cluster ID is required' },
                { status: 400 }
            );
        }

        const cluster = getClusterById(body.clusterId);

        if (!cluster) {
            return NextResponse.json(
                { success: false, error: 'Cluster not found' },
                { status: 404 }
            );
        }

        // TODO: Phase 5 - Replace with real GitHub API call
        // const octokit = new Octokit({ auth: accessToken });
        // 
        // const issueBody = generateIssueBody(cluster);
        // 
        // const { data: issue } = await octokit.rest.issues.create({
        //   owner: project.githubRepoOwner,
        //   repo: project.githubRepoName,
        //   title: cluster.title,
        //   body: issueBody,
        //   labels: [cluster.type, 'node-generated'],
        // });
        //
        // Update cluster with issue URL
        // await supabase
        //   .from('clusters')
        //   .update({ github_issue_url: issue.html_url })
        //   .eq('id', body.clusterId);

        // Generate mock issue number
        const issueNumber = Math.floor(Math.random() * 100) + 100;

        const mockIssue: GitHubIssue = {
            id: `issue-${Date.now()}`,
            number: issueNumber,
            url: `https://github.com/johndoe/my-saas-app/issues/${issueNumber}`,
            title: cluster.title,
            state: 'open',
        };

        console.log(`[STUB] Created GitHub issue #${issueNumber} for cluster: ${cluster.title}`);

        const response: ApiResponse<GitHubIssue> = {
            success: true,
            data: mockIssue,
        };

        return NextResponse.json(response, { status: 201 });
    } catch (error) {
        console.error('Failed to create issue:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to create GitHub issue' },
            { status: 500 }
        );
    }
}
