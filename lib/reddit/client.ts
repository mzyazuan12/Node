// ============================================
// Reddit API Client
// Uses Reddit's OAuth API for fetching posts and comments
// ============================================

interface RedditPost {
    id: string;
    name: string; // fullname, e.g., "t3_abc123"
    title: string;
    selftext: string;
    author: string;
    subreddit: string;
    url: string;
    permalink: string;
    score: number;
    upvote_ratio: number;
    num_comments: number;
    created_utc: number;
    is_self: boolean;
}

interface RedditComment {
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

interface RedditListing<T> {
    kind: string;
    data: {
        after: string | null;
        before: string | null;
        children: Array<{
            kind: string;
            data: T;
        }>;
    };
}

export class RedditClient {
    private clientId: string;
    private clientSecret: string;
    private userAgent: string;
    private accessToken: string | null = null;
    private tokenExpiry: number = 0;

    constructor() {
        this.clientId = process.env.REDDIT_CLIENT_ID || '';
        this.clientSecret = process.env.REDDIT_CLIENT_SECRET || '';
        this.userAgent = process.env.REDDIT_USER_AGENT || 'Node/1.0.0';
    }

    private async getAccessToken(): Promise<string> {
        // Return cached token if still valid
        if (this.accessToken && Date.now() < this.tokenExpiry) {
            return this.accessToken;
        }

        const auth = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');

        const response = await fetch('https://www.reddit.com/api/v1/access_token', {
            method: 'POST',
            headers: {
                'Authorization': `Basic ${auth}`,
                'Content-Type': 'application/x-www-form-urlencoded',
                'User-Agent': this.userAgent,
            },
            body: 'grant_type=client_credentials',
        });

        if (!response.ok) {
            throw new Error(`Reddit auth failed: ${response.statusText}`);
        }

        const data = await response.json();
        this.accessToken = data.access_token;
        this.tokenExpiry = Date.now() + (data.expires_in * 1000) - 60000; // 1 min buffer

        if (!this.accessToken) {
            throw new Error('Failed to retrieve access token');
        }

        return this.accessToken;
    }

    private async fetch<T>(endpoint: string): Promise<T> {
        const token = await this.getAccessToken();

        const response = await fetch(`https://oauth.reddit.com${endpoint}`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'User-Agent': this.userAgent,
            },
        });

        if (!response.ok) {
            throw new Error(`Reddit API error: ${response.statusText}`);
        }

        return response.json();
    }

    /**
     * Fetch new posts from a subreddit
     */
    async getSubredditPosts(
        subreddit: string,
        options: {
            sort?: 'new' | 'hot' | 'top' | 'rising';
            limit?: number;
            after?: string;
        } = {}
    ): Promise<RedditPost[]> {
        const { sort = 'new', limit = 25, after } = options;

        let endpoint = `/r/${subreddit}/${sort}?limit=${limit}`;
        if (after) {
            endpoint += `&after=${after}`;
        }

        const listing = await this.fetch<RedditListing<RedditPost>>(endpoint);
        return listing.data.children.map(child => child.data);
    }

    /**
     * Search posts by keyword in a subreddit
     */
    async searchSubreddit(
        subreddit: string,
        query: string,
        options: {
            sort?: 'relevance' | 'new' | 'hot' | 'top' | 'comments';
            time?: 'hour' | 'day' | 'week' | 'month' | 'year' | 'all';
            limit?: number;
        } = {}
    ): Promise<RedditPost[]> {
        const { sort = 'new', time = 'week', limit = 25 } = options;

        const endpoint = `/r/${subreddit}/search?q=${encodeURIComponent(query)}&sort=${sort}&t=${time}&limit=${limit}&restrict_sr=1`;

        const listing = await this.fetch<RedditListing<RedditPost>>(endpoint);
        return listing.data.children.map(child => child.data);
    }

    /**
     * Get comments for a post
     */
    async getPostComments(
        subreddit: string,
        postId: string,
        options: {
            sort?: 'best' | 'top' | 'new' | 'controversial';
            limit?: number;
        } = {}
    ): Promise<RedditComment[]> {
        const { sort = 'top', limit = 25 } = options;

        const endpoint = `/r/${subreddit}/comments/${postId}?sort=${sort}&limit=${limit}`;

        // Reddit returns [post, comments] array
        const [, commentsListing] = await this.fetch<[unknown, RedditListing<RedditComment>]>(endpoint);

        // Flatten comments (Reddit nests them)
        const comments: RedditComment[] = [];
        const extractComments = (children: Array<{ kind: string; data: RedditComment }>) => {
            for (const child of children) {
                if (child.kind === 't1') {
                    comments.push(child.data);
                    // Handle nested replies if present
                    const replies = (child.data as unknown as { replies?: RedditListing<RedditComment> }).replies;
                    if (replies && typeof replies === 'object' && replies.data?.children) {
                        extractComments(replies.data.children);
                    }
                }
            }
        };

        if (commentsListing?.data?.children) {
            extractComments(commentsListing.data.children);
        }

        return comments.slice(0, limit);
    }

    /**
     * Check if client is properly configured
     */
    isConfigured(): boolean {
        return !!(this.clientId && this.clientSecret);
    }
}

// Singleton instance
let redditClient: RedditClient | null = null;

export function getRedditClient(): RedditClient {
    if (!redditClient) {
        redditClient = new RedditClient();
    }
    return redditClient;
}

export type { RedditPost, RedditComment };
