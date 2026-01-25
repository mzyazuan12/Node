-- ============================================
-- Migration: Add subreddit column to clusters
-- This allows us to store and display subreddit
-- without joining every time
-- ============================================

-- Add subreddit column to clusters
ALTER TABLE clusters ADD COLUMN IF NOT EXISTS subreddit TEXT;

-- Update existing clusters with subreddit from their feedback items
UPDATE clusters c
SET subreddit = (
    SELECT COALESCE(fi.subreddit, 'unknown')
    FROM cluster_members cm
    JOIN feedback_items fi ON cm.feedback_item_id = fi.id
    WHERE cm.cluster_id = c.id
    LIMIT 1
)
WHERE c.subreddit IS NULL;

-- Create index for subreddit lookups
CREATE INDEX IF NOT EXISTS idx_clusters_subreddit ON clusters(subreddit);
