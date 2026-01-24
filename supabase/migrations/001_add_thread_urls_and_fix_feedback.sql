-- ============================================
-- Migration: Add thread_urls to reddit_sources and fix feedback_items table
-- Run this migration if you have an existing database
-- ============================================

-- 1. Add thread_urls column to reddit_sources if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'reddit_sources' AND column_name = 'thread_urls'
    ) THEN
        ALTER TABLE reddit_sources ADD COLUMN thread_urls TEXT[] DEFAULT '{}';
    END IF;
END $$;

-- 2. Add UNIQUE constraint on project_id for reddit_sources (for upsert)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'reddit_sources_project_id_key'
    ) THEN
        ALTER TABLE reddit_sources ADD CONSTRAINT reddit_sources_project_id_key UNIQUE (project_id);
    END IF;
EXCEPTION WHEN duplicate_object THEN
    NULL;
END $$;

-- 3. Update feedback_items table schema if needed
-- Add new columns if they don't exist
DO $$ 
BEGIN
    -- Add external_id if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'feedback_items' AND column_name = 'external_id'
    ) THEN
        ALTER TABLE feedback_items ADD COLUMN external_id TEXT;
    END IF;

    -- Add source_type if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'feedback_items' AND column_name = 'source_type'
    ) THEN
        ALTER TABLE feedback_items ADD COLUMN source_type TEXT CHECK (source_type IN ('subreddit', 'thread_url'));
    END IF;

    -- Add source_id if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'feedback_items' AND column_name = 'source_id'
    ) THEN
        ALTER TABLE feedback_items ADD COLUMN source_id TEXT;
    END IF;

    -- Add parent_external_id if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'feedback_items' AND column_name = 'parent_external_id'
    ) THEN
        ALTER TABLE feedback_items ADD COLUMN parent_external_id TEXT;
    END IF;

    -- Add score if it doesn't exist (might have upvotes instead)
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'feedback_items' AND column_name = 'score'
    ) THEN
        -- If upvotes exists, rename it to score
        IF EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'feedback_items' AND column_name = 'upvotes'
        ) THEN
            ALTER TABLE feedback_items RENAME COLUMN upvotes TO score;
        ELSE
            ALTER TABLE feedback_items ADD COLUMN score INTEGER DEFAULT 0;
        END IF;
    END IF;

    -- Add num_comments if it doesn't exist (might have comments_count instead)
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'feedback_items' AND column_name = 'num_comments'
    ) THEN
        -- If comments_count exists, rename it to num_comments
        IF EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'feedback_items' AND column_name = 'comments_count'
        ) THEN
            ALTER TABLE feedback_items RENAME COLUMN comments_count TO num_comments;
        ELSE
            ALTER TABLE feedback_items ADD COLUMN num_comments INTEGER DEFAULT 0;
        END IF;
    END IF;

    -- Add raw_json if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'feedback_items' AND column_name = 'raw_json'
    ) THEN
        ALTER TABLE feedback_items ADD COLUMN raw_json JSONB;
    END IF;
END $$;

-- 4. Migrate data from reddit_id to external_id if reddit_id exists
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'feedback_items' AND column_name = 'reddit_id'
    ) THEN
        -- Copy data from reddit_id to external_id where external_id is null
        UPDATE feedback_items SET external_id = reddit_id WHERE external_id IS NULL AND reddit_id IS NOT NULL;
        
        -- Drop the old reddit_id column
        ALTER TABLE feedback_items DROP COLUMN IF EXISTS reddit_id;
    END IF;
END $$;

-- 5. Add unique constraint on (project_id, external_id) if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'feedback_items_project_id_external_id_key'
    ) THEN
        -- First make external_id NOT NULL (required for unique constraint)
        ALTER TABLE feedback_items ALTER COLUMN external_id SET NOT NULL;
        
        -- Add the unique constraint
        ALTER TABLE feedback_items ADD CONSTRAINT feedback_items_project_id_external_id_key UNIQUE (project_id, external_id);
    END IF;
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add unique constraint: %', SQLERRM;
END $$;

-- 6. Create index on external_id if it doesn't exist
CREATE INDEX IF NOT EXISTS idx_feedback_items_external_id ON feedback_items(external_id);

-- 7. Create index on source columns if they don't exist
CREATE INDEX IF NOT EXISTS idx_feedback_items_source ON feedback_items(source_type, source_id);

-- Done!
SELECT 'Migration completed successfully!' as status;
