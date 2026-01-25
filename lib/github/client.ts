// ============================================
// GitHub API Client
// Uses Octokit for GitHub operations
// ============================================

import { Octokit } from '@octokit/rest';
import { Cluster } from '@/lib/types';

interface GitHubIssueResult {
    id: number;
    number: number;
    url: string;
    title: string;
    state: string;
}

interface GitHubPRResult {
    id: number;
    number: number;
    url: string;
    title: string;
    state: string;
    head: {
        ref: string;
    };
}

interface GitHubBranchResult {
    name: string;
    commit: {
        sha: string;
    };
}

export class GitHubClient {
    private octokit: Octokit;
    private owner: string;
    private repo: string;

    constructor(accessToken: string, owner: string, repo: string) {
        this.octokit = new Octokit({ auth: accessToken });
        this.owner = owner;
        this.repo = repo;
    }

    /**
     * Create a GitHub issue from a cluster
     */
    async createIssue(cluster: Cluster): Promise<GitHubIssueResult> {
        const labels = this.getLabelsForCluster(cluster);
        const body = this.generateIssueBody(cluster);

        const { data } = await this.octokit.rest.issues.create({
            owner: this.owner,
            repo: this.repo,
            title: cluster.title,
            body,
            labels,
        });

        return {
            id: data.id,
            number: data.number,
            url: data.html_url,
            title: data.title,
            state: data.state,
        };
    }

    /**
     * Create a new branch from the default branch
     */
    async createBranch(branchName: string): Promise<GitHubBranchResult> {
        // Get the default branch's latest commit
        const { data: repoData } = await this.octokit.rest.repos.get({
            owner: this.owner,
            repo: this.repo,
        });

        const defaultBranch = repoData.default_branch;

        const { data: refData } = await this.octokit.rest.git.getRef({
            owner: this.owner,
            repo: this.repo,
            ref: `heads/${defaultBranch}`,
        });

        // Create the new branch
        const { data } = await this.octokit.rest.git.createRef({
            owner: this.owner,
            repo: this.repo,
            ref: `refs/heads/${branchName}`,
            sha: refData.object.sha,
        });

        return {
            name: branchName,
            commit: {
                sha: data.object.sha,
            },
        };
    }

    /**
     * Create or update a file in a branch
     */
    async updateFile(
        branchName: string,
        filePath: string,
        content: string,
        message: string
    ): Promise<void> {
        // Check if file exists
        let existingSha: string | undefined;
        try {
            const { data } = await this.octokit.rest.repos.getContent({
                owner: this.owner,
                repo: this.repo,
                path: filePath,
                ref: branchName,
            });

            if (!Array.isArray(data) && 'sha' in data) {
                existingSha = data.sha;
            }
        } catch {
            // File doesn't exist, that's fine
        }

        await this.octokit.rest.repos.createOrUpdateFileContents({
            owner: this.owner,
            repo: this.repo,
            path: filePath,
            message,
            content: Buffer.from(content).toString('base64'),
            branch: branchName,
            sha: existingSha,
        });
    }

    /**
     * Create a pull request
     */
    async createPullRequest(
        branchName: string,
        title: string,
        body: string
    ): Promise<GitHubPRResult> {
        // Get the default branch
        const { data: repoData } = await this.octokit.rest.repos.get({
            owner: this.owner,
            repo: this.repo,
        });

        const { data } = await this.octokit.rest.pulls.create({
            owner: this.owner,
            repo: this.repo,
            title,
            body,
            head: branchName,
            base: repoData.default_branch,
        });

        return {
            id: data.id,
            number: data.number,
            url: data.html_url,
            title: data.title,
            state: data.state,
            head: {
                ref: data.head.ref,
            },
        };
    }

    /**
     * Merge a pull request
     */
    async mergePullRequest(
        prNumber: number,
        mergeMethod: 'merge' | 'squash' | 'rebase' = 'squash'
    ): Promise<{ merged: boolean; sha: string; message: string }> {
        const { data } = await this.octokit.rest.pulls.merge({
            owner: this.owner,
            repo: this.repo,
            pull_number: prNumber,
            merge_method: mergeMethod,
        });

        return {
            merged: data.merged,
            sha: data.sha,
            message: data.message,
        };
    }

    /**
     * Get pull request details
     */
    async getPullRequest(prNumber: number): Promise<GitHubPRResult> {
        const { data } = await this.octokit.rest.pulls.get({
            owner: this.owner,
            repo: this.repo,
            pull_number: prNumber,
        });

        return {
            id: data.id,
            number: data.number,
            url: data.html_url,
            title: data.title,
            state: data.state,
            head: {
                ref: data.head.ref,
            },
        };
    }

    /**
     * Get appropriate labels for a cluster
     */
    private getLabelsForCluster(cluster: Cluster): string[] {
        const labels: string[] = ['node-generated'];

        switch (cluster.type) {
            case 'bug':
                labels.push('bug');
                break;
            case 'feature':
                labels.push('enhancement');
                break;
            case 'ux':
                labels.push('ux', 'design');
                break;
        }

        if (cluster.severity >= 8) {
            labels.push('priority: high');
        } else if (cluster.severity >= 5) {
            labels.push('priority: medium');
        } else {
            labels.push('priority: low');
        }

        return labels;
    }

    /**
     * Generate issue body from cluster data
     */
    private generateIssueBody(cluster: Cluster): string {
        const sections: string[] = [];

        // Summary
        sections.push(`## Summary\n\n${cluster.summary}`);

        // Severity
        sections.push(`## Severity: ${cluster.severity}/10\n\nBased on ${cluster.posts} user reports with ${cluster.engagement} total engagement.`);

        // Evidence
        sections.push(`## Evidence\n\n- **${cluster.posts}** posts from Reddit\n- **${cluster.comments}** total comments\n- Source: ${cluster.subreddit}`);

        // Repro steps if available
        if (cluster.reproSteps && cluster.reproSteps.length > 0) {
            sections.push(`## Reproduction Steps\n\n${cluster.reproSteps.map((step, i) => `${i + 1}. ${step}`).join('\n')}`);
        }

        // Acceptance criteria if available
        if (cluster.acceptanceCriteria && cluster.acceptanceCriteria.length > 0) {
            sections.push(`## Acceptance Criteria\n\n${cluster.acceptanceCriteria.map(c => `- [ ] ${c}`).join('\n')}`);
        }

        // Footer
        sections.push(`---\n\n*This issue was automatically generated by [Node](https://github.com/node-app) from Reddit feedback.*`);

        return sections.join('\n\n');
    }
}

/**
 * Generate PR title from cluster
 */
export function generatePRTitle(cluster: Cluster): string {
    const prefix = cluster.type === 'bug' ? 'fix' :
        cluster.type === 'feature' ? 'feat' : 'improve';

    // Clean up title for PR
    const cleanTitle = cluster.title
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .substring(0, 50);

    return `${prefix}: ${cleanTitle}`;
}

/**
 * Generate PR body from cluster and changes
 */
export function generatePRBody(
    cluster: Cluster,
    changes: { file: string; description: string }[]
): string {
    const sections: string[] = [];

    // Header
    sections.push(`## Description\n\nThis PR addresses the issue: **${cluster.title}**`);

    // Link to issue
    if (cluster.githubIssueUrl) {
        sections.push(`Fixes ${cluster.githubIssueUrl}`);
    }

    // Summary
    sections.push(`### Background\n\n${cluster.summary}`);

    // Changes made
    sections.push(`### Changes Made\n\n${changes.map(c => `- **${c.file}**: ${c.description}`).join('\n')}`);

    // Testing
    sections.push(`### Testing\n\n- [ ] Automated tests pass\n- [ ] Manual testing completed\n- [ ] No regressions introduced`);

    // Evidence
    sections.push(`### Evidence from Users\n\n- ${cluster.posts} Reddit posts mentioning this issue\n- Severity score: ${cluster.severity}/10\n- Source: ${cluster.subreddit}`);

    // Footer
    sections.push(`---\n\n*This PR was automatically generated by [Node](https://github.com/node-app) based on user feedback from Reddit.*`);

    return sections.join('\n\n');
}
