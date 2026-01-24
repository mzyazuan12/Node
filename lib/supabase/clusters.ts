// ============================================
// Clusters Database Service
// CRUD operations for clusters and members
// ============================================

import { createAdminClient } from './server';
import { FeedbackItem, getFeedbackItems, getFeedbackItemsByIds } from './feedback';
import { Cluster, ClusterDetail, ClusterType, ClusterStatus } from '../types';
import { getOpenRouterClient } from '../openrouter/client';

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
    const words1Array = text1.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    const words2Array = text2.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    const words1 = new Set(words1Array);
    const words2 = new Set(words2Array);

    const intersection = words1Array.filter(w => words2.has(w)).length;
    const unionArray = Array.from(new Set([...words1Array, ...words2Array]));

    return unionArray.length > 0 ? intersection / unionArray.length : 0;
}

interface ClusterGroup {
    items: FeedbackItem[];
    type: ClusterType;
    title: string;
    summary: string;
}

/**
 * Group feedback items into clusters
 * Only creates clusters based on POSTS - comments are associated with their parent posts
 */
function groupIntoClusters(items: FeedbackItem[], similarityThreshold = 0.3): ClusterGroup[] {
    const clusters: ClusterGroup[] = [];
    const assigned = new Set<string>();

    // Separate posts and comments
    const posts = items.filter(i => i.type === 'post');
    const comments = items.filter(i => i.type === 'comment');

    // Create a map of parent_external_id -> comments
    const commentsByParent = new Map<string, FeedbackItem[]>();
    for (const comment of comments) {
        const parentId = comment.parent_external_id || comment.external_id.replace('t1_', 't3_');
        const existing = commentsByParent.get(parentId) || [];
        existing.push(comment);
        commentsByParent.set(parentId, existing);
    }

    // Sort posts by score to prioritize popular items as cluster seeds
    const sortedPosts = [...posts].sort((a, b) => (b.score || 0) - (a.score || 0));

    for (const post of sortedPosts) {
        if (assigned.has(post.id)) continue;

        // Start cluster with this post
        const clusterItems: FeedbackItem[] = [post];
        assigned.add(post.id);

        // Add associated comments to this cluster
        const postComments = commentsByParent.get(post.external_id) || [];
        for (const comment of postComments) {
            if (!assigned.has(comment.id)) {
                clusterItems.push(comment);
                assigned.add(comment.id);
            }
        }

        const seedText = `${post.title || ''} ${post.body || ''}`;

        // Find similar posts
        for (const candidate of sortedPosts) {
            if (assigned.has(candidate.id)) continue;

            const candidateText = `${candidate.title || ''} ${candidate.body || ''}`;
            const similarity = textSimilarity(seedText, candidateText);

            if (similarity >= similarityThreshold) {
                clusterItems.push(candidate);
                assigned.add(candidate.id);
                
                // Also add comments from similar posts
                const candidateComments = commentsByParent.get(candidate.external_id) || [];
                for (const comment of candidateComments) {
                    if (!assigned.has(comment.id)) {
                        clusterItems.push(comment);
                        assigned.add(comment.id);
                    }
                }
            }
        }

        // Always create a cluster for a post (even single posts with low score)
        const allText = clusterItems.map(i => `${i.title || ''} ${i.body || ''}`).join(' ');
        const type = detectType(allText);

        const title = post.title || allText.substring(0, 80) || 'Untitled cluster';
        const postCount = clusterItems.filter(i => i.type === 'post').length;
        const commentCount = clusterItems.filter(i => i.type === 'comment').length;
        const summary = `${postCount} post(s) and ${commentCount} comment(s) about ${type === 'bug' ? 'a bug' : type === 'feature' ? 'a feature request' : 'a UX issue'}.`;

        clusters.push({
            items: clusterItems,
            type,
            title,
            summary,
        });
    }

    // Handle orphan comments (comments without a parent post in our dataset)
    // Group them together if they have meaningful content
    const orphanComments = comments.filter(c => !assigned.has(c.id));
    if (orphanComments.length > 0) {
        // Only create cluster for orphan comments if they have actionable feedback
        const actionableOrphans = orphanComments.filter(c => 
            c.body && c.body.length > 20 && (c.score || 0) >= 1
        );
        
        if (actionableOrphans.length > 0) {
            const allText = actionableOrphans.map(c => c.body || '').join(' ');
            const type = detectType(allText);
            
            clusters.push({
                items: actionableOrphans,
                type,
                title: actionableOrphans[0]?.body?.substring(0, 80) || 'User feedback',
                summary: `${actionableOrphans.length} comment(s) with user feedback.`,
            });
        }
    }

    return clusters;
}

// ---------- AI Summary Generation ----------

/**
 * Generate AI-powered summary, repro steps, and acceptance criteria for a cluster
 */
async function generateAISummary(
    title: string,
    type: ClusterType,
    items: FeedbackItem[]
): Promise<{ summary: string; reproSteps: string[]; acceptanceCriteria: string[] }> {
    try {
        const client = getOpenRouterClient();
        
        // Build context from feedback items
        const feedbackContext = items.map(item => {
            if (item.type === 'post') {
                return `[POST] "${item.title || 'Untitled'}": ${item.body?.substring(0, 500) || 'No content'} (${item.score} upvotes)`;
            } else {
                return `[COMMENT] by ${item.author}: ${item.body?.substring(0, 300) || 'No content'} (${item.score} upvotes)`;
            }
        }).join('\n\n');

        const prompt = `You are analyzing user feedback from Reddit about a software product.

## Feedback Type: ${type.toUpperCase()}
## Title: ${title}

## User Feedback:
${feedbackContext}

## Task:
Analyze this feedback and provide:
1. A concise summary (2-3 sentences) of what users are experiencing or requesting
2. If this is a bug, provide reproduction steps. If it's a feature/UX request, provide implementation steps.
3. Acceptance criteria for resolving this feedback

Respond with JSON in this exact format:
{
  "summary": "Clear, actionable summary of the feedback",
  "reproSteps": ["Step 1", "Step 2", "Step 3"],
  "acceptanceCriteria": ["Criteria 1", "Criteria 2", "Criteria 3"]
}`;

        const { data } = await client.chatJSON<{
            summary: string;
            reproSteps: string[];
            acceptanceCriteria: string[];
        }>([
            { role: 'system', content: 'You are a product analyst that summarizes user feedback into actionable insights. Always respond with valid JSON.' },
            { role: 'user', content: prompt },
        ], {
            temperature: 0.3,
            maxTokens: 1024,
        });

        console.log('[CLUSTER] AI summary generated successfully');
        
        return {
            summary: data.summary || `User feedback about ${type}.`,
            reproSteps: data.reproSteps || [],
            acceptanceCriteria: data.acceptanceCriteria || [],
        };
    } catch (error) {
        console.error('[CLUSTER] AI summary generation failed:', error);
        // Fallback to basic summary
        const postCount = items.filter(i => i.type === 'post').length;
        const commentCount = items.filter(i => i.type === 'comment').length;
        return {
            summary: `${postCount} post(s) and ${commentCount} comment(s) about ${type === 'bug' ? 'a bug' : type === 'feature' ? 'a feature request' : 'a UX issue'}.`,
            reproSteps: [],
            acceptanceCriteria: [],
        };
    }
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

        // Generate AI summary, repro steps, and acceptance criteria
        console.log(`[CLUSTER] Generating AI summary for: ${group.title.substring(0, 50)}...`);
        const aiResult = await generateAISummary(group.title, group.type, group.items);

        // Insert cluster
        const { data: cluster, error: clusterError } = await supabase
            .from('clusters')
            .insert({
                project_id: projectId,
                title: group.title,
                summary: aiResult.summary,
                type: group.type,
                severity,
                status: 'open',
                repro_steps: aiResult.reproSteps,
                acceptance_criteria: aiResult.acceptanceCriteria,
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
