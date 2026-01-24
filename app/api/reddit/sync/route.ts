import { NextRequest, NextResponse } from 'next/server';
import { getRedditClient, RedditPost } from '@/lib/reddit/client';
import { mockClusters } from '@/lib/mock-data';
import { ApiResponse } from '@/lib/types';

interface SyncResult {
    postsFound: number;
    newItems: number;
    subreddits: string[];
    keywords: string[];
}

// POST /api/reddit/sync - Sync Reddit posts for a project
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { projectId, subreddits, keywords } = body;

        // Validate required fields
        if (!projectId) {
            return NextResponse.json(
                { success: false, error: 'Project ID is required' },
                { status: 400 }
            );
        }

        if (!subreddits || subreddits.length === 0) {
            return NextResponse.json(
                { success: false, error: 'At least one subreddit is required' },
                { status: 400 }
            );
        }

        const redditClient = getRedditClient();

        // Check if Reddit credentials are configured
        if (!redditClient.isConfigured()) {
            console.log('[SYNC] Reddit API not configured, returning mock data');

            // Return mock result when not configured
            const mockResult: SyncResult = {
                postsFound: mockClusters.length * 3,
                newItems: 0,
                subreddits,
                keywords: keywords || [],
            };

            return NextResponse.json({
                success: true,
                data: mockResult,
                message: 'Reddit API not configured. Using mock data.',
            });
        }

        // Fetch posts from each subreddit
        const allPosts: RedditPost[] = [];
        const fetchedSubreddits: string[] = [];

        for (const subreddit of subreddits) {
            try {
                // Remove 'r/' prefix if present
                const subName = subreddit.replace(/^r\//, '');

                // If keywords are provided, search for each keyword
                if (keywords && keywords.length > 0) {
                    for (const keyword of keywords) {
                        const posts = await redditClient.searchSubreddit(subName, keyword, {
                            sort: 'new',
                            time: 'week',
                            limit: 25,
                        });
                        allPosts.push(...posts);
                    }
                } else {
                    // Otherwise, just get new posts
                    const posts = await redditClient.getSubredditPosts(subName, {
                        sort: 'new',
                        limit: 50,
                    });
                    allPosts.push(...posts);
                }

                fetchedSubreddits.push(subName);
            } catch (error) {
                console.error(`Failed to fetch from r/${subreddit}:`, error);
                // Continue with other subreddits
            }
        }

        // Remove duplicates by post ID
        const uniquePosts = allPosts.filter((post, index, self) =>
            index === self.findIndex(p => p.id === post.id)
        );

        // TODO: Phase 3 - Store in Supabase
        // const { data, error } = await supabase
        //   .from('feedback_items')
        //   .upsert(
        //     uniquePosts.map(post => ({
        //       project_id: projectId,
        //       reddit_id: post.name,
        //       type: 'post',
        //       subreddit: post.subreddit,
        //       title: post.title,
        //       body: post.selftext,
        //       author: post.author,
        //       url: `https://reddit.com${post.permalink}`,
        //       upvotes: post.score,
        //       comments_count: post.num_comments,
        //       created_utc: new Date(post.created_utc * 1000).toISOString(),
        //     })),
        //     { onConflict: 'reddit_id' }
        //   );

        console.log(`[SYNC] Found ${uniquePosts.length} posts from ${fetchedSubreddits.length} subreddits`);

        const result: SyncResult = {
            postsFound: uniquePosts.length,
            newItems: uniquePosts.length, // In reality, would filter out existing
            subreddits: fetchedSubreddits,
            keywords: keywords || [],
        };

        const response: ApiResponse<SyncResult> = {
            success: true,
            data: result,
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('Reddit sync failed:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to sync Reddit posts' },
            { status: 500 }
        );
    }
}
