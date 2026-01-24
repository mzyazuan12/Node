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
 * Handles:
 * - https://reddit.com/r/subreddit/comments/abc123/title
 * - https://www.reddit.com/r/subreddit/abc123  (without /comments/)
 * - https://old.reddit.com/r/subreddit/comments/abc123
 * - https://reddit.com/abc123 (short post ID format)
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

    // If URL already has /comments/, it's already in the correct format
    if (normalized.includes('/comments/')) {
        return normalized;
    }

    // Try to extract post ID from various URL formats and convert to comments URL
    // Format: /r/subreddit/s/postId (share links)
    const shareMatch = normalized.match(/\/r\/([^/]+)\/s\/([a-zA-Z0-9]+)/);
    if (shareMatch) {
        const [, subreddit, postId] = shareMatch;
        return `https://reddit.com/r/${subreddit}/comments/${postId}`;
    }

    // Format: /r/subreddit/postId (some URLs without /comments/)
    const directMatch = normalized.match(/\/r\/([^/]+)\/([a-zA-Z0-9]{5,10})$/);
    if (directMatch) {
        const [, subreddit, postId] = directMatch;
        return `https://reddit.com/r/${subreddit}/comments/${postId}`;
    }

    // Format: just a post ID at the end like /abc123
    const postIdMatch = normalized.match(/\/([a-zA-Z0-9]{5,10})$/);
    if (postIdMatch) {
        // Can't determine subreddit from just ID, return as-is and let fetch fail with helpful error
        console.warn('[THREAD_PARSER] URL format may not include full post path:', normalized);
    }

    return normalized;
}

/**
 * Validate if a URL is a valid Reddit post URL
 */
export function isValidRedditUrl(url: string): boolean {
    if (!url.includes('reddit.com')) {
        return false;
    }
    
    // Must have either /comments/ or look like a subreddit post URL
    const hasComments = url.includes('/comments/');
    const hasSubredditPost = /\/r\/[^/]+\/[a-zA-Z0-9]+/.test(url);
    const hasShareLink = /\/r\/[^/]+\/s\/[a-zA-Z0-9]+/.test(url);
    
    return hasComments || hasSubredditPost || hasShareLink;
}

/**
 * Fetch thread JSON from Reddit's public .json endpoint
 * Uses proper headers to avoid being blocked
 */
export async function fetchThreadJson(url: string): Promise<RedditListing[]> {
    const normalizedUrl = normalizeRedditUrl(url);
    // Add limit parameter to get more comments
    const jsonUrl = `${normalizedUrl}.json?limit=500&depth=10&showmore=true`;

    console.log(`[THREAD_PARSER] Fetching: ${jsonUrl}`);

    const response = await fetch(jsonUrl, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'application/json',
            'Accept-Language': 'en-US,en;q=0.9',
        },
    });

    if (!response.ok) {
        console.error(`[THREAD_PARSER] Fetch failed: ${response.status} ${response.statusText}`);
        if (response.status === 404) {
            throw new Error('Thread not found. Please check the URL.');
        }
        if (response.status === 429) {
            throw new Error('Rate limited by Reddit. Please try again in a few seconds.');
        }
        if (response.status === 403) {
            throw new Error('Access denied by Reddit. Please try again later.');
        }
        throw new Error(`Failed to fetch thread: ${response.status} ${response.statusText}`);
    }

    const text = await response.text();
    
    let data;
    try {
        data = JSON.parse(text);
    } catch (parseError) {
        console.error(`[THREAD_PARSER] Failed to parse JSON:`, text.substring(0, 500));
        throw new Error('Invalid JSON response from Reddit');
    }

    // Reddit returns an array of two listings: [post, comments]
    if (!Array.isArray(data) || data.length < 2) {
        console.error(`[THREAD_PARSER] Unexpected response format:`, JSON.stringify(data).substring(0, 500));
        throw new Error('Invalid thread response format');
    }

    console.log(`[THREAD_PARSER] Received ${data.length} listings from Reddit`);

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
    maxComments = 500,
    depth = 0
): ParsedComment[] {
    if (!children || !Array.isArray(children)) {
        console.log(`[THREAD_PARSER] No children at depth ${depth}`);
        return comments;
    }

    console.log(`[THREAD_PARSER] Processing ${children.length} children at depth ${depth}`);

    for (const child of children) {
        // Stop if we've reached the max
        if (comments.length >= maxComments) {
            console.log(`[THREAD_PARSER] Reached max comments limit: ${maxComments}`);
            break;
        }

        // Log what kind of item we're seeing
        if (child.kind === 'more') {
            // "more" placeholder - these contain IDs of additional comments
            const moreData = child.data as { count?: number; children?: string[] };
            console.log(`[THREAD_PARSER] Found "more" placeholder with ${moreData.count || 0} additional comments`);
            continue;
        }

        // Skip non-comment types
        if (child.kind !== 't1') {
            console.log(`[THREAD_PARSER] Skipping non-comment type: ${child.kind}`);
            continue;
        }

        const data = child.data;

        // Skip deleted/removed comments with no useful content
        const body = String(data.body || '');
        if (body === '[deleted]' || body === '[removed]' || !body.trim()) {
            continue;
        }

        const comment: ParsedComment = {
            external_id: `t1_${data.id}`,
            parent_external_id: String(data.parent_id || ''),
            body,
            author: String(data.author || '[deleted]'),
            subreddit,
            permalink: data.permalink ? `https://reddit.com${data.permalink}` : '',
            score: Number(data.score) || 0,
            created_utc: new Date((Number(data.created_utc) || 0) * 1000),
            raw_json: data as Record<string, unknown>,
        };

        comments.push(comment);

        // Recursively process nested replies
        const replies = data.replies;
        if (replies && typeof replies === 'object') {
            // Reddit can return replies as empty string or as an object
            if ('data' in (replies as object)) {
                const repliesListing = replies as RedditListing;
                if (repliesListing.data?.children && Array.isArray(repliesListing.data.children)) {
                    flattenComments(repliesListing.data.children, subreddit, comments, maxComments, depth + 1);
                }
            }
        }
    }

    return comments;
}

/**
 * Parse comments from the second listing
 */
function parseComments(listing: RedditListing, subreddit: string, maxComments = 500): ParsedComment[] {
    if (!listing || !listing.data) {
        console.log('[THREAD_PARSER] No listing data for comments');
        return [];
    }

    const children = listing.data.children || [];
    console.log(`[THREAD_PARSER] Starting to parse ${children.length} top-level comment threads`);
    
    const comments = flattenComments(children, subreddit, [], maxComments, 0);
    console.log(`[THREAD_PARSER] Parsed ${comments.length} total comments`);
    
    return comments;
}

/**
 * Main function: Fetch and parse a Reddit thread from URL
 */
export async function parseRedditThread(
    url: string,
    options: { maxComments?: number } = {}
): Promise<ParsedThread> {
    const { maxComments = 500 } = options;

    console.log(`[THREAD_PARSER] Starting to parse thread: ${url}`);
    console.log(`[THREAD_PARSER] Max comments: ${maxComments}`);

    const normalizedUrl = normalizeRedditUrl(url);
    console.log(`[THREAD_PARSER] Normalized URL: ${normalizedUrl}`);

    const listings = await fetchThreadJson(normalizedUrl);

    const [postListing, commentsListing] = listings;

    // Debug: Log the structure of what we received
    console.log(`[THREAD_PARSER] Post listing children: ${postListing?.data?.children?.length || 0}`);
    console.log(`[THREAD_PARSER] Comments listing children: ${commentsListing?.data?.children?.length || 0}`);

    const post = parsePost(postListing, normalizedUrl);
    console.log(`[THREAD_PARSER] Post: "${post.title}" by u/${post.author} (${post.num_comments} comments reported)`);

    const comments = parseComments(commentsListing, post.subreddit, maxComments);

    console.log(`[THREAD_PARSER] ✓ Parsed: 1 post, ${comments.length} comments from r/${post.subreddit}`);

    // Log sample comments for debugging
    if (comments.length > 0) {
        console.log(`[THREAD_PARSER] First comment by u/${comments[0].author}: "${comments[0].body.substring(0, 100)}..."`);
    }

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
