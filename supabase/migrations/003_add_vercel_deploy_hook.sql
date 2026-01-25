-- Add Vercel deploy hook URL to projects table
-- This webhook URL is called after merging a PR to trigger deployment

ALTER TABLE projects ADD COLUMN IF NOT EXISTS vercel_deploy_hook TEXT;

-- Add comment for documentation
COMMENT ON COLUMN projects.vercel_deploy_hook IS 'Vercel deploy hook URL for triggering deployments after PR merge';
