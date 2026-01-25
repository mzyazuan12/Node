// ============================================
// Sync Service - Main orchestrator for Reddit data sync
// ============================================

import { parseRedditThread } from '../reddit/thread-parser';
import { threadToFeedbackItems, apiPostToFeedbackItem, apiCommentToFeedbackItem } from '../reddit/ingestion';
import { upsertFeedbackItems } from '../supabase/feedback';
import { getRedditClient } from '../reddit/client';
import { createAdminClient } from '../supabase/server';

export interface SyncResult {
    syncId: string;
    postsIngested: number;
    commentsIngested: number;
    duplicatesSkipped: number;
    errors: string[];
    duration: number;
}

export interface IngestResult {
    success: boolean;
    postsIngested: number;
    commentsIngested: number;
    postTitle?: string;
    postAuthor?: string;
    error?: string;
}

/**
 * Delay helper for rate limiting
 */
function delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Ingest a single Reddit thread URL
 * When resync is true, removes feedback items that no longer exist on Reddit
 */
export async function ingestThreadUrl(
    projectId: string,
    url: string,
    options: { maxComments?: number; resync?: boolean } = {}
): Promise<IngestResult> {
    const { maxComments = 500, resync = false } = options;
    const supabase = createAdminClient();

    try {
        console.log(`[SYNC] Ingesting thread: ${url}${resync ? ' (resync mode)' : ''}`);
        console.log(`[SYNC] Max comments: ${maxComments}`);

        // Parse the thread
        const thread = await parseRedditThread(url, { maxComments });

        console.log(`[SYNC] Thread parsed:`);
        console.log(`[SYNC]   - Post: "${thread.post.title}" by u/${thread.post.author}`);
        console.log(`[SYNC]   - Post reports ${thread.post.num_comments} comments`);
        console.log(`[SYNC]   - Actually fetched ${thread.comments.length} comments`);

        // Convert to feedback items
        const items = threadToFeedbackItems(thread, projectId);
        const newExternalIds = items.map(i => i.external_id);
        console.log(`[SYNC] Created ${items.length} feedback items (1 post + ${items.length - 1} comments)`);

        // If resync mode, delete feedback items that no longer exist in the thread
        if (resync) {
            // Get existing feedback items for this thread URL
            const { data: existingItems } = await supabase
                .from('feedback_items')
                .select('id, external_id')
                .eq('project_id', projectId)
                .eq('source_id', thread.sourceUrl);

            if (existingItems && existingItems.length > 0) {
                // Find items to delete (exist in DB but not in new fetch)
                const itemsToDelete = existingItems.filter(
                    existing => !newExternalIds.includes(existing.external_id)
                );

                if (itemsToDelete.length > 0) {
                    const deleteIds = itemsToDelete.map(i => i.id);
                    console.log(`[SYNC] Deleting ${itemsToDelete.length} items no longer in thread`);

                    // First delete from cluster_members
                    await supabase
                        .from('cluster_members')
                        .delete()
                        .in('feedback_item_id', deleteIds);

                    // Then delete the feedback items
                    await supabase
                        .from('feedback_items')
                        .delete()
                        .in('id', deleteIds);

                    console.log(`[SYNC] Deleted ${itemsToDelete.length} removed items`);
                }
            }
        }

        // Upsert to database
        const result = await upsertFeedbackItems(items);

        if (result.errors.length > 0) {
            console.error(`[SYNC] Upsert errors:`, result.errors);
            return {
                success: false,
                postsIngested: 0,
                commentsIngested: 0,
                error: result.errors.join(', '),
            };
        }

        console.log(`[SYNC] ✓ Successfully ingested: ${result.inserted} new, ${result.updated} updated`);

        return {
            success: true,
            postsIngested: 1,
            commentsIngested: thread.comments.length,
            postTitle: thread.post.title,
            postAuthor: thread.post.author,
        };
    } catch (error) {
        console.error(`[SYNC] Error ingesting thread:`, error);
        return {
            success: false,
            postsIngested: 0,
            commentsIngested: 0,
            error: error instanceof Error ? error.message : 'Unknown error',
        };
    }
}

/**
 * Ingest posts from a subreddit (API mode)
 */
export async function ingestSubreddit(
    projectId: string,
    subreddit: string,
    options: {
        limit?: number;
        fetchComments?: boolean;
        maxCommentsPerPost?: number;
        delayMs?: number;
    } = {}
): Promise<IngestResult> {
    const {
        limit = 25,
        fetchComments = true,
        maxCommentsPerPost = 100,
        delayMs = 500,
    } = options;

    const client = getRedditClient();

    if (!client.isConfigured()) {
        return {
            success: false,
            postsIngested: 0,
            commentsIngested: 0,
            error: 'Reddit API credentials not configured',
        };
    }

    try {
        console.log(`[SYNC] Ingesting subreddit: r/${subreddit}`);

        // Fetch posts
        const posts = await client.getSubredditPosts(subreddit, { limit });

        let totalPosts = 0;
        let totalComments = 0;

        for (const post of posts) {
            // Add post
            const postItem = apiPostToFeedbackItem(post, projectId, subreddit);
            await upsertFeedbackItems([postItem]);
            totalPosts++;

            // Fetch and add comments if enabled
            if (fetchComments && post.num_comments > 0) {
                await delay(delayMs); // Rate limiting

                try {
                    const comments = await client.getPostComments(subreddit, post.id, {
                        limit: maxCommentsPerPost,
                    });

                    const commentItems = comments.map(c =>
                        apiCommentToFeedbackItem(c, projectId, subreddit)
                    );

                    if (commentItems.length > 0) {
                        await upsertFeedbackItems(commentItems);
                        totalComments += commentItems.length;
                    }
                } catch (commentError) {
                    console.warn(`[SYNC] Error fetching comments for post ${post.id}:`, commentError);
                }
            }

            await delay(delayMs); // Rate limiting between posts
        }

        return {
            success: true,
            postsIngested: totalPosts,
            commentsIngested: totalComments,
        };
    } catch (error) {
        console.error(`[SYNC] Error ingesting subreddit:`, error);
        return {
            success: false,
            postsIngested: 0,
            commentsIngested: 0,
            error: error instanceof Error ? error.message : 'Unknown error',
        };
    }
}

/**
 * Sync all sources for a project
 */
export async function syncProject(
    projectId: string,
    options: {
        maxPostsPerSubreddit?: number;
        maxCommentsPerPost?: number;
        delayMs?: number;
    } = {}
): Promise<SyncResult> {
    const startTime = Date.now();
    const syncId = `sync-${Date.now()}`;

    const {
        maxPostsPerSubreddit = 25,
        maxCommentsPerPost = 100,
        delayMs = 500,
    } = options;

    const supabase = createAdminClient();

    console.log(`[SYNC] Starting sync for project: ${projectId}`);

    // Get reddit sources for the project
    const { data: sources, error: sourcesError } = await supabase
        .from('reddit_sources')
        .select('*')
        .eq('project_id', projectId);

    if (sourcesError || !sources || sources.length === 0) {
        console.log('[SYNC] No Reddit sources configured for project');
        return {
            syncId,
            postsIngested: 0,
            commentsIngested: 0,
            duplicatesSkipped: 0,
            errors: sourcesError ? [sourcesError.message] : ['No sources configured'],
            duration: Date.now() - startTime,
        };
    }

    let totalPosts = 0;
    let totalComments = 0;
    const errors: string[] = [];

    for (const source of sources) {
        // Ingest thread URLs first (no API needed)
        const threadUrls = source.thread_urls || [];
        for (const url of threadUrls) {
            const result = await ingestThreadUrl(projectId, url, { maxComments: maxCommentsPerPost });
            if (result.success) {
                totalPosts += result.postsIngested;
                totalComments += result.commentsIngested;
            } else if (result.error) {
                errors.push(`Thread ${url}: ${result.error}`);
            }
            await delay(delayMs);
        }

        // Ingest subreddits (requires API)
        const subreddits = source.subreddits || [];
        for (const subreddit of subreddits) {
            const result = await ingestSubreddit(projectId, subreddit, {
                limit: maxPostsPerSubreddit,
                maxCommentsPerPost,
                delayMs,
            });
            if (result.success) {
                totalPosts += result.postsIngested;
                totalComments += result.commentsIngested;
            } else if (result.error) {
                errors.push(`Subreddit r/${subreddit}: ${result.error}`);
            }
        }

        // Update last synced timestamp
        await supabase
            .from('reddit_sources')
            .update({ last_synced_at: new Date().toISOString() })
            .eq('id', source.id);
    }

    const duration = Date.now() - startTime;
    console.log(`[SYNC] Complete. Posts: ${totalPosts}, Comments: ${totalComments}, Duration: ${duration}ms`);

    return {
        syncId,
        postsIngested: totalPosts,
        commentsIngested: totalComments,
        duplicatesSkipped: 0, // Would need more tracking to calculate
        errors,
        duration,
    };
}
