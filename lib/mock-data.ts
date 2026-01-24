// ============================================
// Mock Data for API Stubs (Phase 2)
// Will be replaced with Supabase queries in Phase 3
// ============================================

import { Project, Cluster, BuildJob, GitHubRepo, BuildLog } from './types';

// ---------- Mock Projects ----------
export const mockProjects: Project[] = [
    {
        id: 'proj-1',
        userId: 'user-1',
        name: 'my-saas-app',
        githubRepoUrl: 'https://github.com/johndoe/my-saas-app',
        githubRepoOwner: 'johndoe',
        githubRepoName: 'my-saas-app',
        installCommand: 'npm install',
        buildCommand: 'npm run build',
        testCommand: 'npm test',
        status: 'active',
        createdAt: new Date().toISOString(),
    },
    {
        id: 'proj-2',
        userId: 'user-1',
        name: 'landing-page',
        githubRepoUrl: 'https://github.com/johndoe/landing-page',
        githubRepoOwner: 'johndoe',
        githubRepoName: 'landing-page',
        installCommand: 'npm install',
        buildCommand: 'npm run build',
        testCommand: 'npm test',
        status: 'active',
        createdAt: new Date().toISOString(),
    },
    {
        id: 'proj-3',
        userId: 'user-1',
        name: 'mobile-app',
        githubRepoUrl: 'https://github.com/johndoe/mobile-app',
        githubRepoOwner: 'johndoe',
        githubRepoName: 'mobile-app',
        installCommand: 'npm install',
        buildCommand: 'npm run build',
        testCommand: 'npm test',
        status: 'paused',
        createdAt: new Date().toISOString(),
    },
];

// ---------- Mock Clusters ----------
export const mockClusters: Cluster[] = [
    {
        id: 'cluster-1',
        projectId: 'proj-1',
        title: "Dark mode doesn't persist after refresh",
        summary: 'Users report that dark mode setting resets every time they refresh the page or revisit the app.',
        type: 'bug',
        severity: 7.2,
        status: 'open',
        reproSteps: [
            'Enable dark mode in settings',
            'Refresh the page',
            'Observe that theme reverts to light mode',
        ],
        acceptanceCriteria: [
            'Theme preference persists in localStorage',
            'Theme is applied before first paint (no flash)',
            'Works across all browsers (Chrome, Firefox, Safari)',
        ],
        posts: 12,
        comments: 34,
        engagement: 234,
        time: '2h ago',
        subreddit: 'r/webdev',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    },
    {
        id: 'cluster-2',
        projectId: 'proj-1',
        title: 'Add keyboard shortcuts for common actions',
        summary: 'Power users requesting keyboard shortcuts for navigation and common actions.',
        type: 'feature',
        severity: 5.8,
        status: 'open',
        posts: 8,
        comments: 21,
        engagement: 156,
        time: '4h ago',
        subreddit: 'r/reactjs',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    },
    {
        id: 'cluster-3',
        projectId: 'proj-1',
        title: 'Mobile navigation is confusing',
        summary: 'Users on mobile devices find the hamburger menu hard to discover and use.',
        type: 'ux',
        severity: 6.5,
        status: 'open',
        posts: 15,
        comments: 42,
        engagement: 312,
        time: '6h ago',
        subreddit: 'r/userexperience',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    },
    {
        id: 'cluster-4',
        projectId: 'proj-1',
        title: 'Export to CSV not working properly',
        summary: 'CSV exports are missing columns and encoding special characters incorrectly.',
        type: 'bug',
        severity: 8.1,
        status: 'open',
        posts: 23,
        comments: 67,
        engagement: 445,
        time: '8h ago',
        subreddit: 'r/webdev',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    },
    {
        id: 'cluster-5',
        projectId: 'proj-1',
        title: 'Add integration with Notion',
        summary: 'Users want to sync data bidirectionally with Notion for project management workflows.',
        type: 'feature',
        severity: 4.3,
        status: 'open',
        posts: 6,
        comments: 18,
        engagement: 89,
        time: '12h ago',
        subreddit: 'r/productivity',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    },
    {
        id: 'cluster-6',
        projectId: 'proj-1',
        title: 'Accessibility color contrast issues',
        summary: 'Several elements fail WCAG AA standards, particularly in the dashboard charts.',
        type: 'ux',
        severity: 7.8,
        status: 'open',
        posts: 9,
        comments: 34,
        engagement: 167,
        time: '1d ago',
        subreddit: 'r/accessibility',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    },
];

// ---------- Mock Build Jobs ----------
export const mockBuildJobs: BuildJob[] = [
    {
        id: 'build-1',
        projectId: 'proj-1',
        clusterId: 'cluster-1',
        clusterTitle: "Dark mode doesn't persist",
        status: 'pr-opened',
        repo: 'my-saas-app',
        branchName: 'node/cluster-1',
        prNumber: 127,
        prUrl: 'https://github.com/johndoe/my-saas-app/pull/127',
        startedAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
        completedAt: new Date(Date.now() - 7 * 60 * 1000).toISOString(),
        duration: '3m 24s',
        createdAt: new Date().toISOString(),
    },
    {
        id: 'build-2',
        projectId: 'proj-1',
        clusterId: 'cluster-4',
        clusterTitle: 'Export to CSV not working',
        status: 'building',
        repo: 'my-saas-app',
        branchName: 'node/cluster-4',
        startedAt: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
        duration: '2m 12s',
        createdAt: new Date().toISOString(),
    },
    {
        id: 'build-3',
        projectId: 'proj-1',
        clusterId: 'cluster-2',
        clusterTitle: 'Add keyboard shortcuts',
        status: 'queued',
        repo: 'my-saas-app',
        createdAt: new Date().toISOString(),
    },
    {
        id: 'build-4',
        projectId: 'proj-1',
        clusterId: 'cluster-3',
        clusterTitle: 'Mobile navigation issues',
        status: 'failed',
        repo: 'my-saas-app',
        branchName: 'node/cluster-3',
        errorMessage: 'Build failed: npm test exited with code 1',
        startedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        completedAt: new Date(Date.now() - 55 * 60 * 1000).toISOString(),
        duration: '5m 02s',
        createdAt: new Date().toISOString(),
    },
    {
        id: 'build-5',
        projectId: 'proj-1',
        clusterId: 'cluster-6',
        clusterTitle: 'Accessibility color contrast',
        status: 'pr-opened',
        repo: 'my-saas-app',
        branchName: 'node/cluster-6',
        prNumber: 125,
        prUrl: 'https://github.com/johndoe/my-saas-app/pull/125',
        startedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
        completedAt: new Date(Date.now() - 2.9 * 60 * 60 * 1000).toISOString(),
        duration: '4m 15s',
        createdAt: new Date().toISOString(),
    },
];

// ---------- Mock GitHub Repos ----------
export const mockGitHubRepos: GitHubRepo[] = [
    {
        id: 'repo-1',
        name: 'my-saas-app',
        fullName: 'johndoe/my-saas-app',
        private: false,
        language: 'TypeScript',
        stars: 234,
        updatedAt: '2 days ago',
    },
    {
        id: 'repo-2',
        name: 'landing-page',
        fullName: 'johndoe/landing-page',
        private: false,
        language: 'JavaScript',
        stars: 45,
        updatedAt: '1 week ago',
    },
    {
        id: 'repo-3',
        name: 'api-backend',
        fullName: 'johndoe/api-backend',
        private: true,
        language: 'Python',
        stars: 89,
        updatedAt: '3 days ago',
    },
    {
        id: 'repo-4',
        name: 'mobile-app',
        fullName: 'johndoe/mobile-app',
        private: false,
        language: 'TypeScript',
        stars: 156,
        updatedAt: '5 hours ago',
    },
];

// ---------- Mock Build Logs ----------
export const mockBuildLogs: BuildLog[] = [
    { id: 'log-1', buildJobId: 'build-1', timestamp: '00:00', level: 'info', message: 'Build job started' },
    { id: 'log-2', buildJobId: 'build-1', timestamp: '00:02', level: 'info', message: 'Creating isolated sandbox environment...' },
    { id: 'log-3', buildJobId: 'build-1', timestamp: '00:15', level: 'success', message: 'Sandbox created successfully' },
    { id: 'log-4', buildJobId: 'build-1', timestamp: '00:16', level: 'info', message: 'Cloning repository: johndoe/my-saas-app' },
    { id: 'log-5', buildJobId: 'build-1', timestamp: '00:45', level: 'success', message: 'Repository cloned (234 files)' },
    { id: 'log-6', buildJobId: 'build-1', timestamp: '00:46', level: 'info', message: 'Creating branch: node/cluster-1' },
    { id: 'log-7', buildJobId: 'build-1', timestamp: '00:48', level: 'info', message: 'Installing dependencies: npm install' },
    { id: 'log-8', buildJobId: 'build-1', timestamp: '01:35', level: 'success', message: 'Dependencies installed (1,247 packages)' },
    { id: 'log-9', buildJobId: 'build-1', timestamp: '01:36', level: 'info', message: 'Analyzing cluster: Dark mode persistence issue' },
    { id: 'log-10', buildJobId: 'build-1', timestamp: '01:45', level: 'info', message: 'AI generating fix for theme persistence...' },
    { id: 'log-11', buildJobId: 'build-1', timestamp: '02:35', level: 'info', message: 'Applying changes to codebase...' },
    { id: 'log-12', buildJobId: 'build-1', timestamp: '02:36', level: 'info', message: 'Modifying: src/hooks/useTheme.ts' },
    { id: 'log-13', buildJobId: 'build-1', timestamp: '02:48', level: 'info', message: 'Modifying: src/components/ThemeToggle.tsx' },
    { id: 'log-14', buildJobId: 'build-1', timestamp: '02:50', level: 'info', message: 'Running tests: npm test' },
    { id: 'log-15', buildJobId: 'build-1', timestamp: '03:10', level: 'success', message: 'All tests passed (42 tests)' },
    { id: 'log-16', buildJobId: 'build-1', timestamp: '03:12', level: 'info', message: 'Running build: npm run build' },
    { id: 'log-17', buildJobId: 'build-1', timestamp: '03:20', level: 'success', message: 'Build completed successfully' },
    { id: 'log-18', buildJobId: 'build-1', timestamp: '03:21', level: 'info', message: 'Pushing branch to remote...' },
    { id: 'log-19', buildJobId: 'build-1', timestamp: '03:23', level: 'info', message: 'Opening pull request...' },
    { id: 'log-20', buildJobId: 'build-1', timestamp: '03:24', level: 'success', message: 'PR #127 opened: https://github.com/johndoe/my-saas-app/pull/127' },
];

// Helper to get logs for a specific build
export function getLogsForBuild(buildId: string): BuildLog[] {
    return mockBuildLogs.filter(log => log.buildJobId === buildId);
}

// Helper to get cluster by ID
export function getClusterById(clusterId: string): Cluster | undefined {
    return mockClusters.find(c => c.id === clusterId);
}

// Helper to get build by ID
export function getBuildById(buildId: string): BuildJob | undefined {
    return mockBuildJobs.find(b => b.id === buildId);
}
