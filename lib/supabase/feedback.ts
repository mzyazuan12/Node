// ============================================
// Feedback Items Database Service
// CRUD operations with idempotent upsert
// ============================================

import { createAdminClient } from './server';
import { FeedbackItemInsert } from '../reddit/ingestion';

export interface FeedbackItem {
    id: string;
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
    fetched_at: string;
}

export interface UpsertResult {
    inserted: number;
    updated: number;
    errors: string[];
}

/**
 * Upsert feedback items with idempotency
 * Uses external_id + project_id unique constraint
 * Updates score/num_comments on conflict
 */
export async function upsertFeedbackItems(
    items: FeedbackItemInsert[]
): Promise<UpsertResult> {
    if (items.length === 0) {
        return { inserted: 0, updated: 0, errors: [] };
    }

    const supabase = createAdminClient();
    const errors: string[] = [];

    // Get existing items to determine insert vs update count
    const projectId = items[0].project_id;
    const externalIds = items.map(i => i.external_id);

    const { data: existing } = await supabase
        .from('feedback_items')
        .select('external_id')
        .eq('project_id', projectId)
        .in('external_id', externalIds);

    const existingSet = new Set(existing?.map(e => e.external_id) || []);

    // Use upsert with onConflict
    const { error } = await supabase
        .from('feedback_items')
        .upsert(
            items.map(item => ({
                project_id: item.project_id,
                external_id: item.external_id,
                source_type: item.source_type,
                source_id: item.source_id,
                type: item.type,
                parent_external_id: item.parent_external_id,
                subreddit: item.subreddit,
                title: item.title,
                body: item.body,
                author: item.author,
                url: item.url,
                score: item.score,
                num_comments: item.num_comments,
                created_utc: item.created_utc,
                raw_json: item.raw_json,
                fetched_at: new Date().toISOString(),
            })),
            {
                onConflict: 'project_id,external_id',
                ignoreDuplicates: false // We want to update on conflict
            }
        );

    if (error) {
        console.error('[FEEDBACK] Upsert error:', error);
        errors.push(error.message);
        return { inserted: 0, updated: 0, errors };
    }

    const updated = items.filter(i => existingSet.has(i.external_id)).length;
    const inserted = items.length - updated;

    console.log(`[FEEDBACK] Upserted ${items.length} items (${inserted} new, ${updated} updated)`);

    return { inserted, updated, errors };
}

/**
 * Get feedback items for a project
 */
export async function getFeedbackItems(
    projectId: string,
    options: {
        type?: 'post' | 'comment';
        limit?: number;
        offset?: number;
        orderBy?: 'score' | 'created_utc' | 'fetched_at';
        order?: 'asc' | 'desc';
    } = {}
): Promise<FeedbackItem[]> {
    const {
        type,
        limit = 100,
        offset = 0,
        orderBy = 'score',
        order = 'desc',
    } = options;

    const supabase = createAdminClient();

    let query = supabase
        .from('feedback_items')
        .select('*')
        .eq('project_id', projectId);

    if (type) {
        query = query.eq('type', type);
    }

    query = query
        .order(orderBy, { ascending: order === 'asc' })
        .range(offset, offset + limit - 1);

    const { data, error } = await query;

    if (error) {
        console.error('[FEEDBACK] Query error:', error);
        throw new Error(`Failed to fetch feedback items: ${error.message}`);
    }

    return (data || []) as FeedbackItem[];
}

/**
 * Get feedback items by IDs
 */
export async function getFeedbackItemsByIds(
    ids: string[]
): Promise<FeedbackItem[]> {
    if (ids.length === 0) return [];

    const supabase = createAdminClient();

    const { data, error } = await supabase
        .from('feedback_items')
        .select('*')
        .in('id', ids);

    if (error) {
        console.error('[FEEDBACK] Query error:', error);
        throw new Error(`Failed to fetch feedback items: ${error.message}`);
    }

    return (data || []) as FeedbackItem[];
}

/**
 * Count feedback items for a project
 */
export async function countFeedbackItems(
    projectId: string,
    type?: 'post' | 'comment'
): Promise<number> {
    const supabase = createAdminClient();

    let query = supabase
        .from('feedback_items')
        .select('*', { count: 'exact', head: true })
        .eq('project_id', projectId);

    if (type) {
        query = query.eq('type', type);
    }

    const { count, error } = await query;

    if (error) {
        console.error('[FEEDBACK] Count error:', error);
        return 0;
    }

    return count || 0;
}

/**
 * Delete all feedback items for a project
 */
export async function deleteFeedbackItems(projectId: string): Promise<void> {
    const supabase = createAdminClient();

    const { error } = await supabase
        .from('feedback_items')
        .delete()
        .eq('project_id', projectId);

    if (error) {
        console.error('[FEEDBACK] Delete error:', error);
        throw new Error(`Failed to delete feedback items: ${error.message}`);
    }
}
