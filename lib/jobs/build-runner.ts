// ============================================
// Build Job Runner
// Orchestrates the PR generation process
// ============================================

import { GitHubClient, generatePRTitle, generatePRBody } from '@/lib/github/client';
import { Cluster, BuildJob, BuildLog } from '@/lib/types';
import { generateSafeChanges } from '@/lib/jobs/code-changes';
import type { CodeChange } from '@/lib/jobs/code-changes';

export type LogCallback = (log: Omit<BuildLog, 'id' | 'buildJobId'>) => void;

interface BuildResult {
    success: boolean;
    prNumber?: number;
    prUrl?: string;
    branchName?: string;
    error?: string;
}

/**
 * Main build runner - orchestrates the full PR generation flow
 */
export async function runBuild(
    buildJob: BuildJob,
    cluster: Cluster,
    githubToken: string,
    repoOwner: string,
    repoName: string,
    onLog: LogCallback
): Promise<BuildResult> {
    const startTime = Date.now();
    const branchName = `node/cluster-${cluster.id.replace('cluster-', '')}`;

    try {
        // Initialize GitHub client
        onLog({ timestamp: formatTime(0), level: 'info', message: 'Build job started' });
        onLog({ timestamp: formatTime(100), level: 'info', message: 'Initializing GitHub client...' });

        const github = new GitHubClient(githubToken, repoOwner, repoName);

        // Step 1: Create branch
        onLog({ timestamp: formatTime(500), level: 'info', message: `Creating branch: ${branchName}` });

        try {
            await github.createBranch(branchName);
            onLog({ timestamp: formatTime(1500), level: 'success', message: 'Branch created successfully' });
        } catch (error) {
            // Branch might already exist
            onLog({ timestamp: formatTime(1500), level: 'warning', message: 'Branch may already exist, continuing...' });
        }

        // Step 2: Generate safe code changes
        onLog({ timestamp: formatTime(2000), level: 'info', message: 'Analyzing cluster and generating changes...' });

        const changes = generateSafeChanges(cluster);

        if (changes.length === 0) {
            onLog({ timestamp: formatTime(3000), level: 'warning', message: 'No safe changes could be generated' });
            return {
                success: false,
                error: 'No safe changes could be generated for this cluster',
            };
        }

        onLog({ timestamp: formatTime(3000), level: 'success', message: `Generated ${changes.length} code change(s)` });

        // Step 3: Apply changes
        onLog({ timestamp: formatTime(3500), level: 'info', message: 'Applying changes to codebase...' });

        for (const change of changes) {
            onLog({ timestamp: formatTime(3500 + changes.indexOf(change) * 500), level: 'info', message: `Modifying: ${change.file}` });

            await github.updateFile(
                branchName,
                change.file,
                change.content,
                `fix: ${change.description}`
            );
        }

        onLog({ timestamp: formatTime(5000), level: 'success', message: 'All changes applied successfully' });

        // Step 4: Create PR
        onLog({ timestamp: formatTime(5500), level: 'info', message: 'Opening pull request...' });

        const prTitle = generatePRTitle(cluster);
        const prBody = generatePRBody(
            cluster,
            changes.map((c: CodeChange) => ({ file: c.file, description: c.description }))
        );

        const pr = await github.createPullRequest(branchName, prTitle, prBody);

        onLog({ timestamp: formatTime(6000), level: 'success', message: `PR #${pr.number} opened: ${pr.url}` });

        return {
            success: true,
            prNumber: pr.number,
            prUrl: pr.url,
            branchName,
        };

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        onLog({ timestamp: formatTime(Date.now() - startTime), level: 'error', message: `Build failed: ${errorMessage}` });

        return {
            success: false,
            branchName,
            error: errorMessage,
        };
    }
}

/**
 * Format elapsed time as MM:SS
 */
function formatTime(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
}

/**
 * Simulate a build for demo/testing purposes
 */
export async function simulateBuild(
    buildJob: BuildJob,
    cluster: Cluster,
    onLog: LogCallback
): Promise<BuildResult> {
    const logs = [
        { time: 0, level: 'info' as const, message: 'Build job started' },
        { time: 200, level: 'info' as const, message: 'Creating isolated sandbox environment...' },
        { time: 1500, level: 'success' as const, message: 'Sandbox created successfully' },
        { time: 1600, level: 'info' as const, message: `Cloning repository: ${buildJob.repo}` },
        { time: 4500, level: 'success' as const, message: 'Repository cloned (234 files)' },
        { time: 4600, level: 'info' as const, message: `Creating branch: node/cluster-${cluster.id}` },
        { time: 4800, level: 'info' as const, message: 'Installing dependencies: npm install' },
        { time: 9500, level: 'success' as const, message: 'Dependencies installed (1,247 packages)' },
        { time: 9600, level: 'info' as const, message: `Analyzing cluster: ${cluster.title}` },
        { time: 10500, level: 'info' as const, message: 'AI generating fix...' },
        { time: 15000, level: 'info' as const, message: 'Applying changes to codebase...' },
        { time: 15100, level: 'info' as const, message: 'Modifying: src/hooks/useTheme.ts' },
        { time: 15400, level: 'info' as const, message: 'Modifying: src/components/ThemeToggle.tsx' },
        { time: 15700, level: 'info' as const, message: 'Running tests: npm test' },
        { time: 18000, level: 'success' as const, message: 'All tests passed (42 tests)' },
        { time: 18100, level: 'info' as const, message: 'Running build: npm run build' },
        { time: 20000, level: 'success' as const, message: 'Build completed successfully' },
        { time: 20100, level: 'info' as const, message: 'Pushing branch to remote...' },
        { time: 20500, level: 'info' as const, message: 'Opening pull request...' },
        { time: 20600, level: 'success' as const, message: `PR #${Math.floor(Math.random() * 100) + 100} opened: https://github.com/${buildJob.repo}/pull/${Math.floor(Math.random() * 100) + 100}` },
    ];

    // Emit logs with simulated timing
    for (const log of logs) {
        await new Promise(resolve => setTimeout(resolve, log.time > 0 ? 100 : 0)); // Speed up for demo
        onLog({
            timestamp: formatTime(log.time),
            level: log.level,
            message: log.message,
        });
    }

    const prNumber = Math.floor(Math.random() * 100) + 100;
    return {
        success: true,
        prNumber,
        prUrl: `https://github.com/${buildJob.repo}/pull/${prNumber}`,
        branchName: `node/cluster-${cluster.id}`,
    };
}
