// ============================================
// Reddit Ingestion Service
// Normalizes Reddit data into database format
// ============================================

import { ParsedThread, ParsedPost, ParsedComment } from './thread-parser';

export interface FeedbackItemInsert {
    project_id: string;
    external_id: string;
    source_type: 'subreddit' | 'thread_url';
    source_id: string;
    type: 'post' | 'comment';
    parent_external_id: string | null;
    subreddit: string;
    title: string | null;
    body: string;
    author: string;
    url: string;
    score: number;
    num_comments: number;
    created_utc: string;
    raw_json: Record<string, unknown>;
}

/**
 * Convert a parsed post to feedback item insert format
 */
function postToFeedbackItem(
    post: ParsedPost,
    projectId: string,
    sourceId: string
): FeedbackItemInsert {
    return {
        project_id: projectId,
        external_id: post.external_id,
        source_type: 'thread_url',
        source_id: sourceId,
        type: 'post',
        parent_external_id: null,
        subreddit: post.subreddit,
        title: post.title,
        body: post.body,
        author: post.author,
        url: post.permalink,
        score: post.score,
        num_comments: post.num_comments,
        created_utc: post.created_utc.toISOString(),
        raw_json: post.raw_json,
    };
}

/**
 * Convert a parsed comment to feedback item insert format
 */
function commentToFeedbackItem(
    comment: ParsedComment,
    projectId: string,
    sourceId: string
): FeedbackItemInsert {
    return {
        project_id: projectId,
        external_id: comment.external_id,
        source_type: 'thread_url',
        source_id: sourceId,
        type: 'comment',
        parent_external_id: comment.parent_external_id,
        subreddit: comment.subreddit,
        title: null,
        body: comment.body,
        author: comment.author,
        url: comment.permalink,
        score: comment.score,
        num_comments: 0,
        created_utc: comment.created_utc.toISOString(),
        raw_json: comment.raw_json,
    };
}

/**
 * Convert a parsed thread to an array of feedback items
 */
export function threadToFeedbackItems(
    thread: ParsedThread,
    projectId: string
): FeedbackItemInsert[] {
    const items: FeedbackItemInsert[] = [];
    const sourceId = thread.sourceUrl;

    // Add the post
    items.push(postToFeedbackItem(thread.post, projectId, sourceId));

    // Add all comments
    for (const comment of thread.comments) {
        items.push(commentToFeedbackItem(comment, projectId, sourceId));
    }

    return items;
}

/**
 * Convert Reddit API posts to feedback items (for API mode)
 */
export interface RedditApiPost {
    id: string;
    name: string;
    title: string;
    selftext: string;
    author: string;
    subreddit: string;
    permalink: string;
    score: number;
    num_comments: number;
    created_utc: number;
}

export interface RedditApiComment {
    id: string;
    name: string;
    body: string;
    author: string;
    subreddit: string;
    permalink: string;
    score: number;
    created_utc: number;
    parent_id: string;
}

export function apiPostToFeedbackItem(
    post: RedditApiPost,
    projectId: string,
    subreddit: string
): FeedbackItemInsert {
    return {
        project_id: projectId,
        external_id: post.name, // Already includes 't3_' prefix
        source_type: 'subreddit',
        source_id: `r/${subreddit}`,
        type: 'post',
        parent_external_id: null,
        subreddit: post.subreddit,
        title: post.title,
        body: post.selftext,
        author: post.author,
        url: `https://reddit.com${post.permalink}`,
        score: post.score,
        num_comments: post.num_comments,
        created_utc: new Date(post.created_utc * 1000).toISOString(),
        raw_json: post as unknown as Record<string, unknown>,
    };
}

export function apiCommentToFeedbackItem(
    comment: RedditApiComment,
    projectId: string,
    subreddit: string
): FeedbackItemInsert {
    return {
        project_id: projectId,
        external_id: comment.name, // Already includes 't1_' prefix
        source_type: 'subreddit',
        source_id: `r/${subreddit}`,
        type: 'comment',
        parent_external_id: comment.parent_id,
        subreddit: comment.subreddit,
        title: null,
        body: comment.body,
        author: comment.author,
        url: `https://reddit.com${comment.permalink}`,
        score: comment.score,
        num_comments: 0,
        created_utc: new Date(comment.created_utc * 1000).toISOString(),
        raw_json: comment as unknown as Record<string, unknown>,
    };
}
