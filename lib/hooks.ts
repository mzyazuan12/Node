// ============================================
// API Client Hooks for Data Fetching
// ============================================

import { useState, useEffect, useCallback } from 'react';
import {
    Project,
    Cluster,
    BuildJob,
    BuildLog,
    GitHubRepo,
    RedditSource,
    ClusterDetail,
    ApiResponse,
    PaginatedResponse,
} from './types';

// ---------- Generic Fetch Hook ----------
function useFetch<T>(url: string, options?: RequestInit) {
    const [data, setData] = useState<T | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isRefreshing, setIsRefreshing] = useState(false);

    const fetchData = useCallback(async (silent = false) => {
        try {
            if (!silent) {
                setLoading(true);
            } else {
                setIsRefreshing(true);
            }
            setError(null);
            const response = await fetch(url, options);
            const result = await response.json();

            if (!result.success) {
                throw new Error(result.error || 'Request failed');
            }

            setData(result.data);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'An error occurred');
        } finally {
            setLoading(false);
            setIsRefreshing(false);
        }
    }, [url, options]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // Silent refetch that doesn't show loading state
    const silentRefetch = useCallback(() => fetchData(true), [fetchData]);

    return { data, loading, error, refetch: fetchData, silentRefetch, isRefreshing };
}

// ---------- Projects ----------
export function useProjects() {
    return useFetch<Project[]>('/api/projects');
}

export async function createProject(input: { name: string; githubRepoUrl?: string }) {
    const response = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
    });
    return response.json() as Promise<ApiResponse<Project>>;
}

// ---------- Clusters ----------
export function useClusters(projectId?: string, filters?: {
    type?: string;
    status?: string;
    minSeverity?: number;
    maxSeverity?: number;
    sortBy?: string;
    sortOrder?: string;
}) {
    const params = new URLSearchParams();
    if (projectId) params.set('projectId', projectId);
    if (filters?.type) params.set('type', filters.type);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.minSeverity) params.set('minSeverity', String(filters.minSeverity));
    if (filters?.maxSeverity) params.set('maxSeverity', String(filters.maxSeverity));
    if (filters?.sortBy) params.set('sortBy', filters.sortBy);
    if (filters?.sortOrder) params.set('sortOrder', filters.sortOrder);

    const url = `/api/clusters?${params.toString()}`;

    const [data, setData] = useState<Cluster[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const response = await fetch(url);
            const result: PaginatedResponse<Cluster> = await response.json();

            if (!result.success) {
                throw new Error('Failed to fetch clusters');
            }

            setData(result.data);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'An error occurred');
        } finally {
            setLoading(false);
        }
    }, [url]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, loading, error, refetch: fetchData };
}

export function useCluster(clusterId: string) {
    return useFetch<ClusterDetail>(`/api/clusters/${clusterId}`);
}

// ---------- Build Jobs ----------
export function useBuilds(projectId?: string, status?: string) {
    const params = new URLSearchParams();
    if (projectId) params.set('projectId', projectId);
    if (status) params.set('status', status);

    const url = `/api/build?${params.toString()}`;

    const [data, setData] = useState<BuildJob[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const response = await fetch(url);
            const result: PaginatedResponse<BuildJob> = await response.json();

            if (!result.success) {
                throw new Error('Failed to fetch builds');
            }

            setData(result.data);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'An error occurred');
        } finally {
            setLoading(false);
        }
    }, [url]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, loading, error, refetch: fetchData };
}

export function useBuild(buildId: string) {
    return useFetch<BuildJob>(`/api/build/${buildId}`);
}

export async function startBuild(
    projectId: string,
    clusterId: string,
    primaryComment?: { id: string; author: string; content: string; upvotes: number }
) {
    const response = await fetch('/api/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, clusterId, primaryComment }),
    });
    return response.json() as Promise<ApiResponse<BuildJob>>;
}

export async function cancelBuild(buildId: string) {
    const response = await fetch(`/api/build/${buildId}`, {
        method: 'DELETE',
    });
    return response.json() as Promise<ApiResponse<void>>;
}

// ---------- Build Logs ----------
export function useBuildLogs(buildId: string, polling = false) {
    const [logs, setLogs] = useState<BuildLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(true);

    useEffect(() => {
        let isMounted = true;
        let timeoutId: NodeJS.Timeout;

        const fetchLogs = async () => {
            try {
                const response = await fetch(`/api/build/${buildId}/logs`);
                const result = await response.json();

                if (!result.success) {
                    throw new Error(result.error || 'Failed to fetch logs');
                }

                if (isMounted) {
                    // Only update logs if there are new ones (prevents re-render)
                    setLogs(prevLogs => {
                        const newLogs = result.data.logs;
                        if (newLogs.length !== prevLogs.length) {
                            return newLogs;
                        }
                        // Compare last log to detect changes
                        if (newLogs.length > 0 && prevLogs.length > 0) {
                            const lastNew = newLogs[newLogs.length - 1];
                            const lastOld = prevLogs[prevLogs.length - 1];
                            if (lastNew.message !== lastOld.message) {
                                return newLogs;
                            }
                        }
                        return prevLogs;
                    });
                    setHasMore(result.data.hasMore);
                    setLoading(false);

                    // Poll if build is still in progress
                    if (polling && result.data.hasMore) {
                        timeoutId = setTimeout(fetchLogs, 1500);
                    }
                }
            } catch (err) {
                if (isMounted) {
                    setError(err instanceof Error ? err.message : 'An error occurred');
                    setLoading(false);
                }
            }
        };

        fetchLogs();

        return () => {
            isMounted = false;
            if (timeoutId) clearTimeout(timeoutId);
        };
    }, [buildId, polling]);

    return { logs, loading, error, hasMore };
}

// ---------- GitHub ----------
export function useGitHubRepos() {
    return useFetch<GitHubRepo[]>('/api/github/repos');
}

export async function connectGitHub() {
    const response = await fetch('/api/github/connect', {
        method: 'POST',
    });
    return response.json() as Promise<ApiResponse<{ redirectUrl: string }>>;
}

// ---------- Reddit Sources ----------
export function useRedditSources(projectId: string) {
    return useFetch<RedditSource>(`/api/reddit/sources?projectId=${projectId}`);
}

export async function saveRedditSources(
    projectId: string,
    subreddits: string[],
    keywords: string[]
) {
    const response = await fetch('/api/reddit/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, subreddits, keywords }),
    });
    return response.json() as Promise<ApiResponse<RedditSource>>;
}

// ---------- Issues ----------
export async function createIssue(clusterId: string, projectId: string) {
    const response = await fetch('/api/issue/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clusterId, projectId }),
    });
    return response.json();
}

// ---------- Reddit Sync ----------
export async function syncReddit(
    projectId: string,
    options: {
        threadUrls?: string[];
        subreddits?: string[];
        runClustering?: boolean;
    } = {}
) {
    const response = await fetch('/api/reddit/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            projectId,
            ...options,
        }),
    });
    return response.json() as Promise<ApiResponse<{
        postsIngested: number;
        commentsIngested: number;
        clustersGenerated: number;
        errors: string[];
    }>>;
}

export async function ingestThreadUrl(
    projectId: string,
    url: string,
    maxComments = 100
) {
    const response = await fetch('/api/reddit/ingest-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, url, maxComments }),
    });
    return response.json() as Promise<ApiResponse<{
        postsIngested: number;
        commentsIngested: number;
    }>>;
}

export async function generateClusters(projectId: string) {
    const response = await fetch('/api/clusters/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
    });
    return response.json();
}

// ---------- Cluster Resync ----------
export async function resyncCluster(clusterId: string) {
    const response = await fetch(`/api/clusters/${clusterId}/resync`, {
        method: 'POST',
    });
    return response.json() as Promise<ApiResponse<{
        commentsUpdated: number;
        clustersRegenerated: number;
        threadUrl: string;
    }>>;
}

