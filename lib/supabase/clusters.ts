// ============================================
// Clusters Database Service
// CRUD operations for clusters and members
// ============================================

import { createAdminClient } from './server';
import { FeedbackItem, getFeedbackItems, getFeedbackItemsByIds } from './feedback';
import { Cluster, ClusterDetail, ClusterType, ClusterStatus } from '../types';

// ---------- Severity Calculation ----------

/**
 * Compute severity score for a cluster using deterministic formula
 * Formula: 2*sum(score) + 3*member_count + 5*unique_authors + recency_bonus
 * Normalized to 1-10 scale
 */
export function computeSeverity(items: FeedbackItem[]): number {
    if (items.length === 0) return 5.0;

    const totalScore = items.reduce((sum, i) => sum + (i.score || 0), 0);
    const memberCount = items.length;
    const uniqueAuthors = new Set(items.map(i => i.author).filter(a => a && a !== '[deleted]')).size;

    // Recency boost: newest item within last 24h = +20, last week = +10
    const newest = Math.max(...items.map(i => new Date(i.created_utc).getTime()));
    const hoursAgo = (Date.now() - newest) / (1000 * 60 * 60);
    const recencyBonus = hoursAgo < 24 ? 20 : hoursAgo < 168 ? 10 : 0;

    const rawScore = 2 * totalScore + 3 * memberCount + 5 * uniqueAuthors + recencyBonus;

    // Normalize to 1-10 scale (divide by 50, cap at 10)
    const normalized = Math.min(10, Math.max(1, rawScore / 50));

    return Math.round(normalized * 10) / 10;
}

/**
 * Calculate relative time string
 */
function getRelativeTime(date: Date | string): string {
    const now = new Date();
    const then = new Date(date);
    const diffMs = now.getTime() - then.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return `${Math.floor(diffDays / 7)}w ago`;
}

// ---------- Type Detection ----------

const BUG_KEYWORDS = [
    'bug', 'broken', 'error', 'crash', 'not working', "doesn't work", 'fail',
    'issue', 'problem', 'wrong', 'incorrect', 'missing', 'stuck', 'freeze',
    'loading', 'slow', 'timeout', 'exception', 'null', 'undefined',
];

const FEATURE_KEYWORDS = [
    'feature', 'request', 'suggestion', 'would be nice', 'please add',
    'wish', 'want', 'need', 'should have', 'could you', 'add support',
    'integration', 'implement', 'enhancement', 'improve', 'better',
];

const UX_KEYWORDS = [
    'confusing', 'hard to', 'difficult', 'unclear', 'unintuitive',
    'accessibility', 'a11y', 'mobile', 'responsive', 'design', 'layout',
    'navigation', 'menu', 'button', 'font', 'color', 'contrast',
    'user experience', 'ux', 'usability', 'user friendly',
];

function detectType(text: string): ClusterType {
    const lowerText = text.toLowerCase();

    let bugScore = 0;
    let featureScore = 0;
    let uxScore = 0;

    for (const keyword of BUG_KEYWORDS) {
        if (lowerText.includes(keyword)) bugScore++;
    }

    for (const keyword of FEATURE_KEYWORDS) {
        if (lowerText.includes(keyword)) featureScore++;
    }

    for (const keyword of UX_KEYWORDS) {
        if (lowerText.includes(keyword)) uxScore++;
    }

    if (bugScore >= featureScore && bugScore >= uxScore) return 'bug';
    if (featureScore >= bugScore && featureScore >= uxScore) return 'feature';
    return 'ux';
}

// ---------- Clustering Logic ----------

/**
 * Simple text similarity (Jaccard-like)
 */
function textSimilarity(text1: string, text2: string): number {
    const words1 = new Set(text1.toLowerCase().split(/\s+/).filter(w => w.length > 3));
    const words2 = new Set(text2.toLowerCase().split(/\s+/).filter(w => w.length > 3));

    const intersection = [...words1].filter(w => words2.has(w)).length;
    const union = new Set([...words1, ...words2]).size;

    return union > 0 ? intersection / union : 0;
}

interface ClusterGroup {
    items: FeedbackItem[];
    type: ClusterType;
    title: string;
    summary: string;
}

/**
 * Group feedback items into clusters
 */
function groupIntoClusters(items: FeedbackItem[], similarityThreshold = 0.3): ClusterGroup[] {
    const clusters: ClusterGroup[] = [];
    const assigned = new Set<string>();

    // Sort by score to prioritize popular items as cluster seeds
    const sortedItems = [...items].sort((a, b) => (b.score || 0) - (a.score || 0));

    for (const item of sortedItems) {
        if (assigned.has(item.id)) continue;

        const clusterItems: FeedbackItem[] = [item];
        assigned.add(item.id);

        const seedText = `${item.title || ''} ${item.body || ''}`;

        // Find similar items
        for (const candidate of sortedItems) {
            if (assigned.has(candidate.id)) continue;

            const candidateText = `${candidate.title || ''} ${candidate.body || ''}`;
            const similarity = textSimilarity(seedText, candidateText);

            if (similarity >= similarityThreshold) {
                clusterItems.push(candidate);
                assigned.add(candidate.id);
            }
        }

        // Only create cluster if meaningful (lowered threshold for testing - 1+ upvote)
        if (clusterItems.length > 1 || (item.score !== undefined && item.score >= 1)) {
            const allText = clusterItems.map(i => `${i.title || ''} ${i.body || ''}`).join(' ');
            const type = detectType(allText);

            const title = item.title || allText.substring(0, 80) || 'Untitled cluster';
            const summary = `${clusterItems.length} posts about ${type === 'bug' ? 'a bug' : type === 'feature' ? 'a feature request' : 'a UX issue'}.`;

            clusters.push({
                items: clusterItems,
                type,
                title,
                summary,
            });
        }
    }

    return clusters;
}

// ---------- Database Operations ----------

export interface ClusterFilters {
    type?: ClusterType;
    status?: ClusterStatus;
    minSeverity?: number;
    maxSeverity?: number;
    sortBy?: 'severity' | 'created_at' | 'updated_at';
    order?: 'asc' | 'desc';
    limit?: number;
    offset?: number;
}

/**
 * Run clustering for a project and save results
 */
export async function clusterProject(projectId: string): Promise<Cluster[]> {
    const supabase = createAdminClient();

    console.log(`[CLUSTER] Running clustering for project: ${projectId}`);

    // Get all feedback items for the project
    const items = await getFeedbackItems(projectId, { limit: 1000 });

    if (items.length === 0) {
        console.log('[CLUSTER] No feedback items to cluster');
        return [];
    }

    // Group into clusters
    const groups = groupIntoClusters(items);

    console.log(`[CLUSTER] Found ${groups.length} clusters from ${items.length} items`);

    // Delete existing clusters for this project
    await supabase
        .from('cluster_members')
        .delete()
        .in('cluster_id',
            (await supabase.from('clusters').select('id').eq('project_id', projectId)).data?.map(c => c.id) || []
        );

    await supabase
        .from('clusters')
        .delete()
        .eq('project_id', projectId);

    // Save new clusters
    const savedClusters: Cluster[] = [];

    for (const group of groups) {
        const severity = computeSeverity(group.items);

        // Insert cluster
        const { data: cluster, error: clusterError } = await supabase
            .from('clusters')
            .insert({
                project_id: projectId,
                title: group.title,
                summary: group.summary,
                type: group.type,
                severity,
                status: 'open',
            })
            .select()
            .single();

        if (clusterError || !cluster) {
            console.error('[CLUSTER] Error inserting cluster:', clusterError);
            continue;
        }

        // Insert cluster members
        const members = group.items.map(item => ({
            cluster_id: cluster.id,
            feedback_item_id: item.id,
        }));

        const { error: membersError } = await supabase
            .from('cluster_members')
            .insert(members);

        if (membersError) {
            console.error('[CLUSTER] Error inserting members:', membersError);
        }

        // Calculate stats
        const totalComments = group.items.reduce((sum, i) => sum + (i.num_comments || 0), 0);
        const totalEngagement = group.items.reduce((sum, i) => sum + (i.score || 0) + (i.num_comments || 0), 0);

        savedClusters.push({
            id: cluster.id,
            projectId: cluster.project_id,
            title: cluster.title,
            summary: cluster.summary || '',
            type: cluster.type as ClusterType,
            severity: cluster.severity,
            status: cluster.status as ClusterStatus,
            reproSteps: cluster.repro_steps || [],
            acceptanceCriteria: cluster.acceptance_criteria || [],
            posts: group.items.filter(i => i.type === 'post').length,
            comments: totalComments,
            engagement: totalEngagement,
            time: getRelativeTime(cluster.created_at),
            subreddit: `r/${group.items[0]?.subreddit || 'unknown'}`,
            createdAt: cluster.created_at,
            updatedAt: cluster.updated_at,
        });
    }

    console.log(`[CLUSTER] Saved ${savedClusters.length} clusters`);

    return savedClusters.sort((a, b) => b.severity - a.severity);
}

/**
 * Get clusters for a project with filters
 */
export async function getClusters(
    projectId: string,
    filters: ClusterFilters = {}
): Promise<Cluster[]> {
    const supabase = createAdminClient();

    const {
        type,
        status,
        minSeverity,
        maxSeverity,
        sortBy = 'severity',
        order = 'desc',
        limit = 50,
        offset = 0,
    } = filters;

    let query = supabase
        .from('clusters')
        .select(`
            *,
            cluster_members (
                feedback_item_id
            )
        `)
        .eq('project_id', projectId);

    if (type) query = query.eq('type', type);
    if (status) query = query.eq('status', status);
    if (minSeverity) query = query.gte('severity', minSeverity);
    if (maxSeverity) query = query.lte('severity', maxSeverity);

    query = query
        .order(sortBy, { ascending: order === 'asc' })
        .range(offset, offset + limit - 1);

    const { data, error } = await query;

    if (error) {
        console.error('[CLUSTER] Query error:', error);
        throw new Error(`Failed to fetch clusters: ${error.message}`);
    }

    // Transform to Cluster type
    return (data || []).map(c => ({
        id: c.id,
        projectId: c.project_id,
        title: c.title,
        summary: c.summary || '',
        type: c.type as ClusterType,
        severity: c.severity,
        status: c.status as ClusterStatus,
        reproSteps: c.repro_steps || [],
        acceptanceCriteria: c.acceptance_criteria || [],
        githubIssueUrl: c.github_issue_url,
        posts: c.cluster_members?.length || 0,
        comments: 0, // Would need join to calculate
        engagement: 0, // Would need join to calculate
        time: getRelativeTime(c.created_at),
        subreddit: 'r/unknown', // Would need join to get
        createdAt: c.created_at,
        updatedAt: c.updated_at,
    }));
}

/**
 * Get cluster detail with members
 */
export async function getClusterDetail(clusterId: string): Promise<ClusterDetail | null> {
    const supabase = createAdminClient();

    // Get cluster with members
    const { data: cluster, error } = await supabase
        .from('clusters')
        .select(`
            *,
            cluster_members (
                feedback_item_id
            )
        `)
        .eq('id', clusterId)
        .single();

    if (error || !cluster) {
        console.error('[CLUSTER] Detail query error:', error);
        return null;
    }

    // Get feedback items
    const memberIds = cluster.cluster_members?.map((m: { feedback_item_id: string }) => m.feedback_item_id) || [];
    const feedbackItems = await getFeedbackItemsByIds(memberIds);

    // Calculate stats
    const posts = feedbackItems.filter(i => i.type === 'post');
    const comments = feedbackItems.filter(i => i.type === 'comment');
    const totalScore = feedbackItems.reduce((sum, i) => sum + (i.score || 0), 0);
    const uniqueAuthors = new Set(feedbackItems.map(i => i.author)).size;

    // Get top comments
    const topComments = comments
        .sort((a, b) => (b.score || 0) - (a.score || 0))
        .slice(0, 5)
        .map(c => ({
            id: c.id,
            author: c.author || '[deleted]',
            content: c.body || '',
            upvotes: c.score || 0,
        }));

    return {
        id: cluster.id,
        projectId: cluster.project_id,
        title: cluster.title,
        summary: cluster.summary || '',
        type: cluster.type as ClusterType,
        severity: cluster.severity,
        status: cluster.status as ClusterStatus,
        reproSteps: cluster.repro_steps || [],
        acceptanceCriteria: cluster.acceptance_criteria || [],
        githubIssueUrl: cluster.github_issue_url,
        posts: posts.length,
        comments: comments.length,
        engagement: totalScore,
        time: getRelativeTime(cluster.created_at),
        subreddit: `r/${feedbackItems[0]?.subreddit || 'unknown'}`,
        createdAt: cluster.created_at,
        updatedAt: cluster.updated_at,
        feedbackItems: feedbackItems.map(f => ({
            id: f.id,
            projectId: f.project_id,
            redditId: f.external_id,
            type: f.type as 'post' | 'comment',
            subreddit: f.subreddit || '',
            title: f.title || undefined,
            body: f.body || '',
            author: f.author || '[deleted]',
            url: f.url || '',
            upvotes: f.score || 0,
            commentsCount: f.num_comments || 0,
            fetchedAt: f.fetched_at,
        })),
        topComments,
        severityBreakdown: {
            impact: Math.min(10, totalScore / 10),
            frequency: Math.min(10, feedbackItems.length),
            workaround: 5, // Placeholder
            userSentiment: Math.min(10, uniqueAuthors * 2),
        },
    };
}

/**
 * Update cluster status
 */
export async function updateClusterStatus(
    clusterId: string,
    status: ClusterStatus,
    githubIssueUrl?: string
): Promise<void> {
    const supabase = createAdminClient();

    const update: Record<string, unknown> = { status };
    if (githubIssueUrl) update.github_issue_url = githubIssueUrl;

    const { error } = await supabase
        .from('clusters')
        .update(update)
        .eq('id', clusterId);

    if (error) {
        console.error('[CLUSTER] Update error:', error);
        throw new Error(`Failed to update cluster: ${error.message}`);
    }
}

/**
 * Count clusters by status for a project
 */
export async function getClusterStats(projectId: string): Promise<{
    total: number;
    open: number;
    inProgress: number;
    resolved: number;
    byType: { bug: number; feature: number; ux: number };
}> {
    const supabase = createAdminClient();

    const { data, error } = await supabase
        .from('clusters')
        .select('status, type')
        .eq('project_id', projectId);

    if (error) {
        console.error('[CLUSTER] Stats error:', error);
        return { total: 0, open: 0, inProgress: 0, resolved: 0, byType: { bug: 0, feature: 0, ux: 0 } };
    }

    const clusters = data || [];

    return {
        total: clusters.length,
        open: clusters.filter(c => c.status === 'open').length,
        inProgress: clusters.filter(c => c.status === 'in-progress').length,
        resolved: clusters.filter(c => c.status === 'resolved').length,
        byType: {
            bug: clusters.filter(c => c.type === 'bug').length,
            feature: clusters.filter(c => c.type === 'feature').length,
            ux: clusters.filter(c => c.type === 'ux').length,
        },
    };
}
