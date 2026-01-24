// ============================================
// Simple Keyword-Based Clustering (MVP)
// Groups feedback items by common keywords and phrases
// ============================================

import { FeedbackItem, Cluster, ClusterType } from '@/lib/types';

// Bug-related keywords
const BUG_KEYWORDS = [
    'bug', 'broken', 'error', 'crash', 'not working', "doesn't work", 'fail',
    'issue', 'problem', 'wrong', 'incorrect', 'missing', 'stuck', 'freeze',
    'loading', 'slow', 'timeout', 'exception', 'null', 'undefined',
];

// Feature request keywords  
const FEATURE_KEYWORDS = [
    'feature', 'request', 'suggestion', 'would be nice', 'please add',
    'wish', 'want', 'need', 'should have', 'could you', 'add support',
    'integration', 'implement', 'enhancement', 'improve', 'better',
];

// UX-related keywords
const UX_KEYWORDS = [
    'confusing', 'hard to', 'difficult', 'unclear', 'unintuitive',
    'accessibility', 'a11y', 'mobile', 'responsive', 'design', 'layout',
    'navigation', 'menu', 'button', 'font', 'color', 'contrast',
    'user experience', 'ux', 'usability', 'user friendly',
];

/**
 * Detect the type of feedback based on keywords
 */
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

/**
 * Calculate severity score based on engagement metrics
 */
function calculateSeverity(items: FeedbackItem[]): number {
    if (items.length === 0) return 5.0;

    const totalUpvotes = items.reduce((sum, item) => sum + item.upvotes, 0);
    const totalComments = items.reduce((sum, item) => sum + item.commentsCount, 0);
    const itemCount = items.length;

    // Base score from item count (more mentions = higher severity)
    let score = Math.min(itemCount * 0.5, 3); // max 3 from count

    // Add score from engagement
    const avgUpvotes = totalUpvotes / itemCount;
    const avgComments = totalComments / itemCount;

    score += Math.min(avgUpvotes / 20, 2); // max 2 from upvotes
    score += Math.min(avgComments / 10, 2); // max 2 from comments
    score += Math.min(itemCount / 5, 3);    // max 3 from volume

    return Math.round(Math.min(Math.max(score, 1), 10) * 10) / 10;
}

/**
 * Extract key phrases from text for grouping
 */
function extractKeyPhrases(text: string): string[] {
    const lowerText = text.toLowerCase();
    const phrases: string[] = [];

    // Common problem patterns
    const patterns = [
        /(\w+ (?:doesn't|does not|won't|will not|can't|cannot) \w+)/g,
        /(\w+ (?:is|are) (?:broken|missing|slow|wrong))/g,
        /((?:error|bug|issue|problem) (?:with|in|when) \w+)/g,
        /((?:please|should|could you) (?:add|fix|improve) \w+)/g,
        /(\w+ (?:after|before|when) \w+)/g,
    ];

    for (const pattern of patterns) {
        const matches = lowerText.match(pattern);
        if (matches) {
            phrases.push(...matches);
        }
    }

    return [...new Set(phrases)]; // Remove duplicates
}

/**
 * Simple text similarity score (Jaccard-like)
 */
function textSimilarity(text1: string, text2: string): number {
    const words1 = new Set(text1.toLowerCase().split(/\s+/).filter(w => w.length > 3));
    const words2 = new Set(text2.toLowerCase().split(/\s+/).filter(w => w.length > 3));

    const intersection = [...words1].filter(w => words2.has(w)).length;
    const union = new Set([...words1, ...words2]).size;

    return union > 0 ? intersection / union : 0;
}

/**
 * Cluster feedback items by similarity
 */
export function clusterFeedbackItems(
    items: FeedbackItem[],
    projectId: string,
    similarityThreshold = 0.3
): Cluster[] {
    if (items.length === 0) return [];

    const clusters: Cluster[] = [];
    const assigned = new Set<string>();

    // Sort by engagement (upvotes + comments) to prioritize popular items as cluster seeds
    const sortedItems = [...items].sort((a, b) =>
        (b.upvotes + b.commentsCount) - (a.upvotes + a.commentsCount)
    );

    for (const item of sortedItems) {
        if (assigned.has(item.id)) continue;

        // Start a new cluster with this item
        const clusterItems: FeedbackItem[] = [item];
        assigned.add(item.id);

        const seedText = `${item.title || ''} ${item.body}`;

        // Find similar items
        for (const candidate of sortedItems) {
            if (assigned.has(candidate.id)) continue;

            const candidateText = `${candidate.title || ''} ${candidate.body}`;
            const similarity = textSimilarity(seedText, candidateText);

            if (similarity >= similarityThreshold) {
                clusterItems.push(candidate);
                assigned.add(candidate.id);
            }
        }

        // Only create cluster if we have at least 1 item (lowered threshold for testing)
        if (clusterItems.length >= 1 || item.upvotes >= 1 || item.commentsCount >= 1) {
            const allText = clusterItems.map(i => `${i.title || ''} ${i.body}`).join(' ');
            const type = detectType(allText);
            const severity = calculateSeverity(clusterItems);

            // Generate cluster title from most common phrases or first item title
            const title = item.title ||
                extractKeyPhrases(allText)[0] ||
                allText.substring(0, 50) + '...';

            const cluster: Cluster = {
                id: `cluster-${Date.now()}-${clusters.length}`,
                projectId,
                title: title.charAt(0).toUpperCase() + title.slice(1),
                summary: `${clusterItems.length} similar posts about ${type === 'bug' ? 'a bug' : type === 'feature' ? 'a feature request' : 'a UX issue'}. Users are reporting: ${allText.substring(0, 200)}...`,
                type,
                severity,
                status: 'open',
                posts: clusterItems.length,
                comments: clusterItems.reduce((sum, i) => sum + i.commentsCount, 0),
                engagement: clusterItems.reduce((sum, i) => sum + i.upvotes + i.commentsCount, 0),
                time: 'Just now',
                subreddit: `r/${clusterItems[0].subreddit}`,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            };

            clusters.push(cluster);
        }
    }

    // Sort clusters by severity (highest first)
    return clusters.sort((a, b) => b.severity - a.severity);
}

/**
 * Generate summary for a cluster (placeholder for AI-powered summary)
 */
export function generateClusterSummary(items: FeedbackItem[]): string {
    // TODO: Use OpenAI to generate a more coherent summary
    const allText = items.map(i => i.body).join(' ');
    const sentences = allText.split(/[.!?]+/).filter(s => s.trim().length > 20);

    if (sentences.length === 0) {
        return 'Users are reporting various issues.';
    }

    return sentences.slice(0, 3).join('. ') + '.';
}

/**
 * Generate repro steps from cluster items (placeholder for AI-powered generation)
 */
export function generateReproSteps(items: FeedbackItem[]): string[] {
    // TODO: Use AI to extract actual repro steps
    return [
        'Visit the affected page/feature',
        'Perform the action described by users',
        'Observe the issue',
    ];
}

/**
 * Generate acceptance criteria (placeholder for AI-powered generation)
 */
export function generateAcceptanceCriteria(cluster: Cluster): string[] {
    // TODO: Use AI to generate proper acceptance criteria
    const criteria: string[] = [];

    if (cluster.type === 'bug') {
        criteria.push(
            'The bug no longer occurs under the reported conditions',
            'Regression tests are added to prevent recurrence',
            'Existing functionality is not affected'
        );
    } else if (cluster.type === 'feature') {
        criteria.push(
            'The feature works as described',
            'Documentation is updated',
            'Unit tests cover the new functionality'
        );
    } else {
        criteria.push(
            'The UX improvement is visible to users',
            'Accessibility standards are maintained',
            'The change works on mobile and desktop'
        );
    }

    return criteria;
}
