-- Add Vercel Blob / external storage tracking columns to media
ALTER TABLE media ADD COLUMN blob_url TEXT NOT NULL DEFAULT '';
ALTER TABLE media ADD COLUMN storage_provider TEXT NOT NULL DEFAULT 'db';
