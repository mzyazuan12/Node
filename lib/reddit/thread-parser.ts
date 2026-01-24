// ============================================
// Reddit Thread Parser - Link Ingestion Mode
// Fetches and parses Reddit thread JSON from public URLs
// ============================================

export interface ParsedPost {
    external_id: string;
    title: string;
    body: string;
    author: string;
    subreddit: string;
    url: string;
    permalink: string;
    score: number;
    num_comments: number;
    created_utc: Date;
    raw_json: Record<string, unknown>;
}

export interface ParsedComment {
    external_id: string;
    parent_external_id: string;
    body: string;
    author: string;
    subreddit: string;
    permalink: string;
    score: number;
    created_utc: Date;
    raw_json: Record<string, unknown>;
}

export interface ParsedThread {
    post: ParsedPost;
    comments: ParsedComment[];
    sourceUrl: string;
}

interface RedditListingChild {
    kind: string;
    data: Record<string, unknown>;
}

interface RedditListing {
    kind: string;
    data: {
        children: RedditListingChild[];
        after?: string;
        before?: string;
    };
}

/**
 * Extract the canonical Reddit thread URL from various formats
 */
export function normalizeRedditUrl(url: string): string {
    // Remove query params and trailing slashes
    let normalized = url.split('?')[0].replace(/\/+$/, '');

    // Convert old.reddit.com, www.reddit.com, etc. to reddit.com
    normalized = normalized.replace(/^https?:\/\/(old\.|www\.|new\.)?reddit\.com/, 'https://reddit.com');

    // Handle redd.it short links (these would need an API call to resolve, skip for now)
    if (normalized.includes('redd.it')) {
        throw new Error('Short redd.it links are not supported. Please use the full Reddit URL.');
    }

    return normalized;
}

/**
 * Fetch thread JSON from Reddit's public .json endpoint
 */
export async function fetchThreadJson(url: string): Promise<RedditListing[]> {
    const normalizedUrl = normalizeRedditUrl(url);
    const jsonUrl = `${normalizedUrl}.json`;

    console.log(`[THREAD_PARSER] Fetching: ${jsonUrl}`);

    const response = await fetch(jsonUrl, {
        headers: {
            'User-Agent': 'Node/1.0.0 (Reddit Thread Parser)',
        },
    });

    if (!response.ok) {
        if (response.status === 404) {
            throw new Error('Thread not found. Please check the URL.');
        }
        if (response.status === 429) {
            throw new Error('Rate limited by Reddit. Please try again in a few seconds.');
        }
        throw new Error(`Failed to fetch thread: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();

    // Reddit returns an array of two listings: [post, comments]
    if (!Array.isArray(data) || data.length < 2) {
        throw new Error('Invalid thread response format');
    }

    return data as RedditListing[];
}

/**
 * Parse the post from the first listing
 */
function parsePost(listing: RedditListing, sourceUrl: string): ParsedPost {
    const children = listing.data?.children || [];

    if (children.length === 0 || children[0].kind !== 't3') {
        throw new Error('No post found in listing');
    }

    const postData = children[0].data;

    return {
        external_id: `t3_${postData.id}`,
        title: String(postData.title || ''),
        body: String(postData.selftext || ''),
        author: String(postData.author || '[deleted]'),
        subreddit: String(postData.subreddit || ''),
        url: sourceUrl,
        permalink: `https://reddit.com${postData.permalink}`,
        score: Number(postData.score) || 0,
        num_comments: Number(postData.num_comments) || 0,
        created_utc: new Date((Number(postData.created_utc) || 0) * 1000),
        raw_json: postData as Record<string, unknown>,
    };
}

/**
 * Recursively flatten the comment tree into a list
 */
function flattenComments(
    children: RedditListingChild[],
    subreddit: string,
    comments: ParsedComment[] = [],
    maxComments = 100
): ParsedComment[] {
    for (const child of children) {
        // Stop if we've reached the max
        if (comments.length >= maxComments) {
            break;
        }

        // Skip "more" placeholders and non-comment types
        if (child.kind !== 't1') {
            continue;
        }

        const data = child.data;

        // Skip deleted/removed comments with no useful content
        const body = String(data.body || '');
        if (body === '[deleted]' || body === '[removed]') {
            continue;
        }

        const comment: ParsedComment = {
            external_id: `t1_${data.id}`,
            parent_external_id: String(data.parent_id || ''),
            body,
            author: String(data.author || '[deleted]'),
            subreddit,
            permalink: `https://reddit.com${data.permalink}`,
            score: Number(data.score) || 0,
            created_utc: new Date((Number(data.created_utc) || 0) * 1000),
            raw_json: data as Record<string, unknown>,
        };

        comments.push(comment);

        // Recursively process nested replies
        const replies = data.replies;
        if (replies && typeof replies === 'object' && 'data' in (replies as object)) {
            const repliesListing = replies as RedditListing;
            if (repliesListing.data?.children) {
                flattenComments(repliesListing.data.children, subreddit, comments, maxComments);
            }
        }
    }

    return comments;
}

/**
 * Parse comments from the second listing
 */
function parseComments(listing: RedditListing, subreddit: string, maxComments = 100): ParsedComment[] {
    const children = listing.data?.children || [];
    return flattenComments(children, subreddit, [], maxComments);
}

/**
 * Main function: Fetch and parse a Reddit thread from URL
 */
export async function parseRedditThread(
    url: string,
    options: { maxComments?: number } = {}
): Promise<ParsedThread> {
    const { maxComments = 100 } = options;

    const normalizedUrl = normalizeRedditUrl(url);
    const listings = await fetchThreadJson(normalizedUrl);

    const [postListing, commentsListing] = listings;

    const post = parsePost(postListing, normalizedUrl);
    const comments = parseComments(commentsListing, post.subreddit, maxComments);

    console.log(`[THREAD_PARSER] Parsed: 1 post, ${comments.length} comments from r/${post.subreddit}`);

    return {
        post,
        comments,
        sourceUrl: normalizedUrl,
    };
}

/**
 * Extract thread ID from Reddit URL
 */
export function extractThreadId(url: string): string | null {
    const match = url.match(/\/comments\/([a-z0-9]+)/i);
    return match ? match[1] : null;
}
